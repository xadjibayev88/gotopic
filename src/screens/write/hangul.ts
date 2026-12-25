// Hangul chiziqlari: 24 asosiy harf Koreya maktab darsligidagi tartibda, qo'sh va birikma harflar shulardan yig'iladi.
// Har qanday bo'g'in (가 … 힣) harflarini to'g'ri joylashtirib hosil qilinadi — alohida rasm yoki fayl kerak emas.
import { toData, type CharData, type Pt, type Stroke } from './strokes';

export const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
export const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄱㅅ', 'ㄴ', 'ㄴㅈ', 'ㄴㅎ', 'ㄷ', 'ㄹ', 'ㄹㄱ', 'ㄹㅁ', 'ㄹㅂ', 'ㄹㅅ', 'ㄹㅌ', 'ㄹㅍ', 'ㄹㅎ', 'ㅁ', 'ㅂ', 'ㅂㅅ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const TWIN: Record<string, string> = { ㄲ: 'ㄱㄱ', ㄸ: 'ㄷㄷ', ㅃ: 'ㅂㅂ', ㅆ: 'ㅅㅅ', ㅉ: 'ㅈㅈ' };
/** Birikma unli: gorizontal qism + vertikal qism. */
const MIX: Record<string, [string, string]> = { ㅘ: ['ㅗ', 'ㅏ'], ㅙ: ['ㅗ', 'ㅐ'], ㅚ: ['ㅗ', 'ㅣ'], ㅝ: ['ㅜ', 'ㅓ'], ㅞ: ['ㅜ', 'ㅔ'], ㅟ: ['ㅜ', 'ㅣ'], ㅢ: ['ㅡ', 'ㅣ'] };
const FLAT = 'ㅗㅛㅜㅠㅡ';

/** Katak: x, y, eni, bo'yi (0…1). */
type Box = readonly [number, number, number, number];
const curve = (a: Pt, b: Pt, c: Pt, d: Pt, n = 10): Pt[] => Array.from({ length: n }, (_, i) => {
  const t = (i + 1) / n, u = 1 - t;
  return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]) as unknown as Pt;
});

/** Bitta undosh. `lean` — vertikal unli chapida: ㄱ va ㅋ pastga qiyalab tushadi (가). */
function consonant(c: string, [x, y, w, h]: Box, lean: boolean): Stroke[] {
  const P = (u: number, v: number): Pt => [x + u * w, y + v * h];
  const L = (...q: [number, number][]): Stroke => q.map(([u, v]) => P(u, v));
  const ring = (cu: number, cv: number, r: number): Stroke => {
    const [ox, oy] = P(cu, cv);
    return Array.from({ length: 33 }, (_, i) => { const t = -Math.PI / 2 - (i / 32) * 2 * Math.PI; return [ox + r * Math.cos(t), oy + r * Math.sin(t)] as const; });
  };
  const fall = (from: [number, number], to: [number, number]): Pt[] => curve(P(...from), P(from[0], from[1] + (to[1] - from[1]) * 0.45), P(to[0] + (from[0] - to[0]) * 0.42, to[1] - (to[1] - from[1]) * 0.22), P(...to));
  const hook = (v0: number, v1: number): Stroke => (lean ? [P(0.06, v0), P(0.9, v0), ...fall([0.9, v0], [0.08, v1])] : L([0.06, v0], [0.92, v0], [0.92, v1]));
  switch (c) {
    case 'ㄱ': return [hook(0.06, 0.95)];
    case 'ㄴ': return [L([0.1, 0.05], [0.1, 0.92], [0.95, 0.92])];
    case 'ㄷ': return [L([0.1, 0.08], [0.92, 0.08]), L([0.1, 0.08], [0.1, 0.92], [0.95, 0.92])];
    case 'ㄹ': return [L([0.08, 0.06], [0.92, 0.06], [0.92, 0.49]), L([0.08, 0.49], [0.92, 0.49]), L([0.08, 0.49], [0.08, 0.93], [0.96, 0.93])];
    case 'ㅁ': return [L([0.1, 0.08], [0.1, 0.92]), L([0.1, 0.08], [0.9, 0.08], [0.9, 0.92]), L([0.1, 0.92], [0.9, 0.92])];
    case 'ㅂ': return [L([0.1, 0.03], [0.1, 0.94]), L([0.9, 0.03], [0.9, 0.94]), L([0.1, 0.46], [0.9, 0.46]), L([0.1, 0.94], [0.9, 0.94])];
    case 'ㅅ': return [[P(0.52, 0.05), ...fall([0.52, 0.05], [0.04, 0.95])], [P(0.5, 0.38), ...curve(P(0.5, 0.38), P(0.56, 0.6), P(0.74, 0.84), P(0.97, 0.95))]];
    case 'ㅇ': return [ring(0.5, 0.5, Math.min(w, h) * 0.46)];
    case 'ㅈ': return [[P(0.06, 0.08), P(0.88, 0.08), ...fall([0.88, 0.08], [0.04, 0.95])], [P(0.6, 0.5), ...curve(P(0.6, 0.5), P(0.68, 0.7), P(0.8, 0.86), P(0.97, 0.95), 6)]];
    case 'ㅊ': return [L([0.32, 0.02], [0.68, 0.02]), [P(0.06, 0.27), P(0.88, 0.27), ...fall([0.88, 0.27], [0.04, 0.97])], [P(0.6, 0.62), ...curve(P(0.6, 0.62), P(0.68, 0.78), P(0.8, 0.9), P(0.97, 0.97), 6)]];
    case 'ㅋ': return [hook(0.06, 0.95), L([0.08, 0.46], [lean ? 0.74 : 0.92, 0.46])];
    case 'ㅌ': return [L([0.1, 0.06], [0.92, 0.06]), L([0.1, 0.49], [0.9, 0.49]), L([0.1, 0.06], [0.1, 0.93], [0.95, 0.93])];
    case 'ㅍ': return [L([0.05, 0.08], [0.95, 0.08]), L([0.3, 0.08], [0.3, 0.92]), L([0.7, 0.08], [0.7, 0.92]), L([0.02, 0.92], [0.98, 0.92])];
    default: return [L([0.32, 0.02], [0.68, 0.02]), L([0.04, 0.27], [0.96, 0.27]), ring(0.5, 0.7, Math.min(w * 0.4, h * 0.27))]; // ㅎ
  }
}

function vowel(v: string, [x, y, w, h]: Box): Stroke[] {
  const L = (...q: [number, number][]): Stroke => q.map(([a, b]) => [x + a * w, y + b * h] as const);
  const up = (a: number) => L([a, 0], [a, 1]);
  switch (v) {
    case 'ㅏ': return [up(0.3), L([0.3, 0.46], [0.95, 0.46])];
    case 'ㅑ': return [up(0.3), L([0.3, 0.34], [0.95, 0.34]), L([0.3, 0.58], [0.95, 0.58])];
    case 'ㅓ': return [L([0.05, 0.46], [0.7, 0.46]), up(0.7)];
    case 'ㅕ': return [L([0.05, 0.34], [0.7, 0.34]), L([0.05, 0.58], [0.7, 0.58]), up(0.7)];
    case 'ㅣ': return [up(0.5)];
    case 'ㅐ': return [up(0.16), L([0.16, 0.46], [0.8, 0.46]), up(0.8)];
    case 'ㅒ': return [up(0.16), L([0.16, 0.34], [0.8, 0.34]), L([0.16, 0.58], [0.8, 0.58]), up(0.8)];
    case 'ㅔ': return [L([0, 0.46], [0.42, 0.46]), up(0.42), up(0.88)];
    case 'ㅖ': return [L([0, 0.34], [0.42, 0.34]), L([0, 0.58], [0.42, 0.58]), up(0.42), up(0.88)];
    case 'ㅗ': return [L([0.5, 0.05], [0.5, 0.82]), L([0.02, 0.82], [0.98, 0.82])];
    case 'ㅛ': return [L([0.32, 0.05], [0.32, 0.82]), L([0.68, 0.05], [0.68, 0.82]), L([0.02, 0.82], [0.98, 0.82])];
    case 'ㅜ': return [L([0.02, 0.18], [0.98, 0.18]), L([0.5, 0.18], [0.5, 1])];
    case 'ㅠ': return [L([0.02, 0.18], [0.98, 0.18]), L([0.32, 0.18], [0.32, 1]), L([0.68, 0.18], [0.68, 1])];
    default: return [L([0.02, 0.5], [0.98, 0.5])]; // ㅡ
  }
}

/** Bir yoki ikki undosh bitta katakda (ㄲ, ㄳ …). */
function cluster(c: string, box: Box, lean: boolean): Stroke[] {
  const parts = TWIN[c] ?? c;
  if (parts.length === 1) return consonant(parts, box, lean);
  const [x, y, w, h] = box, half = w * 0.45;
  return [...consonant(parts[0], [x, y, half, h], lean), ...consonant(parts[1], [x + w - half, y, half, h], lean)];
}

/** Harf yoki bo'g'in chiziqlari va qalam qalinligi. Hangul bo'lmasa — null. */
export function strokesOf(ch: string): { strokes: Stroke[]; width: number } | null {
  if (CHO.includes(ch) && ch) return { strokes: cluster(ch, TWIN[ch] ? [0.12, 0.24, 0.76, 0.52] : [0.2, 0.2, 0.6, 0.6], false), width: 0.088 };
  if (JUNG.includes(ch) && ch) {
    const m = MIX[ch];
    if (m) return { strokes: [...vowel(m[0], [0.1, 0.42, 0.52, 0.34]), ...vowel(m[1], [0.66, 0.12, 0.26, 0.76])], width: 0.08 };
    return { strokes: vowel(ch, FLAT.includes(ch) ? [0.12, 0.3, 0.76, 0.42] : [0.28, 0.12, 0.46, 0.76]), width: 0.088 };
  }
  const o = ch.charCodeAt(0) - 0xac00;
  if (!(o >= 0 && o < 11172)) return null;
  const c = CHO[Math.floor(o / 588)], v = JUNG[Math.floor((o % 588) / 28)], f = JONG[o % 28], mix = MIX[v];
  const width = (f ? 0.062 : 0.074) - (TWIN[c] || f.length > 1 || TWIN[f] ? 0.008 : 0);
  const tail = f ? cluster(f, f.length > 1 || TWIN[f] ? [0.12, 0.68, 0.78, 0.27] : [0.22, 0.68, 0.6, 0.27], false) : [];
  if (mix) {
    const head: Box = f ? [0.1, 0.05, 0.44, 0.27] : [0.1, 0.08, 0.46, 0.38];
    const low: Box = f ? [0.05, 0.36, 0.56, 0.2] : [0.05, 0.52, 0.58, 0.3], high: Box = f ? [0.68, 0.04, 0.27, 0.58] : [0.68, 0.05, 0.27, 0.9];
    return { strokes: [...cluster(c, head, false), ...vowel(mix[0], low), ...vowel(mix[1], high), ...tail], width };
  }
  if (FLAT.includes(v)) {
    const head: Box = f ? [0.24, 0.05, 0.52, 0.27] : [0.22, 0.08, 0.56, 0.4], low: Box = f ? [0.06, 0.37, 0.88, 0.22] : [0.06, 0.54, 0.88, 0.32];
    return { strokes: [...cluster(c, head, false), ...vowel(v, low), ...tail], width };
  }
  const head: Box = f ? [0.09, 0.08, 0.44, 0.46] : [0.08, 0.16, 0.46, 0.6], high: Box = f ? [0.6, 0.04, 0.34, 0.58] : [0.6, 0.05, 0.34, 0.9];
  return { strokes: [...cluster(c, head, true), ...vowel(v, high), ...tail], width };
}

export function charData(ch: string): CharData | null {
  const s = strokesOf(ch);
  return s && toData(s.strokes, s.width);
}
