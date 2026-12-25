// Yuqori panel belgilari. Tanga, olov, baliqcha va chaqmoq — 3D render (tools/hud3d → public/hud), ranglar MOTION.md dan.
// Tinch holatda qimirlamaydi: harakat faqat `play` qiymati o'zgarganda (hisob oshdi yoki kamaydi) bir marta o'ynaydi.

import { useEffect, useState } from 'react';
import { thrifty, whenCalm } from '../engine/calm';

/** Dumaloq Koreya bayrog'i (Taegeukgi) nishoni: oq maydon, qizil-ko'k taegeuk va to'rt trigramma. */
export function FlagIcon() {
  return (
    <svg className="tbi tbi-flag" viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
      <defs>
        <clipPath id="tbi-flag-clip">
          <circle cx="14" cy="14" r="11.5" />
        </clipPath>
        <linearGradient id="tbi-flag-gloss" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g clipPath="url(#tbi-flag-clip)">
        <rect x="0" y="0" width="28" height="28" fill="#FFFFFF" />
        {/* Taegeuk: qizil tepada, ko'k pastda; S-chiziq bayroq diagonali bo'ylab (33.7°). */}
        <g transform="rotate(33.7 14 14)">
          <circle cx="14" cy="14" r="5" fill="#0047A0" />
          <path d="M9 14A5 5 0 0 1 19 14A2.5 2.5 0 0 0 14 14A2.5 2.5 0 0 1 9 14Z" fill="#CD2E3A" />
        </g>
        {/* Trigrammalar: ☰ chap-tepa, ☵ o'ng-tepa, ☲ chap-past, ☷ o'ng-past. */}
        <g fill="#1A1A1A">
          <g transform="rotate(-56.3 14 14)"><rect x="11.8" y="3.75" width="4.4" height="0.9" /><rect x="11.8" y="5.25" width="4.4" height="0.9" /><rect x="11.8" y="6.75" width="4.4" height="0.9" /></g>
          <g transform="rotate(56.3 14 14)"><rect x="11.8" y="3.75" width="1.85" height="0.9" /><rect x="14.35" y="3.75" width="1.85" height="0.9" /><rect x="11.8" y="5.25" width="4.4" height="0.9" /><rect x="11.8" y="6.75" width="1.85" height="0.9" /><rect x="14.35" y="6.75" width="1.85" height="0.9" /></g>
          <g transform="rotate(-123.7 14 14)"><rect x="11.8" y="3.75" width="4.4" height="0.9" /><rect x="11.8" y="5.25" width="1.85" height="0.9" /><rect x="14.35" y="5.25" width="1.85" height="0.9" /><rect x="11.8" y="6.75" width="4.4" height="0.9" /></g>
          <g transform="rotate(123.7 14 14)"><rect x="11.8" y="3.75" width="1.85" height="0.9" /><rect x="14.35" y="3.75" width="1.85" height="0.9" /><rect x="11.8" y="5.25" width="1.85" height="0.9" /><rect x="14.35" y="5.25" width="1.85" height="0.9" /><rect x="11.8" y="6.75" width="1.85" height="0.9" /><rect x="14.35" y="6.75" width="1.85" height="0.9" /></g>
        </g>
        <ellipse cx="14" cy="7" rx="11" ry="6" fill="url(#tbi-flag-gloss)" />
      </g>
      <circle cx="14" cy="14" r="12.25" fill="none" stroke="rgba(30,30,60,.25)" strokeWidth="1.5" />
    </svg>
  );
}

/** Kofe finjoni; kofe bo'lsa — bug' ko'tariladi, tugasa — finjon bo'sh va xira. */
export function CupIcon({ full }: { full: boolean }) {
  return (
    <svg className={`tbi tbi-cup ${full ? 'full' : 'empty'}`} viewBox="0 0 28 28" width="26" height="26" aria-hidden="true">
      <g className="tbi-steam" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <path className="s1" d="M10.5 9 C9 7 12 6 10.5 3.5" />
        <path className="s2" d="M15.5 9 C14 7 17 6 15.5 3.5" />
      </g>
      <path d="M20 13.2 h1.6 a3.1 3.1 0 0 1 0 6.2 H19.4" fill="none" stroke="#F5EDE4" strokeWidth="2" strokeLinecap="round" />
      <path d="M5.5 11 H21 V17.5 A6.2 6.2 0 0 1 14.8 23.7 H11.7 A6.2 6.2 0 0 1 5.5 17.5 Z" fill="#FFF8F0" stroke="#E8D8C8" strokeWidth="1" />
      <path className="tbi-coffee" d="M7 12.4 H19.5 V13.8 Q13.25 15.6 7 13.8 Z" fill="#7C4A2A" />
      <ellipse cx="13.25" cy="24.6" rx="9.5" ry="1.6" fill="#E8D8C8" opacity=".9" />
    </svg>
  );
}

type Hud = 'coin' | 'flame' | 'fish' | 'bolt';

/** Lentalar (har biri 28 kadr, 50–90 KB) birinchi ekran tinchigach yuklanadi; shungacha bitta kadr turadi. */
const strips = new Map<Hud, Promise<boolean>>();
const strip = (name: Hud) => {
  let p = strips.get(name);
  if (!p) {
    p = new Promise<boolean>((ok) => { const im = new Image(); im.onload = () => ok(true); im.onerror = () => { strips.delete(name); ok(false); }; im.src = `./hud/${name}.webp`; });
    strips.set(name, p);
  }
  return p;
};

/** `play` berilsa — ko'p kadrli lenta: ochilganda va qiymat o'zgarganda bir marta o'ynaydi. Berilmasa — bitta kadr. */
function Icon3D({ name, off = false, play }: { name: Hud; off?: boolean; play?: number }) {
  const [ready, setReady] = useState(false);
  const wants = play !== undefined && !off;
  useEffect(() => {
    if (!wants || ready || thrifty()) return;
    let on = true;
    const cancel = whenCalm(() => void strip(name).then((ok) => { if (on && ok) setReady(true); }));
    return () => { on = false; cancel(); };
  }, [wants, ready, name]);
  const live = wants && ready;
  const src = `./hud/${name}${off ? '-off' : ''}${live ? '' : '-1'}.webp`;
  return (
    <span className={`tbi ic3 tbi-${name} ${live ? 'live' : ''} ${off ? 'off' : ''}`} aria-hidden="true">
      <i key={play} style={{ backgroundImage: `url("${src}")` }} />
    </span>
  );
}

/** Oltin tanga: ikki tomonida oq yo'lbars boshi. */
export const CoinIcon = ({ play }: { play?: number }) => <Icon3D name="coin" play={play} />;
/** Baliqcha (Hori'ning «joni»); tugasa — rangsiz. */
export const FishIcon = ({ full = true, play }: { full?: boolean; play?: number }) => <Icon3D name="fish" off={!full} play={play} />;
/** Seriya olovi: bugun mashq qilinmagan bo'lsa — hali yonmagan. */
export const FlameIcon = ({ on, play }: { on: boolean; play?: number }) => <Icon3D name="flame" off={!on} play={play} />;
/** Ikki barobar XP chaqmog'i. */
export const BoltIcon = ({ play }: { play?: number }) => <Icon3D name="bolt" play={play} />;
