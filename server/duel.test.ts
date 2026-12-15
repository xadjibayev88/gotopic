import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import type { ServerResponse } from 'node:http';
import { _matchOf, _reset, answer, cleanName, COUNTDOWN_MS, GEO_PLAN, join, leave, makeQuestions, MATCH_WAIT_MS, PIN_MS, pinScore, pointsFor, QUESTION_MS, QUESTIONS, REVEAL_MS, stream } from './duel.ts';
import { askable, geoSet, km, seeded, flagOf, type Country } from '../src/shared/geo.ts';
import { wordPool } from '../src/engine/minigames';

type Snap = { phase: string; q: number; me: { score: number }; opp: { bot: boolean; score: number } | null; result: { outcome: string; forfeit: boolean } | null; question: { options: string[] } | null; answer: number | null };
function fakeRes() {
  const out: Snap[] = [];
  const handlers: Record<string, () => void> = {};
  const res = {
    writeHead: vi.fn(),
    write: (s: string) => { if (s.startsWith('data: ')) out.push(JSON.parse(s.slice(6))); return true; },
    end: vi.fn(),
    on: (ev: string, fn: () => void) => { handlers[ev] = fn; },
  } as unknown as ServerResponse;
  return { res, out, last: () => out[out.length - 1], close: () => handlers.close?.() };
}
const ok = <T,>(r: T | { error: string }) => { if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error); return r as T; };

describe('duel', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { _reset(); vi.useRealTimers(); });

  it('word list matches the course (regenerate with scripts/gen-duel-words.mjs)', () => {
    const json = JSON.parse(readFileSync(new URL('../src/shared/duel-words.json', import.meta.url), 'utf8'));
    expect(json).toEqual(wordPool().map((w) => [w.ko, w.uz, w.cat]));
  });

  it('builds 10 unique questions with 4 distinct options and the right answer inside', () => {
    const qs = makeQuestions();
    expect(qs).toHaveLength(QUESTIONS);
    expect(new Set(qs.map((q) => q.prompt)).size).toBe(QUESTIONS);
    const pool = new Map(wordPool().map((w) => [w.ko, w.uz]));
    for (const q of qs) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.options[q.answer]).toBe(pool.get(q.prompt));
    }
  });

  it('scores faster correct answers higher, wrong answers zero', () => {
    expect(pointsFor(true, QUESTION_MS)).toBe(200);
    expect(pointsFor(true, 0)).toBe(100);
    expect(pointsFor(false, QUESTION_MS)).toBe(0);
  });

  it('cleans names', () => {
    expect(cleanName('<b>Ali</b>')).toBe('bAlib');
    expect(cleanName('')).toBe('Mehmon');
  });

  it('two random players are matched and play a full game', () => {
    const a = ok(join({ name: 'Ali', av: '🦊' }));
    const b = ok(join({ name: 'Vali', av: '🐼' }));
    const sa = fakeRes(); const sb = fakeRes();
    stream(a.pid, a.token, sa.res, {}); stream(b.pid, b.token, sb.res, {});
    expect(sa.last().phase).toBe('countdown');
    expect(sa.last().opp?.bot).toBe(false);
    vi.advanceTimersByTime(COUNTDOWN_MS);
    for (let q = 0; q < QUESTIONS; q++) {
      expect(sa.last().phase).toBe('question');
      const m = _matchOf(a.pid)!;
      const right = (m as unknown as { questions: { answer: number }[] }).questions[q].answer;
      vi.advanceTimersByTime(1000);
      expect(answer(a.pid, a.token, q, right)).toBe(true);
      expect(answer(a.pid, a.token, q, right)).toBe(false); // ikkinchi marta yo'q
      expect(answer(b.pid, b.token, q, (right + 1) % 4)).toBe(true);
      expect(sa.last().phase).toBe('reveal');
      expect(sa.last().answer).toBe(right);
      vi.advanceTimersByTime(REVEAL_MS);
    }
    expect(sa.last().phase).toBe('done');
    expect(sa.last().result?.outcome).toBe('win');
    expect(sb.last().result?.outcome).toBe('loss');
    expect(sa.last().me.score).toBeGreaterThan(1500);
  });

  it('opponent choice stays hidden until reveal', () => {
    const a = ok(join({ name: 'A', av: '🐯' })); const b = ok(join({ name: 'B', av: '🐯' }));
    const sa = fakeRes(); stream(a.pid, a.token, sa.res, {}); stream(b.pid, b.token, fakeRes().res, {});
    vi.advanceTimersByTime(COUNTDOWN_MS);
    answer(b.pid, b.token, 0, 2);
    const s = sa.last() as unknown as { opp: { answered: boolean; choice: number | null } };
    expect(s.opp.answered).toBe(true);
    expect(s.opp.choice).toBeNull();
  });

  it('falls back to a clearly labelled bot when nobody joins', () => {
    const a = ok(join({ name: 'Solo', av: '🐯' }));
    const sa = fakeRes(); stream(a.pid, a.token, sa.res, {});
    expect(sa.last().phase).toBe('waiting');
    vi.advanceTimersByTime(MATCH_WAIT_MS);
    expect(sa.last().phase).toBe('countdown');
    expect(sa.last().opp?.bot).toBe(true);
    vi.advanceTimersByTime(COUNTDOWN_MS + QUESTIONS * (QUESTION_MS + REVEAL_MS) + 100);
    expect(sa.last().phase).toBe('done');
    expect(sa.last().result?.outcome).toBe('loss'); // hech narsa bosmadi, bot ochko oldi
  });

  it('friend code: create and join, no bot', () => {
    const a = ok(join({ name: 'A', av: '🐯', code: 'new' }));
    expect(a.code).toMatch(/^\d{4}$/);
    const sa = fakeRes(); stream(a.pid, a.token, sa.res, {});
    vi.advanceTimersByTime(MATCH_WAIT_MS * 2);
    expect(sa.last().phase).toBe('waiting');
    expect(join({ name: 'X', av: '🐯', code: '0000' })).toHaveProperty('error');
    ok(join({ name: 'B', av: '🐯', code: a.code }));
    expect(sa.last().phase).toBe('countdown');
    expect(sa.last().opp?.bot).toBe(false);
  });

  it('leaving mid-game gives the win to the opponent; disconnect waits before forfeit', () => {
    const a = ok(join({ name: 'A', av: '🐯' })); const b = ok(join({ name: 'B', av: '🐯' }));
    const sa = fakeRes(); const sb = fakeRes();
    stream(a.pid, a.token, sa.res, {}); stream(b.pid, b.token, sb.res, {});
    vi.advanceTimersByTime(COUNTDOWN_MS);
    sb.close();
    vi.advanceTimersByTime(3000);
    expect(sa.last().phase).not.toBe('done');
    const sb2 = fakeRes(); stream(b.pid, b.token, sb2.res, {}); // qaytib ulandi
    vi.advanceTimersByTime(15_000);
    expect(sa.last().result?.forfeit ?? false).toBe(false);
    expect(leave(b.pid, b.token)).toBe(true);
    expect(sa.last().result).toEqual({ outcome: 'win', forfeit: true });
  });

  it('rejects bad tokens', () => {
    const a = ok(join({ name: 'A', av: '🐯' }));
    expect(stream(a.pid, 'nope', fakeRes().res, {})).toBe(false);
    expect(answer(a.pid, 'nope', 0, 0)).toBe(false);
  });

  it('geo: pin score falls with distance', () => {
    expect(pinScore(0)).toBe(200);
    expect(pinScore(1000)).toBeLessThan(110);
    expect(pinScore(10000)).toBeLessThan(2);
    expect(Math.round(km({ lat: 41.31, lon: 69.24 }, { lat: 37.57, lon: 126.98 }))).toBeGreaterThan(4500);
  });

  it('geo: question set is valid and has unique countries', () => {
    const all = JSON.parse(readFileSync(new URL('../src/shared/geo-countries.json', import.meta.url), 'utf8')) as Country[];
    expect(new Set(all.map((c) => c[0])).size).toBe(all.length);
    expect(flagOf('uz')).toBe('🇺🇿');
    expect(askable('capital', all.find((c) => c[0] === 'SG')!)).toBe(false);
    for (let seed = 0; seed < 30; seed++) {
      const qs = geoSet(all, GEO_PLAN, seeded(String(seed)));
      expect(qs.map((q) => q.kind)).toEqual(GEO_PLAN);
      for (const q of qs) {
        if (q.type === 'mc') { expect(new Set(q.options).size).toBe(4); expect(q.answer).toBeGreaterThanOrEqual(0); }
        if (q.kind === 'capital') expect(q.options[q.answer].toLowerCase()).not.toContain(q.prompt.toLowerCase());
      }
    }
  });

  it('geo duel: pin answers are scored by distance and revealed with target', () => {
    const a = ok(join({ name: 'A', av: '🐯', mode: 'geo' }));
    const w = ok(join({ name: 'W', av: '🐯' })); // so'z duelchisi geo bilan juftlanmaydi
    const b = ok(join({ name: 'B', av: '🐼', mode: 'geo' }));
    expect(_matchOf(w.pid)).not.toBe(_matchOf(a.pid));
    const sa = fakeRes(); stream(a.pid, a.token, sa.res, {}); stream(b.pid, b.token, fakeRes().res, {});
    vi.advanceTimersByTime(COUNTDOWN_MS);
    const qs = (_matchOf(a.pid) as unknown as { questions: ({ type: 'mc'; answer: number } | { type: 'pin'; lat: number; lon: number })[] }).questions;
    const pi = qs.findIndex((q) => q.type === 'pin');
    for (let q = 0; q < pi; q++) vi.advanceTimersByTime(QUESTION_MS + REVEAL_MS);
    const last = sa.last() as unknown as { question: { type: string; lat?: number } };
    expect(last.question.type).toBe('pin');
    expect(last.question.lat).toBeUndefined(); // javob yashirin
    const t = qs[pi] as { lat: number; lon: number };
    expect(answer(a.pid, a.token, pi, null, { lat: t.lat, lon: t.lon })).toBe(true);
    expect(answer(b.pid, b.token, pi, null, { lat: 999, lon: 0 })).toBe(false);
    expect(answer(b.pid, b.token, pi, null, { lat: t.lat + 10, lon: t.lon })).toBe(true);
    const r = sa.last() as unknown as { phase: string; target: { lat: number }; me: { score: number }; opp: { score: number; guess: { lat: number } } };
    expect(r.phase).toBe('reveal');
    expect(r.target.lat).toBe(t.lat);
    expect(r.opp.guess.lat).toBe(t.lat + 10);
    expect(r.me.score).toBe(200);
    expect(r.opp.score).toBeLessThan(200);
    expect(PIN_MS).toBeGreaterThan(QUESTION_MS);
  });

  it('geo duel with bot completes', () => {
    const a = ok(join({ name: 'Solo', av: '🐯', mode: 'geo' }));
    const sa = fakeRes(); stream(a.pid, a.token, sa.res, {});
    vi.advanceTimersByTime(MATCH_WAIT_MS + COUNTDOWN_MS + QUESTIONS * (PIN_MS + REVEAL_MS) + 100);
    expect(sa.last().phase).toBe('done');
    expect(sa.last().opp?.score).toBeGreaterThan(0);
  });
});
