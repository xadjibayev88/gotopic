// Koreyscha matn: har bir so'zni bosganda o'zbekcha tarjimasi pufakchada chiqadi (TOPIK savollari va matnlari).
import { useEffect, useState } from 'react';
import { glossKey, hasHangul, type Gloss } from '../data/topikAll';

/** active — hozir o'qilayotgan so'zning tartibi (faqat so'zlar, bo'shliqsiz sanaladi; karaoke). */
export function Glossed({ text, words, active }: { text: string; words?: Gloss; active?: number }) {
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
  let w = -1;
  return (
    <>
      {parts.map((p, i) => {
        if (p.trim()) w++;
        const now = active !== undefined && w === active && !!p.trim();
        const key = glossKey(p);
        const g = words && hasHangul(key) ? words[key] : undefined;
        if (!g) return <span key={i} className={now ? 'gl-now' : undefined}>{p}</span>;
        return (
          <span key={i} className={`gl-word ${open === i ? 'on' : ''} ${now ? 'gl-now' : ''}`} role="button" tabIndex={0}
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
