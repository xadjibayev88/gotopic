// Tezkor duel 1v1 (egasi buyrug'i, 2026-12-04): ikki o'yinchi bir xil koreyscha so'zlarga javob beradi,
// kim tez va to'g'ri topsa — ko'proq ochko. Hammasi server xotirasida (bitta Railway nusxasi), jonli holat SSE orqali.
// Raqib 6 soniyada topilmasa — ochiq «bot» belgisi bilan Hori bot keladi (o'zini odam qilib ko'rsatmaydi).
import { randomBytes, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { ServerResponse } from 'node:http';
import { geoSet, km, type Country, type GeoKind, type GeoQ } from '../src/shared/geo.ts';

export const QUESTIONS = 10;
export const QUESTION_MS = 7000;
export const REVEAL_MS = 1600;
export const COUNTDOWN_MS = 3000;
export const MATCH_WAIT_MS = 6000;
export const FORFEIT_MS = 12_000;

type Word = [ko: string, uz: string, cat: string];
let WORDS: Word[] | null = null;
const words = (): Word[] => (WORDS ??= JSON.parse(readFileSync(new URL('../src/shared/duel-words.json', import.meta.url), 'utf8')) as Word[]);
let COUNTRIES: Country[] | null = null;
const countries = (): Country[] => (COUNTRIES ??= JSON.parse(readFileSync(new URL('../src/shared/geo-countries.json', import.meta.url), 'utf8')) as Country[]);

export type Mode = 'words' | 'geo';
export interface WordQ { type: 'mc'; kind: 'word'; prompt: string; options: string[]; answer: number }
export type Question = WordQ | GeoQ;
/** Geo-duel: bayroq, xaritadagi davlat, poytaxt va xaritaga pin qo'yish aralash. */
export const GEO_PLAN: GeoKind[] = ['flag', 'country', 'pin', 'flagpick', 'shape', 'pin', 'country', 'capital', 'flagpick', 'pin'];
type Rng = (n: number) => number;
const cryptoRng: Rng = (n) => randomInt(n);

function shuffle<T>(a: T[], r: Rng): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = r(i + 1);
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/** 10 ta takrorlanmas so'z; noto'g'ri variantlar iloji boricha shu mavzudan (qiyinroq, adolatli). */
export function makeQuestions(n = QUESTIONS, r: Rng = cryptoRng, pool: Word[] = words()): WordQ[] {
  return shuffle(pool, r).slice(0, n).map(([ko, uz, cat]) => {
    const same = shuffle(pool.filter((w) => w[2] === cat && w[1] !== uz), r);
    const other = shuffle(pool.filter((w) => w[2] !== cat && w[1] !== uz), r);
    const wrong: string[] = [];
    for (const w of [...same, ...other]) {
      if (wrong.length === 3) break;
      if (!wrong.includes(w[1])) wrong.push(w[1]);
    }
    const options = shuffle([uz, ...wrong], r);
    return { type: 'mc', kind: 'word', prompt: ko, options, answer: options.indexOf(uz) };
  });
}

export const pointsFor = (correct: boolean, msLeft: number) =>
  correct ? 100 + Math.round((100 * Math.max(0, Math.min(QUESTION_MS, msLeft))) / QUESTION_MS) : 0;
/** Pin savoli: 0 km = 200, 1000 km ≈ 103, 3000 km ≈ 27 (tezlik hisobga olinmaydi). */
export const pinScore = (dist: number) => Math.round(200 * Math.exp(-Math.max(0, dist) / 1500));
export const PIN_MS = 12_000;
type LatLon = { lat: number; lon: number };

interface Player {
  pid: string;
  token: string;
  name: string;
  av: string;
  bot: boolean;
  score: number;
  choice: (number | null)[];
  guess: (LatLon | null)[];
  stream: ServerResponse | null;
  goneAt: number | null;
}
type Phase = 'waiting' | 'countdown' | 'question' | 'reveal' | 'done';
interface Match {
  id: string;
  mode: Mode;
  code: string | null;
  players: Player[];
  questions: Question[];
  phase: Phase;
  q: number;
  qStartedAt: number;
  endsAt: number;
  timers: ReturnType<typeof setTimeout>[];
  result: { winner: string | null; forfeit: boolean } | null;
}

const matches = new Map<string, Match>();
const byPid = new Map<string, Match>();
const id = (n = 9) => randomBytes(n).toString('base64url');
const BOT_NAMES = ['Hori bot'];
const AVATARS = ['🐯', '🦊', '🐰', '🐻', '🐼', '🐨', '🐸', '🐧'];

export function cleanName(v: unknown): string {
  const s = String(v ?? '').replace(/[^\p{L}\p{N} '._-]/gu, '').trim().slice(0, 18);
  return s || 'Mehmon';
}
const cleanAv = (v: unknown) => (AVATARS.includes(String(v)) ? String(v) : '🐯');

function player(name: string, av: string, bot = false): Player {
  return { pid: id(), token: id(18), name, av, bot, score: 0, choice: Array(QUESTIONS).fill(null), guess: Array(QUESTIONS).fill(null), stream: null, goneAt: null };
}

function later(m: Match, ms: number, fn: () => void) {
  const t = setTimeout(fn, ms);
  t.unref?.();
  m.timers.push(t);
}
function clearTimers(m: Match) {
  m.timers.forEach(clearTimeout);
  m.timers = [];
}

function snapshot(m: Match, me: Player) {
  const opp = m.players.find((p) => p !== me) ?? null;
  const show = m.phase === 'question' || m.phase === 'reveal';
  const reveal = m.phase === 'reveal' || m.phase === 'done';
  const q = m.questions[m.q];
  const side = (p: Player, mine: boolean) => ({
    name: p.name, av: p.av, bot: p.bot, score: p.score,
    answered: answered(p, m.q),
    // Raqibning tanlovi faqat javob ochilganda ko'rinadi.
    choice: mine || reveal ? p.choice[m.q] : null,
    guess: mine || reveal ? p.guess[m.q] : null,
  });
  return {
    phase: m.phase, mode: m.mode, q: m.q, total: QUESTIONS, code: m.code, now: Date.now(), endsAt: m.endsAt,
    question: show && q ? publicQ(q) : null,
    answer: reveal && q && q.type === 'mc' ? q.answer : null,
    target: reveal && q && q.type === 'pin' ? { lat: q.lat, lon: q.lon } : null,
    me: side(me, true),
    opp: opp ? side(opp, false) : null,
    result: m.result ? { forfeit: m.result.forfeit, outcome: m.result.winner === null ? 'draw' : m.result.winner === me.pid ? 'win' : 'loss' } : null,
  };
}

const answered = (p: Player, q: number) => p.choice[q] !== null || p.guess[q] !== null;
function publicQ(q: Question) {
  if (q.type === 'pin') return { type: q.type, kind: q.kind, prompt: q.prompt, sub: q.sub };
  return { type: q.type, kind: q.kind, prompt: q.prompt, sub: 'sub' in q ? q.sub : undefined, country: 'country' in q ? q.country : undefined, options: q.options };
}
const qMs = (q: Question | undefined) => (q?.type === 'pin' ? PIN_MS : QUESTION_MS);

function push(m: Match) {
  for (const p of m.players) {
    if (!p.stream) continue;
    try {
      p.stream.write(`data: ${JSON.stringify(snapshot(m, p))}\n\n`);
    } catch {
      p.stream = null;
    }
  }
}

function finish(m: Match, forfeitBy: Player | null = null) {
  clearTimers(m);
  m.phase = 'done';
  m.endsAt = Date.now();
  const [a, b] = m.players;
  let winner: string | null = null;
  if (forfeitBy) winner = m.players.find((p) => p !== forfeitBy)?.pid ?? null;
  else if (b && a.score !== b.score) winner = a.score > b.score ? a.pid : b.pid;
  m.result = { winner, forfeit: !!forfeitBy };
  push(m);
  later(m, 60_000, () => drop(m));
}

function drop(m: Match) {
  clearTimers(m);
  for (const p of m.players) {
    byPid.delete(p.pid);
    try { p.stream?.end(); } catch { /* yopilgan */ }
  }
  matches.delete(m.id);
}

function botTurn(m: Match, bot: Player, r: Rng) {
  const q = m.q;
  const Q = m.questions[q];
  const delay = (Q.type === 'pin' ? 3000 : 1400) + r(Q.type === 'pin' ? 6000 : 3600);
  later(m, delay, () => {
    if (m.phase !== 'question' || m.q !== q) return;
    if (Q.type === 'pin') {
      // 150–2500 km adashadi, tasodifiy yo'nalishda.
      const d = 150 + r(2350), a = (r(360) * Math.PI) / 180;
      const lat = Math.max(-80, Math.min(80, Q.lat + (d / 111) * Math.cos(a)));
      const lon = ((Q.lon + (d / (111 * Math.max(0.2, Math.cos((Q.lat * Math.PI) / 180)))) * Math.sin(a) + 540) % 360) - 180;
      return void answerInternal(m, bot, q, null, { lat, lon });
    }
    const right = r(100) < 72;
    const wrong = [0, 1, 2, 3].filter((i) => i !== Q.answer);
    answerInternal(m, bot, q, right ? Q.answer : wrong[r(3)]);
  });
}

function askQuestion(m: Match, r: Rng) {
  m.phase = 'question';
  m.qStartedAt = Date.now();
  const ms = qMs(m.questions[m.q]);
  m.endsAt = m.qStartedAt + ms;
  for (const p of m.players) if (p.bot) botTurn(m, p, r);
  push(m);
  const q = m.q;
  later(m, ms, () => { if (m.phase === 'question' && m.q === q) reveal(m, r); });
}

function reveal(m: Match, r: Rng) {
  clearTimers(m);
  m.phase = 'reveal';
  m.endsAt = Date.now() + REVEAL_MS;
  push(m);
  later(m, REVEAL_MS, () => {
    if (m.q + 1 >= QUESTIONS) return finish(m);
    m.q += 1;
    askQuestion(m, r);
  });
}

function start(m: Match, r: Rng) {
  clearTimers(m);
  m.questions = m.mode === 'geo' ? geoSet(countries(), GEO_PLAN, r) : makeQuestions(QUESTIONS, r);
  m.phase = 'countdown';
  m.endsAt = Date.now() + COUNTDOWN_MS;
  push(m);
  later(m, COUNTDOWN_MS, () => askQuestion(m, r));
}

function answerInternal(m: Match, p: Player, q: number, choice: number | null, guess?: LatLon | null): boolean {
  if (m.phase !== 'question' || q !== m.q || answered(p, q)) return false;
  const Q = m.questions[q];
  if (Q.type === 'pin') {
    if (!guess || !Number.isFinite(guess.lat) || !Number.isFinite(guess.lon) || Math.abs(guess.lat) > 90 || Math.abs(guess.lon) > 180) return false;
    p.guess[q] = { lat: guess.lat, lon: guess.lon };
    p.score += pinScore(km(p.guess[q]!, Q));
  } else {
    if (choice === null || !(choice >= 0 && choice <= 3)) return false;
    p.choice[q] = choice;
    p.score += pointsFor(choice === Q.answer, m.endsAt - Date.now());
  }
  if (m.players.length === 2 && m.players.every((x) => answered(x, q))) reveal(m, cryptoRng);
  else push(m);
  return true;
}

// ---------------- ochiq API (marshrutlar shu funksiyalarni chaqiradi) ----------------
export interface JoinOpts { name: unknown; av: unknown; code?: unknown; mode?: unknown }
export type JoinResult = { pid: string; token: string; code: string | null } | { error: string };

export function join(o: JoinOpts, r: Rng = cryptoRng): JoinResult {
  const me = player(cleanName(o.name), cleanAv(o.av));
  const code = String(o.code ?? '').trim();
  const mode: Mode = o.mode === 'geo' ? 'geo' : 'words';
  let m: Match | undefined;
  if (code === 'new') {
    let c = '';
    do c = String(1000 + r(9000)); while ([...matches.values()].some((x) => x.code === c && x.phase !== 'done'));
    m = newMatch(c, mode);
  } else if (/^\d{4}$/.test(code)) {
    m = [...matches.values()].find((x) => x.code === code && x.phase === 'waiting' && x.players.length === 1);
    if (!m) return { error: "Bunday kodli o'yin topilmadi yoki boshlanib bo'lgan" };
  } else {
    m = [...matches.values()].find((x) => x.code === null && x.mode === mode && x.phase === 'waiting' && x.players.length === 1 && !x.players[0].goneAt);
    if (!m) {
      m = newMatch(null, mode);
      const mm = m;
      later(mm, MATCH_WAIT_MS, () => {
        if (mm.phase !== 'waiting' || mm.players.length !== 1) return;
        mm.players.push(player(BOT_NAMES[0], '🤖', true));
        start(mm, r);
      });
    }
  }
  m.players.push(me);
  byPid.set(me.pid, m);
  if (m.players.length === 2) start(m, r);
  return { pid: me.pid, token: me.token, code: m.code };
}

function newMatch(code: string | null, mode: Mode): Match {
  const m: Match = { id: id(), mode, code, players: [], questions: [], phase: 'waiting', q: 0, qStartedAt: 0, endsAt: 0, timers: [], result: null };
  matches.set(m.id, m);
  return m;
}

function auth(pid: unknown, token: unknown): { m: Match; p: Player } | null {
  const m = byPid.get(String(pid ?? ''));
  const p = m?.players.find((x) => x.pid === pid);
  return m && p && p.token === String(token ?? '') ? { m, p } : null;
}

export function answer(pid: unknown, token: unknown, q: unknown, choice: unknown, guess?: unknown): boolean {
  const a = auth(pid, token);
  const g = guess && typeof guess === 'object' ? { lat: Number((guess as LatLon).lat), lon: Number((guess as LatLon).lon) } : null;
  return !!a && answerInternal(a.m, a.p, Number(q), choice === null || choice === undefined ? null : Number(choice), g);
}

export function leave(pid: unknown, token: unknown): boolean {
  const a = auth(pid, token);
  if (!a) return false;
  gone(a.m, a.p, true);
  return true;
}

function gone(m: Match, p: Player, now: boolean) {
  if (m.phase === 'done') return;
  if (m.phase === 'waiting') return drop(m);
  p.goneAt = Date.now();
  const check = () => { if (p.goneAt && m.phase !== 'done') finish(m, p); };
  if (now) check();
  else later(m, FORFEIT_MS, check);
}

/** SSE oqimi: ulanishda darhol holat yuboriladi; uzilsa 12 s ichida qaytmasa — raqib g'olib. */
export function stream(pid: unknown, token: unknown, res: ServerResponse, headers: Record<string, string>): boolean {
  const a = auth(pid, token);
  if (!a) return false;
  const { m, p } = a;
  res.writeHead(200, { ...headers, 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no', connection: 'keep-alive' });
  res.write('retry: 1500\n\n');
  try { p.stream?.end(); } catch { /* eski ulanish */ }
  p.stream = res;
  p.goneAt = null;
  const ping = setInterval(() => { try { res.write(': ping\n\n'); } catch { /* yopildi */ } }, 15_000);
  ping.unref?.();
  res.on('close', () => {
    clearInterval(ping);
    if (p.stream === res) {
      p.stream = null;
      gone(m, p, false);
    }
  });
  push(m);
  return true;
}

/** Testlar uchun. */
export function _reset() {
  for (const m of [...matches.values()]) drop(m);
}
export const _matchOf = (pid: string) => byPid.get(pid);
