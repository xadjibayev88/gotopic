// O'yinlar bo'limi (egasi buyrug'i, 2026-12-04): to'rtta original ziyofat o'yini, koreyscha so'zlar bilan.
// Hammasi qurilmada, botlar bilan o'ynaladi: server so'rovi yo'q, 3D yo'q — ilova qotmaydi.
// Mexanikalar umumiy ziyofat o'yinlaridan olingan; nom, matn, dizayn — o'zimizniki.
import { ALL_LESSONS, type Word } from '../data/course';
import { dayKey } from './time';
import { grantXp, type GameState } from './game';

export interface GWord { ko: string; uz: string; cat: string }

/** Kurs bo'limlari → o'yin mavzulari (faqat aniq, ko'rsa bo'ladigan mavzular). */
export const CATS: Record<string, { name: string; icon: string; units: string[] }> = {
  num: { name: 'Sonlar', icon: '🔢', units: ['u4', 'u9'] },
  family: { name: 'Oila', icon: '👨‍👩‍👧', units: ['u5'] },
  food: { name: 'Ovqat va meva', icon: '🍎', units: ['u6', 'u13'] },
  time: { name: 'Vaqt va kunlar', icon: '📅', units: ['u7', 'u19'] },
  verbs: { name: "Fe'llar", icon: '🏃', units: ['u8', 'u24'] },
  color: { name: 'Ranglar', icon: '🎨', units: ['u11'] },
  animal: { name: 'Hayvonlar', icon: '🐶', units: ['u12'] },
  body: { name: 'Tana', icon: '👂', units: ['u14'] },
  clothes: { name: 'Kiyim', icon: '👕', units: ['u15'] },
  home: { name: 'Uy', icon: '🏠', units: ['u16'] },
  transport: { name: 'Transport', icon: '🚌', units: ['u17'] },
  places: { name: 'Shahar joylari', icon: '🏦', units: ['u18'] },
  nature: { name: 'Tabiat', icon: '⛰️', units: ['u20'] },
  school: { name: "O'qish", icon: '📚', units: ['u21'] },
  jobs: { name: 'Kasblar', icon: '👮', units: ['u22'] },
  adj: { name: 'Sifatlar', icon: '⚖️', units: ['u23'] },
};

const HANGUL = /^[가-힣 ]+$/;

let pool: GWord[] | null = null;
/** Mavzuga bog'langan koreyscha so'zlar (harflar darslari kirmaydi). */
export function wordPool(): GWord[] {
  if (pool) return pool;
  const out: GWord[] = [];
  const seen = new Set<string>();
  for (const l of ALL_LESSONS) {
    const unit = l.id.split('l')[0];
    const cat = Object.keys(CATS).find((k) => CATS[k].units.includes(unit));
    if (!cat) continue;
    for (const w of l.words as Word[]) {
      if (!HANGUL.test(w.fr) || seen.has(w.fr)) continue;
      seen.add(w.fr);
      out.push({ ko: w.fr, uz: w.uz, cat });
    }
  }
  pool = out;
  return out;
}

export type Rng = () => number;
export const pick = <T,>(a: T[], r: Rng): T => a[Math.floor(r() * a.length)];
export function shuffle<T>(a: T[], r: Rng): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
const byCat = (cat: string) => wordPool().filter((w) => w.cat === cat);
const otherCats = (cat: string) => Object.keys(CATS).filter((c) => c !== cat && byCat(c).length > 0);

// ---------- 1. Josus kim? ----------
/** 5 o'yinchi so'z aytadi: 4 tasi bitta mavzudan, josusniki — boshqa mavzudan. */
export interface SpyRound { cat: string; words: GWord[]; spy: number }
export function spyRound(r: Rng, players = 5): SpyRound {
  const cats = Object.keys(CATS).filter((c) => byCat(c).length >= players - 1);
  const cat = pick(cats, r);
  const crowd = shuffle(byCat(cat), r).slice(0, players - 1);
  const odd = pick(byCat(pick(otherCats(cat), r)), r);
  const spy = Math.floor(r() * players);
  const words = [...crowd];
  words.splice(spy, 0, odd);
  return { cat, words, spy };
}

// ---------- 2. Yolg'onchini top ----------
/** 3 bot so'z tarjimasini aytadi, bittasi yolg'on gapiradi. */
export interface LiarClaim { ko: string; said: string; truth: string }
export interface LiarRound { claims: LiarClaim[]; liar: number }
export function liarRound(r: Rng, n = 3): LiarRound {
  const ws = shuffle(wordPool(), r).slice(0, n);
  const liar = Math.floor(r() * n);
  const claims = ws.map((w, i) => {
    if (i !== liar) return { ko: w.ko, said: w.uz, truth: w.uz };
    const fake = pick(wordPool().filter((x) => x.uz !== w.uz && x.ko !== w.ko), r);
    return { ko: w.ko, said: fake.uz, truth: w.uz };
  });
  return { claims, liar };
}

// ---------- 3. Shahar-daryo: mavzu poygasi ----------
/** Mavzu e'lon qilinadi, 9 so'zdan shu mavzudagilarini tez topish kerak. */
export interface CatRound { cat: string; cells: GWord[]; hits: number }
export function catRound(r: Rng, size = 9): CatRound {
  const cats = Object.keys(CATS).filter((c) => byCat(c).length >= 3);
  const cat = pick(cats, r);
  const n = 3 + Math.floor(r() * Math.min(2, byCat(cat).length - 2)); // 3–4 ta to'g'ri
  const right = shuffle(byCat(cat), r).slice(0, n);
  const wrong = shuffle(wordPool().filter((w) => w.cat !== cat), r).slice(0, size - right.length);
  return { cat, cells: shuffle([...right, ...wrong], r), hits: right.length };
}

// ---------- 4. Butilka ----------
/** Butilka kimga tushsa — o'sha savolga javob beradi. Bot ba'zan adashadi, siz hakamlik qilasiz. */
export interface BottleQ { word: GWord; options: string[]; answer: number }
export function bottleQuestion(r: Rng): BottleQ {
  const word = pick(wordPool(), r);
  const wrong = shuffle(wordPool().filter((w) => w.uz !== word.uz), r).slice(0, 3).map((w) => w.uz);
  const options = shuffle([word.uz, ...wrong], r);
  return { word, options, answer: options.indexOf(word.uz) };
}
/** Bot javobi: ~70% to'g'ri. */
export function botAnswer(q: BottleQ, r: Rng, skill = 0.7): number {
  if (r() < skill) return q.answer;
  const others = q.options.map((_, i) => i).filter((i) => i !== q.answer);
  return pick(others, r);
}
/** Butilka burchagi → o'yinchi raqami (0 = tepada, soat yo'nalishida). */
export function bottleTarget(angleDeg: number, players: number): number {
  const a = ((angleDeg % 360) + 360) % 360;
  return Math.round(a / (360 / players)) % players;
}

// ---------- XP ----------
/** Har to'g'ri javob uchun asosiy XP va o'yinlar bo'limidagi 2x aksiya (egasi buyrug'i, 2026-12-04). */
export const GAME_XP_PER_WIN = 2;
export const GAME_XP_MULT = 2;
export const gameXpFor = (correct: number) => correct * GAME_XP_PER_WIN * GAME_XP_MULT;
/** Turnir adolatli qolishi uchun o'yinlardan kuniga ko'pi bilan 80 XP (2x bilan). */
export const GAME_XP_DAILY_CAP = 80;
export function gameXpLeft(s: GameState, now = new Date()): number {
  return Math.max(0, GAME_XP_DAILY_CAP - (s.gameXpByDay?.[dayKey(now)] ?? 0));
}
export function applyGameXp(s: GameState, xp: number, now = new Date()): { state: GameState; xp: number } {
  const give = Math.max(0, Math.min(Math.round(xp), gameXpLeft(s, now)));
  if (!give) return { state: s, xp: 0 };
  const today = dayKey(now);
  const next = grantXp(s, give, now);
  return { state: { ...next, gameXpByDay: { [today]: (s.gameXpByDay?.[today] ?? 0) + give } }, xp: give };
}
