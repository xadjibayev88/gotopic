// Hori Animation Studio (ichki sahifa, #/hori): har hissiyot, libos, tezlik, fon, tegish, o'tish va o'lcham bitta joyda sinaladi.
import { useEffect, useRef, useState } from 'react';
import { HoriMascot, stillUrl, wearUrl } from '../hori/HoriMascot';
import { EMOTIONS, EMOTION_NAMES, type EmotionName } from '../hori/emotions';
import { OUTFIT_NAMES, type OutfitName } from '../hori/outfits';
import { pick, ON_CORRECT, ON_COMBO, ON_WRONG, TOUCH, EASTER } from '../hori/names';
import { stats, setTier } from '../hori/stage';
import { Head } from '../components/gt';

const GROUPS = [['positive', 'Ijobiy'], ['learning', "O'qish"], ['support', "Qo'llab-quvvatlash"], ['special', 'Maxsus']] as const;
const BACKS = { page: 'transparent', light: '#F3F1FB', night: '#0B0D24', brand: 'linear-gradient(135deg, #7B5CF0, #E0479E)' } as const;
const SIZES = [48, 92, 150, 240, 320];
const SPEEDS = [0.25, 0.5, 1, 1.5];
/** Mukofot sahnalari ilovadagi tartibda. */
const REWARDS: EmotionName[] = ['jumping', 'celebrating', 'xpSign', 'streakFire', 'levelUp', 'trophy', 'legendary'];
const STEP_MS = 2600;

export function HoriStudio() {
  const [emotion, setEmotion] = useState<EmotionName>('greeting');
  const [outfit, setOutfit] = useState<OutfitName>('default');
  const [size, setSize] = useState(240);
  const [speed, setSpeed] = useState(1);
  const [back, setBack] = useState<keyof typeof BACKS>('page');
  const [still, setStill] = useState(false);
  const [talk, setTalk] = useState(false);
  const [level, setLevel] = useState(0);
  const [shot, setShot] = useState<{ emotion: EmotionName; ms: number; key: number }>();
  const [queue, setQueue] = useState<EmotionName[]>([]);
  const [info, setInfo] = useState({ ms: 0, fps: 0, tier: 0, tris: 0, views: 0 });
  const n = useRef(0);
  const play = (e: EmotionName, ms = STEP_MS) => setShot({ emotion: e, ms, key: ++n.current });

  useEffect(() => {
    const id = window.setInterval(() => setInfo({ ...stats }), 500);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!talk) return setLevel(0);
    const id = window.setInterval(() => setLevel(Math.random() < 0.2 ? 0 : 0.25 + Math.random() * 0.75), 110);
    return () => clearInterval(id);
  }, [talk]);
  useEffect(() => {
    if (!queue.length) return;
    setEmotion(queue[0]);
    const id = window.setTimeout(() => setQueue((q) => q.slice(1)), STEP_MS / speed);
    return () => clearTimeout(id);
  }, [queue, speed]);

  const chips = <T extends string | number>(list: readonly T[], on: T, set: (v: T) => void, show: (v: T) => string = String) => (
    <div className="hs-chips">{list.map((v) => <button key={v} type="button" className={v === on ? 'on' : ''} aria-pressed={v === on} onClick={() => set(v)}>{show(v)}</button>)}</div>
  );
  return (
    <div className="page gt-page hs" data-no-i18n>
      <Head title="Hori Animation Studio" sub={`${EMOTION_NAMES.length} hissiyot · ${OUTFIT_NAMES.length} libos`} />
      <section className="gt-card hs-stage" style={{ background: BACKS[back] }}>
        <HoriMascot key={still ? 's' : 'l'} emotion={emotion} outfit={outfit} size={size} speed={speed} level={level} animation={still ? 'still' : 'auto'} interactive react={shot} />
        <code>{emotion}</code>
      </section>
      <div className="hs-play">
        <button type="button" className="gt-btn main sm" onClick={() => play(emotion)}>Qayta o'ynatish</button>
        <button type="button" className="gt-btn soft sm" onClick={() => setQueue(queue.length ? [] : [...EMOTION_NAMES])}>{queue.length ? `To'xtatish (${queue.length})` : 'Hammasini ketma-ket'}</button>
        <button type="button" className="gt-btn soft sm" onClick={() => setQueue(REWARDS)}>Mukofotlar</button>
        <button type="button" className="gt-btn soft sm" onClick={() => play(pick(ON_CORRECT))}>To'g'ri javob</button>
        <button type="button" className="gt-btn soft sm" onClick={() => play(pick(ON_WRONG))}>Xato javob</button>
        <button type="button" className="gt-btn soft sm" onClick={() => play(pick(ON_COMBO))}>Kombo</button>
        <button type="button" className="gt-btn soft sm" onClick={() => play(pick(TOUCH), 2200)}>Tegish</button>
        <button type="button" className="gt-btn soft sm" onClick={() => play(pick(EASTER), 3800)}>Kutilmagan hazil</button>
      </div>
      <section className="gt-card hs-set">
        <label>O'lcham</label>{chips(SIZES, size, setSize, (v) => `${v}px`)}
        <label>Tezlik</label>{chips(SPEEDS, speed, setSpeed, (v) => `${v}×`)}
        <label>Fon</label>{chips(Object.keys(BACKS) as (keyof typeof BACKS)[], back, setBack, (v) => ({ page: 'Sahifa', light: 'Kunduzgi', night: 'Tungi', brand: 'Brend' })[v])}
        <label>Sifat</label>{chips([0, 1, 2, 3, 4], info.tier, (v) => setTier(v), (v) => `${v}`)}
        <label>Rejim</label>
        <div className="hs-chips">
          <button type="button" className={talk ? 'on' : ''} aria-pressed={talk} onClick={() => setTalk(!talk)}>Gapirish</button>
          <button type="button" className={still ? 'on' : ''} aria-pressed={still} onClick={() => setStill(!still)}>Zaxira rasm</button>
        </div>
        <p className="hs-info">{`${info.fps ? info.fps.toFixed(0) : '–'} kadr/s · ${info.ms.toFixed(1)} ms/kadr · sifat ${info.tier} · ${info.tris.toLocaleString('ru')} uchburchak · ${info.views} ta jonli`}</p>
      </section>
      <h2 className="gt-h2">Liboslar</h2>
      <div className="hs-grid">
        {OUTFIT_NAMES.map((o) => <button key={o} type="button" className={o === outfit ? 'on' : ''} onClick={() => setOutfit(o)}><img src={wearUrl(o)} alt="" loading="lazy" /><small>{o}</small></button>)}
      </div>
      {GROUPS.map(([g, title]) => (
        <section key={g}>
          <h2 className="gt-h2">{title}</h2>
          <div className="hs-grid">
            {EMOTION_NAMES.filter((e) => EMOTIONS[e].group === g).map((e) => (
              <button key={e} type="button" className={e === emotion ? 'on' : ''} onClick={() => { setQueue([]); setEmotion(e); }}><img src={stillUrl(e)} alt="" loading="lazy" decoding="async" /><small>{e}</small></button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
