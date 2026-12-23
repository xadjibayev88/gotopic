// Hori Animation Studio (ichki sahifa, #/hori): har emotsiya, libos, o'lcham va haqiqiy ilova voqealari shu yerda sinaladi.
import { useEffect, useState } from 'react';
import { Head } from '../components/gt';
import { OUTFIT_NAMES, type OutfitName } from '../hori/outfits';
import { wearUrl } from '../hori/HoriMascot';
import { EMOTION_META, EVENT_RULES, GotopicMascot, mascot, MASCOT_EMOTIONS, MascotEmotion, useMascot, type MascotEvent } from '../mascot';
import { posterUrl, stats } from '../mascot/player';

const BACKS = { page: ['Sahifa', 'transparent'], light: ['Kunduzgi', '#F3F1FB'], night: ['Tungi', '#0B0D24'], brand: ['Brend', 'linear-gradient(135deg, #7B5CF0, #E0479E)'] } as const;
const SIZES = [48, 92, 150, 240, 320];
const SPEEDS = [0.25, 0.5, 1, 1.5];

export function HoriStudio() {
  const live = useMascot();
  const [outfit, setOutfit] = useState<OutfitName>('default');
  const [size, setSize] = useState(240);
  const [speed, setSpeed] = useState(1);
  const [back, setBack] = useState<keyof typeof BACKS>('page');
  const [still, setStill] = useState(false);
  const [info, setInfo] = useState({ fps: 0, ms: 0, views: 0 });
  useEffect(() => {
    let last = stats.frames;
    const id = window.setInterval(() => { setInfo({ fps: stats.frames - last, ms: stats.ms, views: stats.views }); last = stats.frames; }, 1000);
    return () => { clearInterval(id); mascot.reset(); };
  }, []);
  const chips = <T extends string | number>(list: readonly T[], on: T, set: (v: T) => void, show: (v: T) => string = String) => (
    <div className="hs-chips">{list.map((v) => <button key={v} type="button" className={v === on ? 'on' : ''} aria-pressed={v === on} onClick={() => set(v)}>{show(v)}</button>)}</div>
  );
  return (
    <div className="page gt-page hs" data-no-i18n>
      <Head title="Hori Animation Studio" sub={`${MASCOT_EMOTIONS.length} emotsiya · ${OUTFIT_NAMES.length} libos`} />
      <section className="gt-card hs-stage" style={{ background: BACKS[back][1] }}>
        <GotopicMascot emotion="auto" outfit={outfit} size={size} speed={speed} animated={!still} loop talks="top" interactive />
        <code>{`${live.emotion}${live.reacting ? ' · reaksiya' : ''}`}</code>
      </section>
      <section className="gt-card hs-set">
        <label>O'lcham</label>{chips(SIZES, size, setSize, (v) => `${v}px`)}
        <label>Tezlik</label>{chips(SPEEDS, speed, setSpeed, (v) => `${v}×`)}
        <label>Fon</label>{chips(Object.keys(BACKS) as (keyof typeof BACKS)[], back, setBack, (v) => BACKS[v][0])}
        <label>Rejim</label>
        <div className="hs-chips"><button type="button" className={still ? 'on' : ''} aria-pressed={still} onClick={() => setStill(!still)}>Zaxira rasm</button></div>
        <p className="hs-info">{`${info.fps} kadr/s · ${info.ms.toFixed(2)} ms/kadr · ${info.views} ta Hori`}</p>
      </section>
      <h2 className="gt-h2">Ilova voqealari</h2>
      <div className="hs-play">
        {(Object.keys(EVENT_RULES) as MascotEvent[]).map((e) => <button key={e} type="button" className="gt-btn soft sm" onClick={() => mascot.emit(e)}>{`${e} → ${EVENT_RULES[e].emotion}`}</button>)}
      </div>
      <h2 className="gt-h2">Emotsiyalar</h2>
      <div className="hs-grid">
        {MASCOT_EMOTIONS.map((e: MascotEmotion) => (
          <button key={e} type="button" className={e === live.emotion ? 'on' : ''} onClick={() => mascot.reset(e)}><img src={posterUrl(EMOTION_META[e].clip)} alt="" loading="lazy" decoding="async" /><small>{EMOTION_META[e].title}</small></button>
        ))}
      </div>
      <h2 className="gt-h2">Liboslar</h2>
      <div className="hs-grid">
        {OUTFIT_NAMES.map((o) => <button key={o} type="button" className={o === outfit ? 'on' : ''} onClick={() => setOutfit(o)}><img src={wearUrl(o)} alt="" loading="lazy" decoding="async" /><small>{o}</small></button>)}
      </div>
    </div>
  );
}
