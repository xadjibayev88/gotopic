// Geografiya o'yinlari uchun umumiy mantiq (mijoz ham, server duel ham ishlatadi).
// Ma'lumot: src/shared/geo-countries.json — [ISO2, ISO raqam, o'zbekcha nom, koreyscha nom, poytaxt, kenglik, uzunlik].
export type Country = [a2: string, num: string, uz: string, ko: string, cap: string, lat: number, lon: number];
export type Rng = (n: number) => number;

/** Xaritada ko'rinmaydigan (juda kichik) davlatlar — «davlat rejimi»da so'ralmaydi. */
export const NO_MAP = new Set(['702']);

/** ISO2 → bayroq emoji (regional indikator harflari). */
export const flagOf = (a2: string) => String.fromCodePoint(...[...a2.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));

/** Ikki nuqta orasidagi masofa (km, gaversinus). */
export function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371;
  const toR = (d: number) => (d * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat);
  const dLon = toR(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Masofa → ochko: 0 km = max, har ~2000 km da e ga kamayadi. */
export const pinPoints = (dist: number, max = 1000, scale = 2000) => Math.round(max * Math.exp(-Math.max(0, dist) / scale));

export type GeoKind = 'flag' | 'capital' | 'country' | 'pin' | 'flagpick' | 'shape';
export type GeoQ =
  | { type: 'mc'; kind: 'flag' | 'capital' | 'country' | 'flagpick' | 'shape'; prompt: string; sub?: string; country?: string; options: string[]; answer: number }
  | { type: 'pin'; kind: 'pin'; prompt: string; sub?: string; lat: number; lon: number };

export function shuffle<T>(a: T[], r: Rng): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = r(i + 1);
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const pos = (c: Country) => ({ lat: c[5], lon: c[6] });
/** Chalg'ituvchi variantlar: eng yaqin 8 davlatdan 3 tasi — qo'shnilarni ajrata olish qiziqroq. */
function near(c: Country, all: Country[], r: Rng, n = 3): Country[] {
  const others = all.filter((x) => x[0] !== c[0]).sort((a, b) => km(pos(c), pos(a)) - km(pos(c), pos(b)));
  return shuffle(others.slice(0, 8), r).slice(0, n);
}

/** Bu davlatdan shu turdagi savol berish mumkinmi (masalan, Singapur → Singapur poytaxt savoli juda oson). */
export function askable(kind: GeoKind, c: Country): boolean {
  if (kind === 'country' || kind === 'shape') return !NO_MAP.has(c[1]);
  if (kind === 'capital') { const a = c[2].toLowerCase(), b = c[4].toLowerCase(); return !b.includes(a) && !a.includes(b); }
  return true;
}

export function geoQuestion(kind: GeoKind, c: Country, all: Country[], r: Rng): GeoQ {
  if (kind === 'pin') return { type: 'pin', kind, prompt: c[4], sub: `${c[2]} poytaxti · ${c[3]}`, lat: c[5], lon: c[6] };
  const pool = kind === 'country' || kind === 'shape' ? all.filter((x) => !NO_MAP.has(x[1])) : all;
  const wrong = near(c, pool, r);
  const pickText = (x: Country) => (kind === 'capital' ? x[4] : kind === 'flagpick' ? flagOf(x[0]) : x[2]);
  const options = shuffle([c, ...wrong], r).map(pickText);
  const answer = options.indexOf(pickText(c));
  if (kind === 'flag') return { type: 'mc', kind, prompt: flagOf(c[0]), options, answer };
  if (kind === 'capital') return { type: 'mc', kind, prompt: c[2], sub: c[3], options, answer };
  // Qo'shni davlatlar bayroqlari ko'pincha o'xshash — shuning uchun qiyinroq
  if (kind === 'flagpick') return { type: 'mc', kind, prompt: c[2], sub: c[3], options, answer };
  if (kind === 'shape') return { type: 'mc', kind, prompt: 'Bu kontur qaysi davlat?', country: c[1], options, answer };
  return { type: 'mc', kind, prompt: 'Bu qaysi davlat?', country: c[1], options, answer };
}

/** Takrorlanmas davlatlardan savollar to'plami (rejadagi turlar tartibida). */
export function geoSet(all: Country[], plan: GeoKind[], r: Rng): GeoQ[] {
  const used = new Set<string>();
  return plan.map((kind) => {
    const pool = all.filter((c) => !used.has(c[0]) && askable(kind, c));
    const c = pool[r(pool.length)];
    used.add(c[0]);
    return geoQuestion(kind, c, all, r);
  });
}

/** Kunlik sayohat uchun sanaga bog'langan RNG (hamma uchun bir xil). */
export function seeded(seed: string): Rng {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (n: number) => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
}
