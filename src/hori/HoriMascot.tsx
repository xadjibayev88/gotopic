// <HoriMascot emotion="celebrating" outfit="default" size="large" interactive animation="auto" />
// Avval shu holatning tayyor rasmi ko'rinadi, 3D qism keyin yuklanadi. WebGL bo'lmasa yoki internet tejalayotgan bo'lsa — rasm qoladi.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { reducedMotion } from '../engine/reduce-motion';
import type { EmotionName } from './emotions';
import type { OutfitName } from './outfits';
import type { View } from './stage';
import { FRAME, frameFor, OFF_KEY, type Frame } from './frame';
import { EASTER, TOUCH } from './names';
import { useHoriOutfit } from './outfit-context';
import './hori.css';

const STILLS = import.meta.glob('./stills/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const stillUrl = (e: string, f: Frame = 'full') => STILLS[`./stills/${e}${f === 'bust' ? '-b' : ''}.webp`] ?? STILLS[`./stills/idle${f === 'bust' ? '-b' : ''}.webp`];
const WEAR = import.meta.glob('./stills/wear/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const wearUrl = (o: OutfitName, f: Frame = 'full') => WEAR[`./stills/wear/${o}${f === 'bust' ? '-b' : ''}.webp`];
const SIZES = { small: 64, medium: 120, large: 200, hero: 280 } as const;

export type HoriProps = {
  emotion?: EmotionName; outfit?: OutfitName; size?: number | keyof typeof SIZES; interactive?: boolean;
  /** auto — jonli 3D (kichik o'lchamda yengilroq), still — faqat rasm. */
  animation?: 'auto' | 'still';
  /** Bir martalik reaksiya: qiymat o'zgarganda o'ynaydi, tugagach `emotion` ga qaytadi. */
  react?: { emotion: EmotionName; ms?: number; priority?: number; key: number | string }; onReactEnd?: () => void;
  /** Ovoz balandligi 0..1 — og'iz shunga mos ochiladi. */
  level?: number; /** «+N XP» lavhasidagi haqiqiy ball. */ xp?: number; look?: boolean; frame?: Frame; speed?: number; className?: string; style?: CSSProperties; label?: string;
  onTap?: () => void;
};

let engine: Promise<typeof import('./stage')> | null = null;
let dead = (() => { try { return Number(localStorage.getItem(OFF_KEY)) > Date.now(); } catch { return false; } })();
function canRun(): boolean {
  if (dead || typeof window === 'undefined') return false;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection; if (c?.saveData || c?.effectiveType === 'slow-2g' || c?.effectiveType === '2g') return false;
  return 'WebGL2RenderingContext' in window;
}
/** 3D qismni oldindan yuklab qo'yadi (ilova bo'sh turganda). */
export function preloadHori() { if (canRun()) void (engine ??= import('./stage')).catch(() => { engine = null; }); }

export function HoriMascot({ emotion = 'idle', outfit, size = 'medium', interactive = false, animation = 'auto', react, onReactEnd, level = 0, xp, look = true, frame, speed = 1, className = '', style, label, onTap }: HoriProps) {
  const px = typeof size === 'number' ? size : SIZES[size]; const fr = frame ?? frameFor(px); const worn = useHoriOutfit(); const wear = outfit ?? worn;
  const box = useRef<HTMLSpanElement>(null), cv = useRef<HTMLCanvasElement>(null), view = useRef<View | null>(null); const latest = useRef({ emotion, wear, px, fr }); latest.current = { emotion, wear, px, fr };
  const [live, setLive] = useState(false); const live3d = animation === 'auto' && px >= 40;
  const [off3d, setOff3d] = useState(() => dead);
  const end = useRef(onReactEnd); end.current = onReactEnd;

  useEffect(() => {
    if (!live3d || off3d || !canRun()) return;
    let off = false, seen = false; const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting; const v = view.current;
      if (v) { eng?.show(v, seen); return; }
      if (seen && !starting) start();
    }, { rootMargin: '60px' });
    let eng: typeof import('./stage') | null = null, starting = false;
    const quit = () => { dead = true; setOff3d(true); };
    const start = () => {
      starting = true;
      (engine ??= import('./stage')).then(async (m) => {
        eng = m; m.onGiveUp.add(quit); if (off || !cv.current) return; const l = latest.current;
        const v = await m.mount(cv.current, { size: l.px, frame: l.fr, emotion: l.emotion, outfit: l.wear }); if (off) { m.unmount(v); return; }
        view.current = v; const c = latest.current; v.size = c.px; v.actor.setBase(c.emotion); v.actor.setOutfit(c.wear); v.actor.reduced = reducedMotion(); v.actor.speed = speed; v.actor.follow = look; v.resetFirst(() => setLive(true)); m.show(v, seen);
      }).catch(() => { dead = true; engine = null; });
    };
    if (box.current) io.observe(box.current);
    return () => { off = true; io.disconnect(); eng?.onGiveUp.delete(quit); if (view.current && eng) eng.unmount(view.current); view.current = null; setLive(false); };
  }, [live3d, off3d]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { view.current?.actor.setBase(emotion); }, [emotion]);
  useEffect(() => { view.current?.actor.setOutfit(wear); }, [wear]);
  useEffect(() => { const v = view.current; if (v) { v.size = px; v.frame = fr; } }, [px, fr]);
  useEffect(() => { const v = view.current; if (v) { v.actor.level = Math.max(0, Math.min(1, level)); v.actor.speed = speed; v.actor.follow = look; } }, [level, speed, look, live]);
  useEffect(() => { if (react && live) view.current?.actor.play(react.emotion, react.ms, react.priority ?? 2, () => end.current?.()); }, [react?.key, live]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (live && xp !== undefined) void engine?.then((m) => m.setXpLabel(xp)); }, [xp, live]);

  const taps = useRef({ n: 0, at: 0, last: '' });
  const tap = () => {
    onTap?.(); const a = view.current?.actor, t = taps.current; if (!a) return; const now = Date.now(); t.n = now - t.at < 1400 ? t.n + 1 : 1; t.at = now;
    // ketma-ket ko'p bosilsa boshi aylanadi; 14 tadan bittasi — kutilmagan hazil
    let e: EmotionName; if (t.n >= 6) { e = 'dizzy'; t.n = 0; } else { const list = Math.random() < 1 / 14 ? EASTER : TOUCH; do e = list[Math.floor(Math.random() * list.length)]; while (e === t.last); }
    t.last = e; a.play(e, EASTER.includes(e) ? 3800 : 2200, 1); if ('vibrate' in navigator) { try { navigator.vibrate(8); } catch { /* yo'q */ } }
  };
  const f = FRAME[fr], pct = (n: number) => `${n * 100}%`; const at: CSSProperties = { left: pct(f.left), top: pct(f.top), width: pct(f.w), height: pct(f.h) };
  return (
    <span ref={box} className={`hori ${live ? 'is-live' : ''} ${className}`} style={{ width: px, height: px, ...style }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label || interactive ? undefined : true} data-emotion={emotion}>
      <img className="hori-still" src={wear === 'default' ? stillUrl(emotion, fr) : wearUrl(wear, fr)} alt="" style={at} draggable={false} decoding="async" />
      {live3d && <canvas ref={cv} className="hori-cv" style={at} />}
      {interactive && <button type="button" className="hori-tap" aria-label="Hori" onClick={tap} />}
    </span>
  );
}
