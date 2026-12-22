// Maxsus mukofot sahnalari: mukammal dars, yangi Hori darajasi, kunlik seriya olovi, yutuq oynasi.
// Bitta tungi sahna, to'rt xil markaz. Harakat: 350–600 ms, eksponensial tugash (MOTION.md). Uslub: design/reward.css.
import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Pal } from './pal/Pal';
import { Confetti } from './Confetti';
import { CountUp } from './CountUp';
import { CoinIcon } from './TopBarIcons';
import { Ic } from './Icons';
import { cbSound } from './Celebrate';
import { haptic } from '../engine/haptic';

export type RewardSceneProps =
  | { kind: 'perfect'; xp: number; gems: number; accuracy: number }
  | { kind: 'level'; level: number }
  | { kind: 'streak'; days: number; week?: ReactNode }
  | { kind: 'award'; icon: string; title: string; desc: string };

/** Olov: tashqi va ichki til alohida, sekin tebranadi. */
function Flame() {
  return (
    <svg className="rw-flame" viewBox="0 0 120 150" aria-hidden="true">
      <path className="out" d="M62 4C70 34 104 48 108 92C110 124 88 146 60 146S10 124 12 94C14 74 26 66 30 48C40 56 44 64 44 74C58 58 64 34 62 4Z" fill="#FFD23F" />
      <path className="in" d="M62 66C66 84 84 92 84 114C84 130 74 140 60 140S36 130 36 114C36 104 42 98 46 90C50 94 52 98 52 104C58 94 62 82 62 66Z" fill="#E0479E" />
    </svg>
  );
}

export function RewardScene({ scene, onClose }: { scene: RewardSceneProps; onClose: () => void }) {
  useEffect(() => {
    haptic('success');
    cbSound(scene.kind === 'level' ? 'fanfare' : 'chime', 0.6);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const k = (e: KeyboardEvent) => e.key === 'Enter' && onClose();
    window.addEventListener('keydown', k);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', k);
    };
  }, [scene, onClose]);

  const title =
    scene.kind === 'perfect' ? 'Mukammal dars!' : scene.kind === 'level' ? `${scene.level}-daraja!` : scene.kind === 'streak' ? 'Kunlik seriya' : scene.title;
  const sub =
    scene.kind === 'perfect' ? "Barcha javoblar birinchi urinishda to'g'ri."
      : scene.kind === 'level' ? "Hori siz bilan birga o'sdi. Keyingi bosqich ochildi."
        : scene.kind === 'streak' ? (scene.days === 1 ? 'Olov yondi. Ertaga ham qaytib keling.' : "Olov o'chmasin — ertaga ham davom etamiz.")
          : scene.desc;

  return createPortal(
    <div className={`rw rw-${scene.kind}`} role="dialog" aria-modal="true" aria-label={title}>
      {(scene.kind === 'perfect' || scene.kind === 'level') && <Confetti count={80} />}
      <div className="rw-in">
        <div className="rw-hero">
          {scene.kind === 'perfect' && (
            <>
              <svg className="rw-ring" viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="100" className="bg" /><circle cx="110" cy="110" r="100" className="fg" pathLength={100} /></svg>
              <Pal kind="cat" size={156} mood="cheer" />
            </>
          )}
          {scene.kind === 'level' && (
            <>
              <span className="rw-jamo" lang="ko" aria-hidden="true">{['ㅇ', 'ㅁ', 'ㅅ'].map((c, i) => <i key={c} style={{ '--i': i } as CSSProperties}>{c}</i>)}</span>
              <Pal kind="cat" size={176} mood="levelup" />
            </>
          )}
          {scene.kind === 'streak' && (
            <>
              <Flame />
              <b className="rw-days">{scene.days}</b>
            </>
          )}
          {scene.kind === 'award' && (
            <>
              <span className="rw-medal"><i>{scene.icon}</i></span>
              <span className="rw-side"><Pal kind="cat" size={84} mood="proud" /></span>
            </>
          )}
        </div>
        {scene.kind === 'award' && <small className="rw-kicker">Yangi yutuq</small>}
        {scene.kind === 'level' && <small className="rw-kicker">Yangi daraja</small>}
        <h2>{title}</h2>
        <p>{sub}</p>
        {scene.kind === 'perfect' && (
          <div className="rw-stats">
            <span className="gold"><Ic name="star" size={18} /> <b>+<CountUp value={scene.xp} from={0} /></b><small>XP</small></span>
            <span className="gold"><CoinIcon /> <b>+<CountUp value={scene.gems} from={0} /></b><small>Hori tanga</small></span>
            <span><Ic name="target" size={18} /> <b>{scene.accuracy}%</b><small>Aniqlik</small></span>
          </div>
        )}
        {scene.kind === 'streak' && scene.week}
        <button type="button" className="gt-btn main lg" onClick={onClose}>Davom etish</button>
      </div>
    </div>,
    document.body,
  );
}
