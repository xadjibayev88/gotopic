// Qo'lda yozish: chiziqning markaz yo'lidan yumaloq uchli qalam izini yasaydi. hanzi-writer (MIT) shu ma'lumot bilan
// harfni chizib ko'rsatadi va foydalanuvchi chizig'ini tartibi, yo'nalishi va shakli bo'yicha tekshiradi.
export type Pt = readonly [number, number];
/** Bitta chiziq: 0…1 katakdagi nuqtalar (y pastga), yozilish yo'nalishida. */
export type Stroke = readonly Pt[];
export interface CharData { strokes: string[]; medians: [number, number][][] }

const len = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);
// hanzi-writer katagi: 1024 birlik, y yuqoriga, pastki chet −124.
const at = ([x, y]: Pt): [number, number] => [Math.round(x * 1024), Math.round(900 - y * 1024)];
const path = (pts: Pt[]) => `M ${pts.map((p) => at(p).join(' ')).join(' L ')} Z`;

/** Qalam izi konturi: ochiq chiziqda uchlari yumaloq, yopiq chiziqda (ㅇ) — halqa. */
export function outline(stroke: Stroke, width: number): string {
  const p = stroke.filter((q, i) => !i || len(q, stroke[i - 1]) > 1e-4), n = p.length, r = width / 2;
  const closed = n > 3 && len(p[0], p[n - 1]) < 1e-3;
  const normal = (i: number): Pt => { const l = len(p[i], p[i + 1]); return [(p[i][1] - p[i + 1][1]) / l, (p[i + 1][0] - p[i][0]) / l]; };
  const side = (i: number, s: 1 | -1): Pt => {
    const a = i > 0 ? normal(i - 1) : normal(closed ? n - 2 : 0), b = i < n - 1 ? normal(i) : normal(closed ? 0 : n - 2);
    const l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1, m: Pt = [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
    const k = (s * r) / Math.max(0.5, m[0] * a[0] + m[1] * a[1]);
    return [p[i][0] + m[0] * k, p[i][1] + m[1] * k];
  };
  // Keskin burilish (masalan き ilgagi) tashqi tomonda yumaloq, to'g'ri burchak (ㄱ) o'tkir qoladi.
  const turn = (i: number, s: 1 | -1): Pt[] => {
    if (i < 1 || i > n - 2) return [side(i, s)];
    const a = normal(i - 1), b = normal(i), cos = Math.sqrt(Math.max(0, (1 + a[0] * b[0] + a[1] * b[1]) / 2));
    const outer = (a[0] * b[1] - a[1] * b[0]) * s < 0;
    if (cos > 0.68 || !outer) return [side(i, s)];
    const l = Math.hypot(a[0] + b[0], a[1] + b[1]);
    const ways: Pt[] = l > 0.05 ? [a, [(a[0] + b[0]) / l, (a[1] + b[1]) / l], b] : [a, [a[1] * s, -a[0] * s], b];
    return ways.map((m) => [p[i][0] + m[0] * r * s, p[i][1] + m[1] * r * s]);
  };
  const run = (s: 1 | -1, last: number) => Array.from({ length: last }, (_, i) => turn(i, s)).flat();
  const loop = (s: 1 | -1) => Array.from({ length: n - 1 }, (_, i) => side(i, s));
  if (closed) return `${path(loop(1))} ${path(loop(-1).reverse())}`;
  const cap = (c: Pt, from: Pt): Pt[] => {
    const t = Math.atan2(from[1], from[0]);
    return [1, 2, 3, 4, 5].map((k) => [c[0] + r * Math.cos(t - (k * Math.PI) / 6), c[1] + r * Math.sin(t - (k * Math.PI) / 6)]);
  };
  const e = normal(n - 2), s = normal(0);
  return path([...run(1, n), ...cap(p[n - 1], e), ...run(-1, n).reverse(), ...cap(p[0], [-s[0], -s[1]])]);
}

export const toData = (strokes: readonly Stroke[], width: number): CharData => ({
  strokes: strokes.map((s) => outline(s, width)),
  medians: strokes.map((s) => s.map(at)),
});
