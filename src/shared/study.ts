// O'quv kontenti (K-Drama lavhalari va kitoblar): turlar, matn formati, tekshiruv va mini test.
// Bitta manba: ilova, server (admin orqali qo'shish) va scripts/content/build.mjs shu fayldan foydalanadi.

export type Level = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1'];
/** words — gapdagi har bir so'zning ma'nosi, tartib bilan. */
export interface StudyLine { ko: string; uz: string; words: string[] }
export interface Vocab { ko: string; uz: string }
export interface Grammar { title: string; text: string; examples: Vocab[] }
export interface Clip {
  id: string; title: string; titleKo: string; year: number; kind: 'film' | 'serial'; genre: string; level: Level; about: string;
  video: { yt: string; channel: string }; lines: StudyLine[]; words: Vocab[]; grammar: Grammar | null;
}
export interface Ask { q: string; /** Birinchisi — to'g'ri javob. */ options: string[] }
/** film — `./content/library/x` (kengaytmasiz): x.mp4 va x.jpg. */
export interface Chapter { id: string; title: string; titleKo: string; lines: StudyLine[]; ask: Ask[]; words?: Vocab[]; film?: string }
/** original — GoTopic asari, adapted — jamoat mulki asosida qayta hikoya, public — jamoat mulki, licensed — ruxsat bilan, catalog — matnsiz. */
export type Rights = 'original' | 'adapted' | 'public' | 'licensed' | 'catalog';
export interface Book {
  id: string; title: string; titleKo: string; author: string; authorKo: string; year: number; category: string; level: Level; rights: Rights;
  source?: string; sourceUrl?: string; about: string; chapters: Chapter[]; cover?: string; /** Jonli fon. */ film?: string; /** Rasmiy video (nashriyot, mukofot yoki studiya kanali). */ video?: { yt: string; channel: string; title: string }; buy?: { name: string; url: string }[];
}

const cut = (s: string) => s.split('|').map((x) => x.trim());
const tokens = (ko: string) => ko.split(/\s+/).filter(Boolean);
/** So'z atrofidagi tinish belgilarini olib tashlaydi (lug'atga saqlash uchun). */
export const bare = (w: string) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
export const youtubeId = (s: string): string | null => /^[\w-]{11}$/.exec(s.trim())?.[0] ?? /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})(?![\w-])/.exec(s)?.[1] ?? null;

export function parseLine(raw: string): StudyLine {
  const [ko, uz, g = ''] = cut(raw);
  const words = g.split(';').map((x) => x.trim()).filter(Boolean);
  if (!ko || !uz) throw new Error(`«${raw.slice(0, 40)}» — koreyscha gap yoki tarjima yo'q`);
  if (tokens(ko).length !== words.length) throw new Error(`«${ko}» — ${tokens(ko).length} ta so'z, ${words.length} ta izoh`);
  return { ko, uz, words };
}

/**
 * Kontent tanasi: har qatorning birinchi belgisi turini bildiradi.
 * `> gap | tarjima | so'zma-so'z;…`, `w so'z | tarjima` (bob ichida — shu bobniki), `g nom | izoh | misol = tarjima ; …`, `= bob | koreyscha nom`, `? savol | to'g'ri | xato | xato`.
 */
export function parseBody(id: string, text: string): { lines: StudyLine[]; words: Vocab[]; grammar: Grammar | null; chapters: Chapter[] } {
  const out = { lines: [] as StudyLine[], words: [] as Vocab[], grammar: null as Grammar | null, chapters: [] as Chapter[] };
  for (const l of text.split('\n').map((x) => x.trim()).filter((x) => x && !x.startsWith('#'))) {
    const body = l.slice(1).trim();
    const ch = out.chapters.at(-1);
    if (l[0] === '>') (ch?.lines ?? out.lines).push(parseLine(body));
    else if (l[0] === 'w') {
      const [ko, uz] = cut(body);
      if (!ko || !uz) throw new Error(`So'z to'liq emas: «${body}»`);
      if (ch) (ch.words ??= []).push({ ko, uz }); else out.words.push({ ko, uz });
    } else if (l[0] === 'g') {
      const [title, note, ex = ''] = cut(body);
      const examples = ex.split(' ; ').filter(Boolean).map((e) => { const [ko, uz] = e.split(' = ').map((x) => x.trim()); return { ko, uz: uz ?? '' }; });
      if (!title || !note || examples.some((e) => !e.uz)) throw new Error("Grammatika izohi to'liq emas");
      out.grammar = { title, text: note, examples };
    } else if (l[0] === '=') {
      const [title, titleKo = ''] = cut(body);
      out.chapters.push({ id: `${id}-${out.chapters.length + 1}`, title, titleKo, lines: [], ask: [] });
    } else if (l[0] === '?') {
      const [q, ...options] = cut(body);
      if (!ch || options.length !== 3) throw new Error(`Savol bob ichida va uch variantli bo'lsin: «${q}»`);
      ch.ask.push({ q, options });
    } else throw new Error(`Noma'lum qator: «${l.slice(0, 30)}»`);
  }
  return out;
}

const str = (v: unknown, max: number, name: string, min = 1): string => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length < min) throw new Error(`${name} kiritilmagan`);
  if (s.length > max) throw new Error(`${name} juda uzun`);
  return s;
};
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

export interface ContentInput {
  kind: 'clip' | 'book'; title: string; titleKo: string; author?: string; genre: string; year: number | string; level: string; about: string;
  /** Lavha: YouTube havolasi. Kitob: manba havolasi (ixtiyoriy). */
  url?: string; format?: string; rights?: string; /** Huquq asosi: kim va qanday ruxsat bergan. */ proof: string; body: string;
}
export type ContentItem = { kind: 'clip'; proof: string; item: Clip } | { kind: 'book'; proof: string; item: Book };

/** Admin kiritgan kontentni tekshiradi. Huquq asosi ko'rsatilmasa — qabul qilinmaydi. */
export function buildItem(b: ContentInput, channel = ''): ContentItem {
  const title = str(b.title, 90, 'Nomi');
  const id = `x-${slug(title) || 'item'}`;
  const level = LEVELS.find((l) => l === b.level);
  if (!level) throw new Error("Daraja noto'g'ri");
  const year = Number(b.year);
  if (!Number.isInteger(year) || year < 1 || year > 2100) throw new Error("Yil noto'g'ri");
  const base = { id, title, titleKo: str(b.titleKo, 90, 'Koreyscha nomi'), year, level, about: str(b.about, 400, 'Izoh') };
  const genre = str(b.genre, 40, 'Janr yoki turkum');
  const proof = str(b.proof, 400, 'Huquq asosi', 8);
  const body = parseBody(id, str(b.body, 60_000, 'Matn'));
  if (b.kind === 'clip') {
    const yt = youtubeId(b.url ?? '');
    if (!yt) throw new Error("YouTube havolasi noto'g'ri");
    if (year < 2010) throw new Error("Bo'lim 2010-yildan keyingi asarlar uchun");
    if (body.lines.length < 3 || body.words.length < 4) throw new Error("Kamida 3 ta gap va 4 ta so'z kerak");
    return { kind: 'clip', proof, item: { ...base, kind: b.format === 'film' ? 'film' : 'serial', genre, video: { yt, channel }, lines: body.lines, words: body.words, grammar: body.grammar } };
  }
  const rights = (['original', 'public', 'licensed', 'adapted'] as const).find((r) => r === b.rights);
  if (!rights) throw new Error("To'liq matn uchun huquq turi tanlanmagan");
  const sourceUrl = b.url?.trim() ?? '';
  if (sourceUrl && !/^https:\/\/[^\s"'<>]+$/.test(sourceUrl)) throw new Error("Manba havolasi https:// bilan boshlansin");
  if (!body.chapters.length || body.chapters.some((c) => c.lines.length < 3)) throw new Error('Har bobda kamida 3 ta gap kerak');
  const author = str(b.author, 80, 'Muallif');
  return { kind: 'book', proof, item: { ...base, author, authorKo: author, category: genre, rights, source: proof, sourceUrl, chapters: body.chapters } };
}

// ---------- Mini test ----------

export interface Question {
  ask: string; ko?: string; options: string[]; answer: string; koOptions?: boolean;
  /** listen — gap faqat eshitiladi; build — `options` bo'laklaridan `answer` gapi tuziladi. */
  kind?: 'listen' | 'build'; /** O'zbekcha ko'rsatma (tarjima yoki so'z). */ uz?: string;
}
const mix = <T,>(a: readonly T[], rand: () => number): T[] => {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};
const uniq = <T,>(a: T[], key: (x: T) => string) => a.filter((x, i) => a.findIndex((y) => key(y) === key(x)) === i);

/**
 * Matn savollari, so'z ma'nosi (ikki yo'nalishda), eshitib tushunish, tarjima, bo'sh joy va gap tuzish.
 * Variantlar shu matndan olinadi va takrorlanmaydi.
 */
export function makeQuiz(lines: StudyLine[], words: Vocab[], ask: Ask[] = [], rand: () => number = Math.random): Question[] {
  const out: Question[] = ask.map((a) => ({ ask: a.q, options: mix(a.options, rand), answer: a.options[0] }));
  const vocab = uniq(uniq(words.length ? words : lines.flatMap((l) => tokens(l.ko).map((t, i) => ({ ko: bare(t), uz: l.words[i] }))).filter((v) => v.ko.length > 1 && !/[(-]/.test(v.uz)), (v) => v.uz), (v) => v.ko);
  if (vocab.length >= 3) mix(vocab, rand).slice(0, 4).forEach((w, i) => {
    const opts = mix([w, ...mix(vocab.filter((v) => v !== w), rand).slice(0, 2)], rand);
    out.push(i % 2 ? { ask: 'Koreyschasini toping', uz: w.uz, options: opts.map((v) => v.ko), answer: w.ko, koOptions: true }
      : { ask: "Bu so'z nimani anglatadi?", ko: w.ko, options: opts.map((v) => v.uz), answer: w.uz });
  });
  const pool = uniq(uniq(lines, (l) => l.uz), (l) => l.ko);
  if (pool.length < 3) return out;
  // Har mashqqa boshqa gap; gap kam bo'lsa — aylanib qaytadi.
  const deck = mix(pool, rand);
  let n = 0;
  const next = () => deck[n++ % deck.length];
  const means = (l: StudyLine) => mix([l, ...mix(pool.filter((x) => x !== l), rand).slice(0, 2)], rand).map((x) => x.uz);
  const heard = next();
  out.push({ kind: 'listen', ask: "Eshiting va ma'nosini tanlang", ko: heard.ko, options: means(heard), answer: heard.uz });
  const read = next();
  out.push({ ask: 'Gapning tarjimasini tanlang', ko: read.ko, options: means(read), answer: read.uz });
  for (const b of [next(), next()]) {
    const toks = tokens(b.ko);
    const own = toks.map(bare);
    const at = own.reduce((best, t, i) => (t.length > own[best].length ? i : best), 0);
    const wrong = uniq(mix(pool.filter((l) => l !== b).flatMap((l) => tokens(l.ko).map(bare)), rand).filter((t) => t.length > 1 && !own.includes(t)), (t) => t).slice(0, 2);
    if (wrong.length === 2) out.push({ ask: "Bo'sh joyni to'ldiring", uz: b.uz, ko: toks.map((t, i) => (i === at ? t.replace(own[at], '____') : t)).join(' '), options: mix([own[at], ...wrong], rand), answer: own[at], koOptions: true });
  }
  const fit = deck.filter((l) => { const k = tokens(l.ko); return k.length >= 3 && k.length <= 6 && new Set(k).size === k.length; });
  for (const l of [...fit.filter((x) => deck.indexOf(x) >= n), ...fit.filter((x) => deck.indexOf(x) < n)].slice(0, 2)) {
    const toks = tokens(l.ko);
    let tiles = mix(toks, rand);
    if (tiles.join(' ') === l.ko) tiles = [...toks.slice(1), toks[0]];
    out.push({ kind: 'build', ask: 'Gapni matndagidek tuzing', uz: l.uz, options: tiles, answer: toks.join(' '), koOptions: true });
  }
  return out;
}
export const PASS = 0.6;
