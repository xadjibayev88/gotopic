// Tezkor duel 1v1 (egasi buyrug'i, 2026-12-04): ikki o'yinchi bir xil koreyscha so'zlarga javob beradi,
// kim tez va to'g'ri topsa — ko'proq ochko. Hammasi server xotirasida (bitta Railway nusxasi), jonli holat SSE orqali.
// Raqib 6 soniyada topilmasa — ochiq «bot» belgisi bilan Hori bot keladi (o'zini odam qilib ko'rsatmaydi).
import { randomBytes, randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { ServerResponse } from 'node:http';

export const QUESTIONS = 10;
export const QUESTION_MS = 7000;
export const REVEAL_MS = 1600;
export const COUNTDOWN_MS = 3000;
export const MATCH_WAIT_MS = 6000;
export const FORFEIT_MS = 12_000;

type Word = [ko: string, uz: string, cat: string];
let WORDS: Word[] | null = null;
const words = (): Word[] => (WORDS ??= JSON.parse(readFileSync(new URL('../src/shared/duel-words.json', import.meta.url), 'utf8')) as Word[]);

export interface Question { ko: string; options: string[]; answer: number }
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
export function makeQuestions(n = QUESTIONS, r: Rng = cryptoRng, pool: Word[] = words()): Question[] {
  return shuffle(pool, r).slice(0, n).map(([ko, uz, cat]) => {
    const same = shuffle(pool.filter((w) => w[2] === cat && w[1] !== uz), r);
    const other = shuffle(pool.filter((w) => w[2] !== cat && w[1] !== uz), r);
    const wrong: string[] = [];
    for (const w of [...same, ...other]) {
      if (wrong.length === 3) break;
      if (!wrong.includes(w[1])) wrong.push(w[1]);
    }
    const options = shuffle([uz, ...wrong], r);
    return { ko, options, answer: options.indexOf(uz) };
  });
}

export const pointsFor = (correct: boolean, msLeft: number) =>
  correct ? 100 + Math.round((100 * Math.max(0, Math.min(QUESTION_MS, msLeft))) / QUESTION_MS) : 0;

interface Player {
  pid: string;
  token: string;
  name: string;
  av: string;
  bot: boolean;
  score: number;
  choice: (number | null)[];
  stream: ServerResponse | null;
  goneAt: number | null;
}
type Phase = 'waiting' | 'countdown' | 'question' | 'reveal' | 'done';
interface Match {
  id: string;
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
  return { pid: id(), token: id(18), name, av, bot, score: 0, choice: Array(QUESTIONS).fill(null), stream: null, goneAt: null };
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
    answered: p.choice[m.q] !== null,
    // Raqibning tanlovi faqat javob ochilganda ko'rinadi.
    choice: mine || reveal ? p.choice[m.q] : null,
  });
  return {
    phase: m.phase, q: m.q, total: QUESTIONS, code: m.code, now: Date.now(), endsAt: m.endsAt,
    question: show && q ? { ko: q.ko, options: q.options } : null,
    answer: reveal && q ? q.answer : null,
    me: side(me, true),
    opp: opp ? side(opp, false) : null,
    result: m.result ? { forfeit: m.result.forfeit, outcome: m.result.winner === null ? 'draw' : m.result.winner === me.pid ? 'win' : 'loss' } : null,
  };
}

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
  const delay = 1400 + r(3600);
  later(m, delay, () => {
    if (m.phase !== 'question' || m.q !== q) return;
    const right = r(100) < 72;
    const wrong = [0, 1, 2, 3].filter((i) => i !== m.questions[q].answer);
    answerInternal(m, bot, q, right ? m.questions[q].answer : wrong[r(3)]);
  });
}

function askQuestion(m: Match, r: Rng) {
  m.phase = 'question';
  m.qStartedAt = Date.now();
  m.endsAt = m.qStartedAt + QUESTION_MS;
  for (const p of m.players) if (p.bot) botTurn(m, p, r);
  push(m);
  const q = m.q;
  later(m, QUESTION_MS, () => { if (m.phase === 'question' && m.q === q) reveal(m, r); });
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
  m.questions = makeQuestions(QUESTIONS, r);
  m.phase = 'countdown';
  m.endsAt = Date.now() + COUNTDOWN_MS;
  push(m);
  later(m, COUNTDOWN_MS, () => askQuestion(m, r));
}

function answerInternal(m: Match, p: Player, q: number, choice: number): boolean {
  if (m.phase !== 'question' || q !== m.q || p.choice[q] !== null || !(choice >= 0 && choice <= 3)) return false;
  p.choice[q] = choice;
  p.score += pointsFor(choice === m.questions[q].answer, m.endsAt - Date.now());
  if (m.players.length === 2 && m.players.every((x) => x.choice[q] !== null)) reveal(m, cryptoRng);
  else push(m);
  return true;
}

// ---------------- ochiq API (marshrutlar shu funksiyalarni chaqiradi) ----------------
export interface JoinOpts { name: unknown; av: unknown; code?: unknown }
export type JoinResult = { pid: string; token: string; code: string | null } | { error: string };

export function join(o: JoinOpts, r: Rng = cryptoRng): JoinResult {
  const me = player(cleanName(o.name), cleanAv(o.av));
  const code = String(o.code ?? '').trim();
  let m: Match | undefined;
  if (code === 'new') {
    let c = '';
    do c = String(1000 + r(9000)); while ([...matches.values()].some((x) => x.code === c && x.phase !== 'done'));
    m = newMatch(c);
  } else if (/^\d{4}$/.test(code)) {
    m = [...matches.values()].find((x) => x.code === code && x.phase === 'waiting' && x.players.length === 1);
    if (!m) return { error: "Bunday kodli o'yin topilmadi yoki boshlanib bo'lgan" };
  } else {
    m = [...matches.values()].find((x) => x.code === null && x.phase === 'waiting' && x.players.length === 1 && !x.players[0].goneAt);
    if (!m) {
      m = newMatch(null);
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

function newMatch(code: string | null): Match {
  const m: Match = { id: id(), code, players: [], questions: [], phase: 'waiting', q: 0, qStartedAt: 0, endsAt: 0, timers: [], result: null };
  matches.set(m.id, m);
  return m;
}

function auth(pid: unknown, token: unknown): { m: Match; p: Player } | null {
  const m = byPid.get(String(pid ?? ''));
  const p = m?.players.find((x) => x.pid === pid);
  return m && p && p.token === String(token ?? '') ? { m, p } : null;
}

export function answer(pid: unknown, token: unknown, q: unknown, choice: unknown): boolean {
  const a = auth(pid, token);
  return !!a && answerInternal(a.m, a.p, Number(q), Number(choice));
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
