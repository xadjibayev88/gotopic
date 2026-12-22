// Maxsus mukofot sahnalari: mukammal dars, yangi Hori darajasi, kunlik seriya olovi, yutuq oynasi.
// Bitta tungi sahna, to'rt xil markaz. Harakat: 350–600 ms, eksponensial tugash (MOTION.md). Uslub: design/reward.css.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Pal } from './pal/Pal';
import { Confetti } from './Confetti';
import { CountUp } from './CountUp';
import { CoinIcon } from './TopBarIcons';
import { Ic } from './Icons';
import { cbSound } from './Celebrate';
import { HoriMascot, stillUrl } from '../hori/HoriMascot';
import { mascot } from '../mascot/controller';
import type { OutfitName } from '../hori/outfits';
import type { OutfitRule } from '../hori/unlock';
import { shareStreak } from '../engine/streak-card';
import { translateText } from '../i18n';
import { haptic } from '../engine/haptic';

export type RewardSceneProps =
  | { kind: 'perfect'; xp: number; gems: number; accuracy: number }
  | { kind: 'level'; level: number }
  | { kind: 'streak'; days: number; week?: ReactNode }
  | { kind: 'award'; icon: string; title: string; desc: string }
  | { kind: 'outfit'; outfits: OutfitRule[] };

/** Seriya bosqichlari: shu kunlarda alohida sahna va ulashish rasmi chiqadi. */
export const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365, 500, 1000];

/** Olov: tashqi va ichki til alohida, sekin tebranadi. */
function Flame() {
  return (
    <svg className="rw-flame" viewBox="0 0 120 150" aria-hidden="true">
      <path className="out" d="M62 4C70 34 104 48 108 92C110 124 88 146 60 146S10 124 12 94C14 74 26 66 30 48C40 56 44 64 44 74C58 58 64 34 62 4Z" fill="#FFD23F" />
      <path className="in" d="M62 66C66 84 84 92 84 114C84 130 74 140 60 140S36 130 36 114C36 104 42 98 46 90C50 94 52 98 52 104C58 94 62 82 62 66Z" fill="#E0479E" />
    </svg>
  );
}

export function RewardScene({ scene, onClose, onWear }: { scene: RewardSceneProps; onClose: () => void; onWear?: (id: OutfitName) => void }) {
  useEffect(() => {
    haptic('success');
    mascot.emit(scene.kind === 'level' ? 'levelUp' : scene.kind === 'perfect' ? 'lessonComplete' : 'achievement', { quiet: true });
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

  const big = scene.kind === 'streak' && STREAK_MILESTONES.includes(scene.days);
  const [sharing, setSharing] = useState(false);
  const share = async () => {
    if (scene.kind !== 'streak') return;
    setSharing(true);
    await shareStreak(scene.days, translateText('kun ketma-ket koreys tili') ?? 'kun ketma-ket koreys tili', stillUrl('streakFire')).catch(() => undefined);
    setSharing(false);
  };
  const title =
    scene.kind === 'perfect' ? 'Mukammal dars!' : scene.kind === 'level' ? `${scene.level}-daraja!` : scene.kind === 'streak' ? (big ? `${scene.days} kun ketma-ket!` : 'Kunlik seriya') : scene.kind === 'outfit' ? scene.outfits[0].title : scene.title;
  const sub =
    scene.kind === 'perfect' ? "Barcha javoblar birinchi urinishda to'g'ri."
      : scene.kind === 'level' ? "Hori siz bilan birga o'sdi. Keyingi bosqich ochildi."
        : scene.kind === 'outfit' ? "Yangi libos ochildi. Profilda istalgan payt almashtirasiz."
        : big ? "Bu bosqichga har kungi mehnat bilan yetdingiz. Do'stlaringizga ham ko'rsating!"
        : scene.kind === 'streak' ? (scene.days === 1 ? 'Olov yondi. Ertaga ham qaytib keling.' : "Olov o'chmasin — ertaga ham davom etamiz.")
          : scene.desc;

  return createPortal(
    <div className={`rw rw-${scene.kind}`} role="dialog" aria-modal="true" aria-label={title}>
      {(scene.kind === 'perfect' || scene.kind === 'level' || scene.kind === 'outfit' || big) && <Confetti count={80} />}
      <div className="rw-in">
        <div className="rw-hero">
          {scene.kind === 'perfect' && (
            <>
              <svg className="rw-ring" viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="100" className="bg" /><circle cx="110" cy="110" r="100" className="fg" pathLength={100} /></svg>
              <Pal kind="cat" size={190} mood="victory" />
            </>
          )}
          {scene.kind === 'level' && (
            <>
              <span className="rw-jamo" lang="ko" aria-hidden="true">{['ㅇ', 'ㅁ', 'ㅅ'].map((c, i) => <i key={c} style={{ '--i': i } as CSSProperties}>{c}</i>)}</span>
              <Pal kind="cat" size={210} mood="levelUp" />
            </>
          )}
          {scene.kind === 'streak' && (
            <>
              <span className="rw-flameback"><Flame /></span>
              <Pal kind="cat" size={big ? 220 : 190} mood="excited" />
              <b className="rw-days"><CountUp value={scene.days} from={Math.max(0, scene.days - 1)} /></b>
            </>
          )}
          {scene.kind === 'outfit' && <HoriMascot outfit={scene.outfits[0].id} size={230} />}
          {scene.kind === 'award' && (
            <>
              <span className="rw-medal"><i>{scene.icon}</i></span>
              <span className="rw-side"><Pal kind="cat" size={130} mood="excited" /></span>
            </>
          )}
        </div>
        {scene.kind === 'award' && <small className="rw-kicker">Yangi yutuq</small>}
        {scene.kind === 'outfit' && <small className="rw-kicker">Yangi libos</small>}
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
        {big && <button type="button" className="gt-btn soft lg" disabled={sharing} onClick={() => void share()}><Ic name="share" size={20} /> Rasmni ulashish</button>}
        {scene.kind === 'outfit' && <button type="button" className="gt-btn soft lg" onClick={() => { onWear?.(scene.outfits[0].id); onClose(); }}>Hozir kiydirish</button>}
        <button type="button" className="gt-btn main lg" onClick={onClose}>Davom etish</button>
      </div>
    </div>,
    document.body,
  );
}
