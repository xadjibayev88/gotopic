// Horining gapi katta yozuvda: har yangi so'z kelgan zahoti yumshoq ochiladi, koreyscha so'zlar rangda ajralib turadi.
import { useMemo } from 'react';
import { parseRich } from '../../engine/tutor';
import { displayText } from '../../engine/voice/markers';

const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]/;
/** Uzun javob kichikroq yozuvda: ekrandan chiqib ketmaydi. */
export const sizeOf = (n: number): '' | 'mid' | 'long' => (n > 230 ? 'long' : n > 120 ? 'mid' : '');

export function saidWords(text: string, streaming = false): { w: string; ko: boolean }[] {
  return parseRich(displayText(text), streaming).flatMap((s) => (s.text.match(/\S+/g) ?? []).map((w) => ({ w, ko: s.kind === 'fr' || HANGUL.test(w) })));
}

export function Said({ text, streaming }: { text: string; streaming: boolean }) {
  const words = useMemo(() => saidWords(text, streaming), [text, streaming]);
  return <p className={`hv-ai ${sizeOf(text.length)}`} data-no-i18n>{words.map((x, i) => <span key={i} className={x.ko ? 'w ko' : 'w'}>{x.w} </span>)}</p>;
}
