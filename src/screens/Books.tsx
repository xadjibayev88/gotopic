// Koreyscha kitoblar: javon, o'qish rejimi (gapma-gap ovoz, so'zni bosib tarjima, gap tarjimasi), foiz va «davom ettirish».
// Kontent public/content/stories.json dan faqat shu ekran ochilganda yuklanadi — asosiy ilova tezligiga ta'sir qilmaydi.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useScrollTopOn } from '../engine/scrollTop';
import { Glossed } from '../components/Glossed';
import { onSpeechProgress, speak, speakQueue, stopSpeaking, ttsSupported } from '../engine/audio';
import { grantXp } from '../engine/game';
import { useStore } from '../state/store';

export interface Story {
  id: string;
  title: string;
  titleUz: string;
  level: string;
  shelf: string;
  cover: string;
  colors: [string, string];
  /** Muqova rasmi (haqiqiy foto, Mixkit Free License) — bo'lmasa rangli emoji muqova. */
  image?: string;
  sentences: { ko: string; uz: string; who?: string }[];
  words: Record<string, string>;
}

const PROG_KEY = 'gotopic.books.v1';
type Prog = Record<string, { at: number; done?: boolean; t: number; heard?: number[] }>;
function readProg(): Prog {
  try {
    return JSON.parse(localStorage.getItem(PROG_KEY) || '{}') as Prog;
  } catch {
    return {};
  }
}
function saveProg(p: Prog) {
  try {
    localStorage.setItem(PROG_KEY, JSON.stringify(p));
  } catch {
    /* e'tiborsiz */
  }
}

let cache: Promise<Story[]> | null = null;
export function loadStories(): Promise<Story[]> {
  cache ??= fetch('./content/stories.json').then((r) => (r.ok ? r.json() : [])).catch(() => {
    cache = null;
    return [];
  });
  return cache;
}

function Cover({ s, size = 'lg', pct }: { s: Story; size?: 'lg' | 'sm'; pct?: number }) {
  return (
    <span className={`bk-cover ${size} ${s.image ? 'photo' : ''}`} style={{ background: `linear-gradient(150deg, ${s.colors[0]}, ${s.colors[1]})` }}>
      {s.image ? <img src={s.image} alt="" loading="lazy" decoding="async" /> : <span className="bk-cover-emoji" aria-hidden="true">{s.cover}</span>}
      <span className="bk-cover-title" lang="ko">{s.title}</span>
      {pct !== undefined && pct > 0 && pct < 100 && (
        <svg className="bk-ring" viewBox="0 0 36 36" aria-label={`${pct}%`}>
          <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(0,0,0,.25)" strokeWidth="5" />
          <circle cx="18" cy="18" r="15" fill="none" stroke="#FFD23F" strokeWidth="5" strokeDasharray={`${(pct / 100) * 94.2} 94.2`} transform="rotate(-90 18 18)" strokeLinecap="round" />
        </svg>
      )}
      {pct === 100 && <span className="bk-done">✓</span>}
    </span>
  );
}

export function Books() {
  const [stories, setStories] = useState<Story[] | null>(null);
  const [open, setOpen] = useState<string | null>(() => new URLSearchParams(location.hash.split('?')[1] ?? '').get('id'));
  useScrollTopOn(open);
  const [prog, setProg] = useState<Prog>(readProg);
  useEffect(() => {
    void loadStories().then(setStories);
  }, []);
  const story = stories?.find((s) => s.id === open) ?? null;
  const pct = (s: Story) => (prog[s.id]?.done ? 100 : Math.round(((prog[s.id]?.at ?? 0) / s.sentences.length) * 100));

  if (story) return <Reader story={story} onClose={() => (stopSpeaking(), setOpen(null), setProg(readProg()))} />;
  if (!stories) return <div className="page"><div className="page-loading" aria-busy="true" /></div>;
  const shelves = [...new Set(stories.map((s) => s.shelf))];
  const last = Object.entries(prog).filter(([id, p]) => !p.done && stories.some((s) => s.id === id)).sort((a, b) => b[1].t - a[1].t)[0];
  const cont = last ? stories.find((s) => s.id === last[0]) : undefined;
  return (
    <div className="page books">
      <header className="tp-head">
        <div>
          <h1 className="page-title">Kitoblar</h1>
          <p className="muted">Koreyscha hikoyalar — tinglang, so'zni bosing, tarjimasini ko'ring</p>
        </div>
        <span className="tp-badge" aria-hidden="true">📚</span>
      </header>
      {shelves.map((sh) => (
        <section key={sh} className="bk-shelf">
          <h2>{sh}</h2>
          <div className="bk-row">
            {stories.filter((s) => s.shelf === sh).map((s) => (
              <button key={s.id} type="button" className="bk-item" onClick={() => setOpen(s.id)}>
                <Cover s={s} pct={pct(s)} />
                <b>{s.titleUz}</b>
                <small>{s.level}</small>
              </button>
            ))}
          </div>
        </section>
      ))}
      {cont && (
        <button type="button" className="bk-continue" onClick={() => setOpen(cont.id)}>
          <Cover s={cont} size="sm" />
          <span>
            <b>{`${cont.titleUz} (${pct(cont)}%)`}</b>
            <small>O'qishni davom ettirish</small>
          </span>
          <em>O'qish</em>
        </button>
      )}
    </div>
  );
}

function Reader({ story, onClose }: { story: Story; onClose: () => void }) {
  const { state, update } = useStore();
  const [at, setAt] = useState(() => readProg()[story.id]?.at ?? 0);
  const [shown, setShown] = useState<Record<number, boolean>>({});
  const [playing, setPlaying] = useState<number | null>(null); // -1 — hammasi, i — bitta gap
  const [now, setNow] = useState<{ s: number; w: number } | null>(null); // karaoke: o'qilayotgan gap va so'z
  const playingRef = useRef<number | null>(null);
  playingRef.current = playing;
  // «Hammasini tinglash» qayerdan boshlanadi: oxirgi bosilgan yoki o'qilgan gap (egasi 2026-12-15: boshiga qaytmasin).
  const resumeRef = useRef(0);
  const startRef = useRef(0);
  const [big, setBig] = useState(false);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const n = story.sentences.length;
  const rate = 0.9 * state.settings.ttsRate;

  // Eshitilgan gaplar: har gap ovozi oxirigacha (≥95%) eshitilsa belgilanadi. Hamma gap eshitilganda +10 XP bir marta
  // (egasi talabi 2026-12-03: shunchaki aylantirib tushish emas, oxirigacha tinglash kerak).
  const [heard, setHeard] = useState<Set<number>>(() => new Set(readProg()[story.id]?.heard ?? []));
  const done = heard.size >= n;
  useEffect(() => {
    const p = readProg();
    const prev = p[story.id];
    p[story.id] = { at: Math.max(prev?.at ?? 0, Math.min(at, n)), done: prev?.done || done, t: Date.now(), heard: [...heard] };
    saveProg(p);
    if (done && !prev?.done) update((s) => grantXp(s, 10));
  }, [at, n, story.id, update, heard, done]);

  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      const i = Number((e.target as HTMLElement).dataset.i);
      if (e.isIntersecting) setAt((a) => Math.max(a, i + 1));
    }), { threshold: 0.9 });
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [story.id]);
  useEffect(() => () => stopSpeaking(), []);

  // Karaoke: ovoz qancha o'qilganidan (frac) gapdagi so'z topiladi — so'zlar uzunligiga mutanosib.
  useEffect(() => onSpeechProgress((p) => {
    if (!p) { setNow(null); setPlaying(null); return; }
    const si = playingRef.current === -1 ? startRef.current + p.part : playingRef.current;
    if (si === null || si < 0 || !story.sentences[si]) return;
    resumeRef.current = si;
    if (p.frac >= 0.95) setHeard((h) => (h.has(si) ? h : new Set(h).add(si)));
    const ws = story.sentences[si].ko.split(/\s+/).filter(Boolean);
    const total = ws.reduce((a, x) => a + x.length, 0) || 1;
    let acc = 0, w = ws.length - 1;
    for (let k = 0; k < ws.length; k++) { acc += ws[k].length; if (acc / total >= p.frac) { w = k; break; } }
    setNow((cur) => (cur && cur.s === si && cur.w === w ? cur : { s: si, w }));
  }), [story.sentences]);
  useEffect(() => {
    if (now && playingRef.current === -1) refs.current[now.s]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [now?.s]); // eslint-disable-line react-hooks/exhaustive-deps

  const playOne = (i: number) => {
    stopSpeaking();
    resumeRef.current = i;
    setPlaying(i);
    speak(story.sentences[i].ko, rate);
  };
  const playAll = () => {
    if (playing !== null) return stopSpeaking(), setPlaying(null);
    stopSpeaking();
    const from = resumeRef.current >= n - 1 && heard.has(n - 1) ? 0 : Math.min(resumeRef.current, n - 1);
    startRef.current = from;
    setPlaying(-1);
    speakQueue(story.sentences.slice(from).map((s) => s.ko), rate);
  };
  const pct = useMemo(() => Math.min(100, Math.round((at / n) * 100)), [at, n]);

  return (
    <div className={`page bk-reader ${big ? 'big' : ''}`}>
      <div className="bk-top">
        <button type="button" className="back-pill" onClick={onClose}>
          <span className="back-pill-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg></span>
          Kitoblar
        </button>
        <div className="bk-bar" aria-label={`${pct}%`}><span style={{ width: `${pct}%` }} /></div>
        <button type="button" className="bk-icon" onClick={() => setBig((b) => !b)} aria-label="Shrift o'lchami">Aa</button>
      </div>
      <h2 className="bk-title"><span lang="ko">{story.title}</span><small>{story.titleUz} · {story.level}</small></h2>
      <div className="bk-text">
        {story.sentences.map((s, i) => (
          <div key={i} data-i={i} ref={(el) => { refs.current[i] = el; }} className={`bk-line ${now?.s === i ? 'on' : ''}`}>
            {ttsSupported() && (
              <button type="button" className="bk-play" onClick={() => playOne(i)} aria-label="Tinglash">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M7 5v14l12-7z" /></svg>
              </button>
            )}
            <p lang="ko">
              {s.who && <b className="bk-who">{s.who}: </b>}
              <Glossed text={s.ko} words={story.words} active={now?.s === i ? now.w : undefined} />
              {shown[i] && <span className="bk-uz">{s.uz}</span>}
            </p>
            <button type="button" className={`bk-tr ${shown[i] ? 'on' : ''}`} onClick={() => setShown((m) => ({ ...m, [i]: !m[i] }))} aria-label="Tarjima">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 5h9M8.5 3v2M6 5c0 4 3 7 6 8M11 5c-1 4-4 7-7 8M13 21l4-9 4 9M14.5 18h5" /></svg>
            </button>
          </div>
        ))}
        {at >= n && (done
          ? <div className="bk-end">🎉 Hikoya tinglandi · +10 XP</div>
          : <div className="bk-end soft">🎧 Hikoyani oxirigacha tinglang — +10 XP <small>{`${heard.size} / ${n} gap eshitildi`}</small></div>)}
      </div>
      {ttsSupported() && (
        <div className="bk-player">
          <button type="button" className="bk-play-all" onClick={playAll} aria-label={playing !== null ? "To'xtatish" : 'Hammasini tinglash'}>
            {playing !== null ? <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg> : <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M7 5v14l12-7z" /></svg>}
          </button>
        </div>
      )}
    </div>
  );
}
