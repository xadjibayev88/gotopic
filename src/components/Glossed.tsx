// Koreyscha matn: har bir so'zni bosganda o'zbekcha tarjimasi pufakchada chiqadi (TOPIK savollari va matnlari).
import { useEffect, useState } from 'react';
import { glossKey, hasHangul, type Gloss } from '../data/topikAll';

export function Glossed({ text, words }: { text: string; words?: Gloss }) {
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    if (open === null) return;
    const close = () => setOpen(null);
    const t = window.setTimeout(close, 3500);
    document.addEventListener('pointerdown', close, { once: true });
    return () => {
      clearTimeout(t);
      document.removeEventListener('pointerdown', close);
    };
  }, [open]);
  const parts = text.split(/(\s+)/);
  return (
    <>
      {parts.map((p, i) => {
        const key = glossKey(p);
        const g = words && hasHangul(key) ? words[key] : undefined;
        if (!g) return <span key={i}>{p}</span>;
        return (
          <span key={i} className={`gl-word ${open === i ? 'on' : ''}`} role="button" tabIndex={0}
            onPointerDown={(e) => { e.stopPropagation(); setOpen(open === i ? null : i); }}
            onKeyDown={(e) => { if (e.key === 'Enter') setOpen(open === i ? null : i); }}>
            {p}
            {open === i && <span className="gl-tip" role="tooltip">{g}</span>}
          </span>
        );
      })}
    </>
  );
}
