// Lavhalar: qisqa sahna (rasm + ovozli gap) va «eshitganingizni tanlang» savoli — bo'sh joyga so'z tugmasi.
// Kontent public/content/scenes.json dan faqat shu ekran ochilganda yuklanadi. Sahnada "video" maydoni bo'lsa — o'zimizning video ko'rsatiladi.
import { useEffect, useMemo, useState } from 'react';
import { useScrollTopOn } from '../engine/scrollTop';
import { Glossed } from '../components/Glossed';
import { onSpeechProgress, playSfx, speak, stopSpeaking, ttsSupported } from '../engine/audio';
import { grantXp } from '../engine/game';
import { useStore } from '../state/store';
import { Mascot } from '../components/Mascot';

export interface Scene {
  id: string;
  title: string;
  place: string;
  emoji: string;
  colors: [string, string];
  context: string;
  line: string;
  speaker: string;
  uz: string;
  blank: string;
  options: string[];
  words: Record<string, string>;
  video?: string;
  poster?: string;
  credit?: string;
}

const XP = 3;
const clean = (t: string) => t.replace(/[.,?!«»()":;~…]/g, '');
function shuffle<T>(a: readonly T[]): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

let cache: Promise<Scene[]> | null = null;
function loadScenes(): Promise<Scene[]> {
  cache ??= fetch('./content/scenes.json').then((r) => (r.ok ? r.json() : [])).catch(() => {
    cache = null;
    return [];
  });
  return cache;
}

export function Scenes() {
  const { state, update } = useStore();
  const [all, setAll] = useState<Scene[] | null>(null);
  const [order, setOrder] = useState<Scene[]>([]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  useScrollTopOn(picked);
  const [right, setRight] = useState(0);
  const [slow, setSlow] = useState(false);
  const [say, setSay] = useState(-1); // karaoke: o'qilayotgan so'z
  useEffect(() => onSpeechProgress((p) => {
    if (!p) return setSay(-1);
    const toks = (order[i]?.line ?? '').split(/\s+/);
    const total = toks.reduce((a, t) => a + t.length, 0) || 1;
    let acc = 0, w = toks.length - 1;
    for (let k = 0; k < toks.length; k++) { acc += toks[k].length; if (acc / total >= p.frac) { w = k; break; } }
    setSay(w);
  }), [order, i]);
  useEffect(() => {
    void loadScenes().then((s) => {
      setAll(s);
      setOrder(shuffle(s).slice(0, 10));
    });
    return () => stopSpeaking();
  }, []);
  const sc = order[i];
  const opts = useMemo(() => (sc ? shuffle(sc.options) : []), [sc]);
  const rate = (slow ? 0.6 : 0.95) * state.settings.ttsRate;
  const play = () => sc && ttsSupported() && speak(sc.line, rate);
  useEffect(() => {
    if (!sc) return;
    setPicked(null);
    const t = window.setTimeout(play, 450);
    return () => clearTimeout(t);
  }, [sc]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!all) return <div className="page"><div className="page-loading" aria-busy="true" /></div>;
  if (!sc) {
    return (
      <div className="page sc-page">
        <div className="tp-summary">
          <Mascot mood={right >= order.length * 0.7 ? 'cheer' : 'happy'} size={120} />
          <h2>{`${right} / ${order.length} to'g'ri`}</h2>
          <b className="tp-xp">{`+${right * XP} XP`}</b>
          <button type="button" className="btn btn-primary btn-lg" onClick={() => (setOrder(shuffle(all).slice(0, 10)), setI(0), setRight(0))}>
            Yana lavhalar
          </button>
        </div>
      </div>
    );
  }
  const ok = picked === sc.blank;
  const tokens = sc.line.split(/\s+/);
  return (
    <div className="page sc-page">
      <div className="tp-progress" aria-label={`${i + 1} / ${order.length}`}><span style={{ width: `${((i + (picked ? 1 : 0)) / order.length) * 100}%` }} /></div>
      <p className="sc-ask">{sc.video ? '❓ Videoda eshitganingizni tanlang' : '❓ Eshitganingizni tanlang'}</p>
      <div className="sc-stage" style={{ background: `linear-gradient(160deg, ${sc.colors[0]}, ${sc.colors[1]})` }}>
        {sc.video ? (
          <video key={sc.id} src={sc.video} poster={sc.poster} className="sc-video" autoPlay muted loop playsInline preload="auto" />
        ) : (
          <span className="sc-emoji" aria-hidden="true">{sc.emoji}</span>
        )}
        <span className="sc-place">📍 {sc.place}</span>
        <span className="sc-bubble"><b>{sc.speaker}</b> 💬</span>
        {sc.credit && <span className="sc-credit">{sc.credit}</span>}
        <div className="sc-ctrl">
          <button type="button" className={`sc-btn ${slow ? 'on' : ''}`} onClick={() => setSlow((v) => !v)} aria-label="Sekin">🐢</button>
          <button type="button" className="sc-btn big" onClick={play} aria-label="Tinglash">▶</button>
        </div>
      </div>
      <p className="sc-context">{sc.context}</p>
      <div className="sc-line" lang="ko">
        <span className="sc-dash">–</span>
        {tokens.map((tk, k) =>
          clean(tk) === sc.blank ? (
            <span key={k} className={`sc-slot ${picked ? (ok ? 'ok' : 'bad') : ''} ${say === k ? 'say' : ''}`}>{picked ? sc.blank + tk.slice(clean(tk).length) : ''}</span>
          ) : (
            <span key={k} className={`sc-tok ${say === k ? 'say' : ''}`}><Glossed text={tk} words={sc.words} /></span>
          ),
        )}
      </div>
      {picked && <p className="sc-uz">{sc.uz}</p>}
      <div className="sc-bank">
        {opts.map((o) => (
          <button key={o} type="button" disabled={!!picked} className={`sc-chip ${picked ? (o === sc.blank ? 'right' : o === picked ? 'wrong' : 'dim') : ''}`}
            onClick={() => {
              setPicked(o);
              playSfx(o === sc.blank ? 'correct' : 'wrong', state.settings.sound);
              if (o === sc.blank) {
                setRight((r) => r + 1);
                update((s) => grantXp(s, XP));
              }
            }}>
            {o}
          </button>
        ))}
      </div>
      {!picked && (
        <button type="button" className="sc-skip" onClick={() => (stopSpeaking(), setI((x) => x + 1))}>
          Keyingisi <span aria-hidden="true">→</span>
        </button>
      )}
      {picked && (
        <div className={`tp-feedback ${ok ? 'ok' : 'bad'}`}>
          <b>{ok ? `To'g'ri! +${XP} XP` : `To'g'ri javob: ${sc.blank}`}</b>
          <button type="button" className="btn btn-primary btn-lg" onClick={() => setI((x) => x + 1)}>Davom etish</button>
        </div>
      )}
    </div>
  );
}
