// Yuqori panel ichida yuradigan kichkina Hori (yon tomondan). Yuradi, o'tiradi, ko'z qisadi, dumini
// silkitadi, uzoq tegilmasa uxlab qoladi; bosilsa sakraydi, tanga/seriya oshsa quvonib sakraydi.
// Qotmasligi uchun: harakat faqat transform (CSS transition/animation), JS esa faqat bir necha soniyada
// bir marta holatni almashtiradi. Sahifa yashirin bo'lsa yoki «kam harakat» yoqilgan bo'lsa — to'xtaydi.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { motionAllowed } from '../engine/motion';
import { GotopicMascot } from '../mascot/GotopicMascot';
import { MascotEmotion, useMascot } from '../mascot';

type Mode = 'walk' | 'sit' | 'sleep' | 'jump';

const CAT_W = 40; // px, ekrandagi kenglik
const HORI = 46;
const EMO = { walk: MascotEmotion.Blinking, sit: MascotEmotion.Blinking, sleep: MascotEmotion.Sleeping, jump: MascotEmotion.Excited };
const SPEED = 26; // px/soniya

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export function ViviWalker({ cheerKey }: { cheerKey: number }) {
  const track = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>('sit');
  const [x, setX] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [dur, setDur] = useState(0);
  const [heart, setHeart] = useState(0);
  const timer = useRef(0);
  const width = useRef(0);
  const xRef = useRef(0);
  const modeRef = useRef<Mode>('sit');
  const firstCheer = useRef(true);

  // Foydalanuvchi uzoq tegmasa Hori uxlaydi — bu yerdagisi ham (umumiy holatdan).
  const asleep = useMascot().emotion === MascotEmotion.Sleeping;
  const nap = useRef(false);
  nap.current = asleep;
  const set = (m: Mode) => {
    modeRef.current = m;
    setMode(m);
  };

  // Keyingi harakat: yo'lakda tasodifiy joyga yurib boradi, so'ng o'tirib dam oladi.
  const next = () => {
    clearTimeout(timer.current);
    if (!motionAllowed() || document.hidden) return;
    if (nap.current && modeRef.current !== 'walk') {
      set('sleep');
      timer.current = window.setTimeout(next, 2500);
      return;
    }
    const free = Math.max(0, width.current - CAT_W);
    if (free < 12) {
      set('sit');
      return;
    }
    if (modeRef.current === 'walk') {
      set('sit');
      timer.current = window.setTimeout(next, rand(20000, 40000));
      return;
    }
    let to = rand(0, free);
    if (Math.abs(to - xRef.current) < 24) to = xRef.current > free / 2 ? rand(0, free / 3) : rand((free * 2) / 3, free);
    const d = Math.abs(to - xRef.current) / SPEED;
    setDir(to >= xRef.current ? 1 : -1);
    setDur(d);
    xRef.current = to;
    setX(to);
    set('walk');
    timer.current = window.setTimeout(next, d * 1000 + 60);
  };

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => {
      width.current = el.clientWidth;
      const free = Math.max(0, width.current - CAT_W);
      if (xRef.current > free) {
        xRef.current = free;
        setDur(0);
        setX(free);
      }
    };
    measure();
    xRef.current = Math.max(0, (width.current - CAT_W) * 0.35);
    setX(xRef.current);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    timer.current = window.setTimeout(next, 1400);
    const vis = () => {
      if (document.hidden) {
        clearTimeout(timer.current);
        // Yashirin bo'lsa joyida o'tiradi (transition to'xtaydi).
        setDur(0);
        set('sit');
      } else timer.current = window.setTimeout(next, 800);
    };
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearTimeout(timer.current);
      ro.disconnect();
      document.removeEventListener('visibilitychange', vis);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const jump = () => {
    if (!motionAllowed()) return;
    clearTimeout(timer.current);
    // Yurib ketayotgan bo'lsa — turgan joyida to'xtaydi.
    const node = track.current?.querySelector<HTMLElement>('.vw-pos');
    if (node && modeRef.current === 'walk') {
      const m = new DOMMatrixReadOnly(getComputedStyle(node).transform);
      xRef.current = m.m41;
      setDur(0);
      setX(m.m41);
    }
    set('jump');
    setHeart((h) => h + 1);
    timer.current = window.setTimeout(() => {
      set('sit');
      timer.current = window.setTimeout(next, rand(1200, 2600));
    }, 750);
  };

  // Tanga yoki seriya oshsa — quvonib sakraydi.
  useEffect(() => {
    if (firstCheer.current) {
      firstCheer.current = false;
      return;
    }
    jump();
  }, [cheerKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="vw-track" ref={track}>
      <button
        type="button"
        className={`vw-pos vw-${mode}`}
        style={{ transform: `translate3d(${x}px,0,0)`, transitionDuration: `${dur}s` } as CSSProperties}
        onClick={jump}
        aria-label="Hori — bosing, sakraydi"
        title="Hori"
      >
        {heart > 0 && (
          <span key={heart} className="vw-heart" aria-hidden="true">
            ♥
          </span>
        )}
        <span className="vw-flip" style={{ transform: `scaleX(${dir})` }}>
          <span className="vw-wad">
            <GotopicMascot emotion={EMO[mode]} clip={mode === 'walk' ? 'walk' : undefined} size={HORI} frame="full" showShadow={false} />
          </span>
        </span>
      </button>
    </div>
  );
}
