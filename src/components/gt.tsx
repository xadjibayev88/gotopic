// Yangi dizayn tizimining umumiy qismlari (design/base.css → .gt-*).
import { Art3D, type ArtKind } from '../nx/Art3D';
import { useLayoutEffect, useRef, type CSSProperties, type HTMLAttributes, type ReactNode, type RefObject } from 'react';

const vars = (v: Record<string, string | number>) => v as CSSProperties;

/** Matndagi birinchi Hangul harfi — bekat, karta va fon belgisi sifatida ishlatiladi. */
export function firstHangul(text: string, fallback = '한'): string {
  return /[\uAC00-\uD7A3\u3131-\u318E]/.exec(text)?.[0] ?? fallback;
}

/** Halqa: 0..1. Ochilganda va qiymat o'zgarganda silliq to'ladi. */
export function Ring({ value, size = 72, stroke = 7, tone = 'main', children, label }: { value: number; size?: number; stroke?: number; tone?: 'main' | 'gold'; children?: ReactNode; label?: string }) {
  const v = Math.max(0, Math.min(1, value));
  const r = (size - stroke) / 2;
  return (
    <span className={`gt-ring ${tone}`} style={vars({ width: `${size}px`, height: `${size}px` })} role={label ? 'img' : undefined} aria-label={label}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="bg" />
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="fg" pathLength={100} strokeDasharray="100 100" style={{ strokeDashoffset: 100 - v * 100, opacity: v > 0 ? 1 : 0 }} />
      </svg>
      <span className="gt-ring-in">{children}</span>
    </span>
  );
}

/** Progress chizig'i: kenglik emas, scaleX o'zgaradi — GPU'da silliq. */
export function Bar({ value, tone = 'main', label }: { value: number; tone?: 'main' | 'gold' | 'light'; label?: string }) {
  return (
    <span className={`gt-bar ${tone}`} role={label ? 'img' : undefined} aria-label={label}>
      <i style={{ transform: `scaleX(${Math.max(0, Math.min(1, value))})` }} />
    </span>
  );
}

/** Hangul geometriyasi: doira (ㅇ), kvadrat (ㅁ) va uchburchak (ㅅ) shaklidagi belgi. */
export function Jamo({ children, shape = 'square', tone = 'soft', size = 48 }: { children: ReactNode; shape?: 'circle' | 'square'; tone?: 'soft' | 'grad' | 'glass'; size?: number }) {
  return (
    <span className={`gt-jamo ${shape} ${tone}`} style={vars({ '--s': `${size}px` })} lang="ko" aria-hidden="true">
      {children}
    </span>
  );
}

/** Sahifa sarlavhasi: nom, izoh va o'ngda ixtiyoriy element. */
/** `art` — sarlavha yonidagi jonli 3D shakl (nx/Art3D.tsx). */
export function Head({ title, sub, side, art }: { title: string; sub?: ReactNode; side?: ReactNode; art?: ArtKind }) {
  return (
    <header className="gt-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {side}
      {art && <Art3D kind={art} size={84} />}
    </header>
  );
}

export const Chevron = () => (
  <svg className="gt-chev" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 5.5l6.5 6.5L9 18.5" />
  </svg>
);

/** Segment: ichida tugmalar, `at` — faol tugma. Tabletka faol tugmaning haqiqiy o'lchamini oladi, shuning uchun
 *  so'z uzunligi, til yoki shrift qanday bo'lsa ham matn ramkadan chiqmaydi. */
export function Seg({ at, className = '', innerRef, children, ...rest }: { at: number; innerRef?: RefObject<HTMLDivElement> } & HTMLAttributes<HTMLDivElement>) {
  const own = useRef<HTMLDivElement>(null);
  const box = innerRef ?? own;
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const buttons = [...el.querySelectorAll<HTMLElement>(':scope > button')];
    const fit = () => {
      const b = buttons[at];
      if (!b || !b.offsetWidth) return;
      // Uzun so'zli tilda sig'masa — ikonkalar yashirinadi, matn to'liq qoladi.
      el.classList.remove('tight');
      if (el.scrollWidth > el.clientWidth) el.classList.add('tight');
      el.style.setProperty('--x', `${b.offsetLeft}px`);
      el.style.setProperty('--w', `${b.offsetWidth}px`);
      if (el.scrollWidth > el.clientWidth) el.scrollLeft = b.offsetLeft - (el.clientWidth - b.offsetWidth) / 2;
    };
    fit();
    const ro = new ResizeObserver(fit);
    buttons.forEach((b) => ro.observe(b));
    return () => ro.disconnect();
  }, [at, box]);
  return (
    <div {...rest} ref={box} className={`gt-seg ${className}`}>
      <i aria-hidden="true" />
      {children}
    </div>
  );
}
