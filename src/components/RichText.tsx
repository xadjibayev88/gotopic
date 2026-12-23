// AI javobi: koreyscha qismlar bosiladigan (ma'no va talaffuz), qalin matn va oddiy matn.
import { useMemo } from 'react';
import { parseRich } from '../engine/tutor';
import { useStore } from '../state/store';
import { FrChip } from './FrChip';

export function RichText({ text, streaming = false }: { text: string; streaming?: boolean }) {
  const { state } = useStore();
  const segs = useMemo(() => parseRich(text, streaming), [text, streaming]);
  // Tarjima uchun kontekst: shu xabarning o'zbekcha qismi (qisqa).
  const ctx = useMemo(() => segs.filter((x) => x.kind !== 'fr').map((x) => x.text).join(' ').slice(0, 300), [segs]);
  return (
    <>
      {segs.map((s, i) =>
        s.kind === 'fr' ? (
          <FrChip key={i} text={s.text} context={ctx} rate={state.settings.ttsRate} />
        ) : s.kind === 'bold' ? (
          <b key={i}>{s.text}</b>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}
