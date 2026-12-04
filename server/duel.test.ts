import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import type { ServerResponse } from 'node:http';
import { _matchOf, _reset, answer, cleanName, COUNTDOWN_MS, join, leave, makeQuestions, MATCH_WAIT_MS, pointsFor, QUESTION_MS, QUESTIONS, REVEAL_MS, stream } from './duel.ts';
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
    expect(new Set(qs.map((q) => q.ko)).size).toBe(QUESTIONS);
    const pool = new Map(wordPool().map((w) => [w.ko, w.uz]));
    for (const q of qs) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.options[q.answer]).toBe(pool.get(q.ko));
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
});
