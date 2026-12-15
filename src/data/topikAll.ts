// TOPIK mashqlari: asosiy to'plam (topik.ts) + qo'shimcha to'plam (topik-extra.json) va so'z tarjimalari.
import { GRAM_CATS, GRAMMAR as BASE_GRAMMAR, LISTENING as BASE_LISTENING, READING as BASE_READING, type GramItem, type TopikText } from './topik';
import extra from './topik-extra.json';

export type Gloss = Record<string, string>;
export interface GramItemX extends GramItem { uz?: string; words?: Gloss }
export interface TopikTextX extends TopikText { words?: Gloss }

type Extra = {
  grammarGloss: Record<string, { uz: string; words: Gloss }>;
  grammar: GramItemX[];
  reading: TopikTextX[];
  listening: TopikTextX[];
  textGloss: Record<string, Gloss>;
};
const X = extra as unknown as Extra;

export { GRAM_CATS };
export const GRAMMAR: GramItemX[] = [
  ...BASE_GRAMMAR.map((g) => ({ ...g, ...(X.grammarGloss[g.q] ?? {}) })),
  ...X.grammar,
];
export const READING: TopikTextX[] = [...BASE_READING.map((t) => ({ ...t, words: X.textGloss[t.title] })), ...X.reading];
export const LISTENING: TopikTextX[] = [...BASE_LISTENING.map((t) => ({ ...t, words: X.textGloss[t.title] })), ...X.listening];

/** So'zni lug'at kaliti ko'rinishiga keltiradi (bo'sh joy, tinish belgilari va «___» olib tashlanadi). */
export const glossKey = (tok: string) => tok.replace(/___|[.,?!«»()":;]/g, '').trim();
export const hasHangul = (s: string) => /[가-힣ㄱ-ㆎ]/.test(s);
