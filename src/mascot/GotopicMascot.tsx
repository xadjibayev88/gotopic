// <GotopicMascot emotion={MascotEmotion.Greeting} size={120} animated showShadow onTap={…} />
// Avval afisha (shu holatning tayyor kadri), video tayyor bo'lishi bilan jonli animatsiya. O'ynatib bo'lmasa afisha qoladi.
import { memo, useEffect, useRef, useState, type CSSProperties } from 'react';
import { reducedMotion } from '../engine/reduce-motion';
import { toEmotion, type AnyEmotion } from './alias';
import { EMOTION_META, GESTURE_MS, isMoodClip, MascotEmotion, type ClipName } from './emotions';
import { frameFor, place, type Frame } from './frame';
import { MascotBubble, type BubbleSide } from './MascotBubble';
import { mascot, useMascot } from './controller';
import { dressPoster, useDress, type DressName } from './dress';
import { drawMouth, hasMouth, loadMouth, mouthNow, MOUTH_NONE } from './mouth';
import { canPlay, clipMeta, mount, onBlocked, posterUrl, redraw, setClip, setQuiet, setSpeed, show, unmount, type View } from './player';
import { useHoriOutfit } from '../hori/outfit-context';
import { OUTFITS, type OutfitName } from '../hori/outfits';
import './mascot.css';

export const MASCOT_SIZES = { small: 64, medium: 120, large: 200, hero: 280 } as const;
export type GotopicMascotProps = {
  /** 'auto' — ilovaning umumiy holati (MascotController). */
  emotion?: AnyEmotion | 'auto'; size?: number | keyof typeof MASCOT_SIZES; animated?: boolean; showShadow?: boolean; onTap?: () => void;
  /** Bosilganda o'zi javob beradi (ko'z qisadi, keyin quvonadi, ko'p bosilsa hayron bo'ladi). */
  interactive?: boolean;
  /** Umumiy gap pufakchasi shu Hori yonida chiqadi. */
  talks?: BubbleSide | false; say?: string | null;
  /** Bir martalik reaksiya: `key` o'zgarganda o'ynaydi va `emotion` ga qaytadi. */
  react?: { emotion: AnyEmotion; ms?: number; key: number | string };
  /** Ekrandagi yagona katta Hori (suhbat): og'zi ovozga bog'lanadi va kuchsiz telefonda ham jonli bo'lishga harakat qiladi. */
  hero?: boolean;
  /** Tuyg'usi saqlanadi, lekin harakati orasida dam oladi (o'quvchi gapirayotganda). */
  quiet?: boolean;
  outfit?: OutfitName; frame?: Frame; clip?: ClipName; speed?: number; /** Qisqa ishora ham to'xtamay aylansin (faqat Animation Studio). */ loop?: boolean; className?: string; style?: CSSProperties; label?: string;
};
const TAPS = [MascotEmotion.Wink, MascotEmotion.Happy, MascotEmotion.Excited, MascotEmotion.Surprised];
const still = () => reducedMotion();

export const GotopicMascot = memo(function GotopicMascot(p: GotopicMascotProps) {
  return p.emotion === 'auto' || p.talks ? <Live {...p} /> : <Figure {...p} emotion={p.emotion ?? MascotEmotion.Blinking} />;
});
/** Boshqaruvchiga ulangan: faqat shu komponent umumiy holat o'zgarganda qayta chiziladi. */
function Live({ emotion, talks, say, ...p }: GotopicMascotProps) {
  const s = useMascot();
  return <Figure {...p} emotion={emotion === 'auto' || !emotion ? s.emotion : emotion} turn={emotion === 'auto' ? s.turn : 0} talks={talks} say={say ?? (talks ? s.say : null)} sayId={s.sayId} />;
}

function Figure({ emotion, size = 'medium', animated = true, showShadow = true, onTap, interactive = false, talks = false, say, sayId = 0, react, outfit, frame, clip, speed = 1, loop = false, hero = false, quiet = false, className = '', style, label, turn = 0 }: Omit<GotopicMascotProps, 'emotion'> & { emotion: AnyEmotion | 'auto'; turn?: number; sayId?: number }) {
  const px = typeof size === 'number' ? size : MASCOT_SIZES[size];
  const fr = frame ?? frameFor(px);
  const worn = useHoriOutfit();
  const wear = outfit ?? worn;
  const [own, setOwn] = useState<{ e: MascotEmotion; n: number } | null>(null);
  const base = toEmotion(emotion as AnyEmotion);
  // Ishora (salom, quvonch, ko'z qisish…) bir marta o'ynaydi, so'ng Hori tinch holatga o'tadi.
  const [live, setLive] = useState(false);
  const gesture = `${base}:${turn}`, [done, setDone] = useState('');
  const now = own?.e ?? (done === gesture ? MascotEmotion.Blinking : base);
  useEffect(() => {
    setDone('');
    const ms = GESTURE_MS[base];
    if (loop || clip || !live || !ms) return;
    const t = window.setTimeout(() => setDone(gesture), ms);
    return () => clearTimeout(t);
  }, [gesture, live, loop, clip]); // eslint-disable-line react-hooks/exhaustive-deps
  // Libos hamma holatda bir xil: kofta rangi va bosh kiyim har klipda birga yuradi (dress.ts).
  const kit: DressName | null = wear === 'default' ? null : wear;
  const name = clip ?? EMOTION_META[now].clip;
  const dress = useDress(kit, hero || isMoodClip(name));
  const tint = wear === 'default' ? null : OUTFITS[wear].tint;

  const box = useRef<HTMLSpanElement>(null), cv = useRef<HTMLCanvasElement>(null), view = useRef<View | null>(null), shade = useRef<HTMLElement>(null);
  const [off, setOff] = useState(false);
  const runs = animated && !off && px >= 46 && dress !== undefined;
  const want = useRef(name); want.current = name;

  useEffect(() => {
    if (!runs || still() || !canPlay(hero)) return;
    const w = cv.current && mount(cv.current);
    if (!w) return;
    view.current = w;
    w.lips = hero;
    w.quiet = calm.current;
    w.tint = look.current.tint; w.dress = look.current.dress ?? null;
    let dead = false;
    w.onFrame = (lift) => { if (shade.current) shade.current.style.transform = `scale(${(1 - Math.min(0.45, lift * 2.6)).toFixed(3)})`; };
    let first = true;
    w.onSwap = () => { if (dead) return; setLive(true); if (!first) squash(box.current); first = false; };
    const stop = onBlocked(() => { setLive(false); setOff(true); });
    const io = new IntersectionObserver(([e]) => { show(w, e.isIntersecting); if (e.isIntersecting) void setClip(w, want.current); }, { rootMargin: '40px' });
    io.observe(box.current!);
    return () => { dead = true; stop(); io.disconnect(); unmount(w); view.current = null; setLive(false); };
  }, [runs]);
  // iPhone quvvat tejash rejimida video birinchi tegishdan keyin ishlashi mumkin — bir marta qayta urinamiz.
  useEffect(() => {
    if (!off) return;
    const again = () => setOff(false);
    window.addEventListener('pointerdown', again, { once: true, passive: true });
    return () => window.removeEventListener('pointerdown', again);
  }, [off]);

  useEffect(() => { const w = view.current; if (w?.visible) void setClip(w, name); }, [name]);
  useEffect(() => { const w = view.current; if (turn && w?.visible && w.clip) void setClip(w, want.current, true); }, [turn]);
  const calm = useRef(quiet); calm.current = quiet;
  useEffect(() => { const w = view.current; if (w) setQuiet(w, quiet); }, [quiet, live]);
  const look = useRef({ tint, dress }); look.current = { tint, dress };
  useEffect(() => { const w = view.current; if (w) { w.tint = tint; w.dress = dress ?? null; redraw(w); } }, [tint, dress]);
  useEffect(() => { const w = view.current; if (w) setSpeed(w, speed); }, [speed, live, name]);

  // Video ishlamagan joyda (kuchsiz telefon): afisha ustida faqat og'iz chiziladi — Hori baribir gapiradi.
  const [lips, setLips] = useState(false);
  useEffect(() => {
    if (!hero || live || !runs || !hasMouth(name) || still()) { setLips(false); return; }
    let on = true, raf = 0, last = -2;
    void loadMouth(name).then((d) => {
      const ctx = d && cv.current?.getContext('2d');
      if (!on || !d || !ctx) return;
      setLips(true);
      const step = () => {
        raf = requestAnimationFrame(step);
        const i = mouthNow();
        if (i === last) return;
        last = i;
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        if (i !== MOUTH_NONE) drawMouth(ctx, d, i, d.p);
      };
      raf = requestAnimationFrame(step);
    });
    return () => { on = false; cancelAnimationFrame(raf); };
  }, [hero, live, runs, name]);

  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const play = (e: MascotEmotion, ms = EMOTION_META[e].ms) => { clearTimeout(timer.current); setOwn((o) => ({ e, n: (o?.n ?? 0) + 1 })); timer.current = window.setTimeout(() => setOwn(null), ms); };
  useEffect(() => { if (react) play(toEmotion(react.emotion), react.ms); else { clearTimeout(timer.current); setOwn(null); } }, [react?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const taps = useRef({ n: 0, at: 0 });
  const tap = () => {
    onTap?.();
    if (!interactive) return;
    const t = taps.current, at = Date.now();
    t.n = at - t.at < 2600 ? Math.min(t.n + 1, TAPS.length - 1) : 0; t.at = at;
    play(TAPS[t.n]);
    if ('vibrate' in navigator) { try { navigator.vibrate(8); } catch { /* yo'q */ } }
  };

  const at = place(fr), pct = (n: number) => `${(n * 100).toFixed(2)}%`;
  const spot: CSSProperties = { left: pct(at.left), top: pct(at.top), width: pct(at.width), height: pct(at.height) };
  const m = clipMeta(name), dpr = typeof window === 'undefined' ? 1 : Math.min(window.devicePixelRatio || 1, 3);
  const cw = Math.min(480, Math.round(px * at.width * dpr));
  const sw = Math.max(0.3, m.w) * at.width * 1.25;
  return (
    <span ref={box} className={`mk ${live ? 'is-live' : lips ? 'is-lips' : ''} ${px >= 100 ? 'mk-enter' : ''} ${className}`} style={{ width: px, height: px, ...style }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label || interactive || onTap || talks ? undefined : true} data-emotion={now}>
      {showShadow && fr === 'full' && <i ref={shade} className="mk-shadow" style={{ left: pct(at.left + m.cx * at.width - sw / 2), top: pct(at.top + m.foot * at.height - sw * 0.10), width: pct(sw), height: pct(sw * 0.17) }} />}
      <span className="mk-body">
        <img className="mk-still" src={(kit && dressPoster(kit, name)) ?? posterUrl(name)} alt="" style={spot} draggable={false} decoding="async" fetchPriority={px >= 100 ? 'high' : 'low'} />
        {runs && <canvas ref={cv} className="mk-cv" style={spot} width={cw} height={Math.round(cw * 1.125)} />}
      </span>
      {(interactive || onTap) && <button type="button" className="mk-tap" aria-label="Hori" onClick={tap} />}
      {talks && <MascotBubble side={talks} text={say ?? null} id={sayId} onClose={() => mascot.speak(null)} />}
    </span>
  );
}
/** Emotsiya almashishi: yengil siqilib yangi holatga o'tadi — crossfade emas (MOTION.md). */
function squash(el: HTMLElement | null) {
  const b = el?.querySelector<HTMLElement>('.mk-body');
  if (!b?.animate || still()) return;
  b.animate([{ transform: 'scale(1.05,.93)' }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.16,1,.3,1)' });
}
