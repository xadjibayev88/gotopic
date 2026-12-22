// Video qismlari: rasmiy YouTube pleyeri (fon — YouTube'ning o'z rasmi), bob filmi (animatsiya + ovoz + subtitr) va jonli fon.
// Bob filmlari GoTopic chizmasi: scripts/content/film (har filmda 10 soniyalik sahnalar). Uslub: design/film.css.
import { useCallback, useEffect, useRef, useState } from 'react';
import { onSpeechProgress, speakQueue, stopSpeaking } from '../engine/audio';
import { haptic } from '../engine/haptic';
import { uiMotionAllowed } from '../engine/motion';
import { useStore } from '../state/store';
import type { StudyLine } from '../shared/study';
import { Ic } from './Icons';

/** Rasmiy videoning YouTube'dagi rasmi (nusxalanmaydi, YouTube'dan ko'rsatiladi). Yuklanmasa — ostidagi dizayn muqova qoladi. */
export function YtThumb({ yt, eager }: { yt: string; eager?: boolean }) {
  const [step, setStep] = useState(0);
  if (step > 1) return null;
  return (
    <img className="fm-thumb" alt="" decoding="async" loading={eager ? 'eager' : 'lazy'} referrerPolicy="no-referrer"
      src={`https://i.ytimg.com/vi/${yt}/${step ? 'hqdefault' : 'maxresdefault'}.jpg`}
      // Katta rasm bo'lmasa, YouTube 120 px li bo'sh rasm qaytaradi.
      onLoad={(e) => (e.currentTarget.naturalWidth < 200 ? setStep((s) => s + 1) : e.currentTarget.classList.add('fm-ok'))}
      onError={() => setStep((s) => s + 1)} />
  );
}

export function YouTubeBox({ yt, title, children }: { yt: string; title: string; children?: React.ReactNode }) {
  const [play, setPlay] = useState(false);
  return (
    <div className="dr-video">
      {play ? (
        <iframe src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&playsinline=1&rel=0`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      ) : (
        <button type="button" onClick={() => { stopSpeaking(); haptic(); setPlay(true); }} aria-label="Videoni ko'rish">
          {children}
          <YtThumb yt={yt} eager />
          <span className="dr-go"><Ic name="play" size={30} /></span>
        </button>
      )}
    </div>
  );
}

/** Ovozsiz jonli fon. Kuchsiz qurilma, trafik tejash yoki kam harakat rejimida — faqat rasm. */
export function FilmBg({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [live] = useState(() => uiMotionAllowed() && !document.documentElement.classList.contains('weak') && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData);
  useEffect(() => {
    const v = ref.current;
    if (!v || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => void (e.isIntersecting ? v.play().catch(() => {}) : v.pause()));
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return live ? <video ref={ref} className="fm-bg" src={`${src}.mp4`} poster={`${src}.jpg`} muted loop playsInline preload="metadata" aria-hidden="true" tabIndex={-1} /> : <img className="fm-bg" src={`${src}.jpg`} alt="" />;
}

const SHOT = 10;
/** Ovoz bo'lmasa, gap ekranda shuncha turadi. */
const readMs = (l: StudyLine) => 1500 + l.ko.length * 150;

/** Bob filmi: sahna gapga mos almashadi, gap o'qiladi va subtitr bo'lib chiqadi. */
export function ChapterFilm({ src, lines, title }: { src: string; lines: StudyLine[]; title: string }) {
  const { state } = useStore();
  const video = useRef<HTMLVideoElement>(null);
  const [at, setAt] = useState<number | null>(null);
  const [frac, setFrac] = useState(0);
  const [uz, setUz] = useState(true);
  const [seen, setSeen] = useState(false);
  const on = at !== null;
  const heard = useRef(0); // oxirgi ovoz belgisi vaqti
  const mute = useRef(false); // ovoz yo'q: gaplar vaqt bo'yicha almashadi
  const cur = useRef(0);
  const shots = () => Math.max(1, Math.round((video.current?.duration || 30) / SHOT));
  const shotOf = (i: number) => Math.min(shots() - 1, Math.floor((i * shots()) / lines.length));

  const stop = useCallback((end: boolean) => {
    setAt(null);
    setFrac(0);
    video.current?.pause();
    if (end) setSeen(true);
  }, []);
  const start = () => {
    haptic();
    stopSpeaking();
    mute.current = false;
    heard.current = 0;
    cur.current = 0;
    setAt(0);
    setFrac(0);
    const v = video.current;
    if (v) { v.currentTime = 0.6; void v.play().catch(() => {}); }
    speakQueue(lines.map((l) => l.ko), state.settings.ttsRate);
  };

  useEffect(() => {
    if (!on) return;
    const t0 = performance.now();
    const off = onSpeechProgress((p) => {
      if (mute.current) return;
      if (p) { heard.current = performance.now(); cur.current = p.part; setAt(p.part); setFrac(p.frac); return; }
      if (cur.current >= lines.length - 1 && heard.current) stop(true);
      else if (heard.current && performance.now() - t0 > 1500) stop(false); // boshqa joyda ovoz bosildi
      else mute.current = true;
    });
    const watch = window.setInterval(() => { if (!heard.current && performance.now() - t0 > 4000) mute.current = true; }, 500);
    return () => { off(); clearInterval(watch); };
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ovozsiz rejim: vaqt bo'yicha.
  useEffect(() => {
    if (at === null) return;
    const t0 = performance.now();
    const id = window.setInterval(() => {
      if (!mute.current) return;
      const q = (performance.now() - t0) / readMs(lines[at]);
      setFrac(Math.min(1, q));
      if (q < 1) return;
      if (at + 1 < lines.length) { cur.current = at + 1; setAt(at + 1); setFrac(0); } else stop(true);
    }, 100);
    return () => clearInterval(id);
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sahna gapga mos: boshqa sahna kelsa — o'shanga o'tadi.
  useEffect(() => {
    const v = video.current;
    if (at === null || !v) return;
    const s = shotOf(at);
    if (Math.floor(v.currentTime / SHOT) !== s) v.currentTime = s * SHOT;
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  const hold = () => {
    const v = video.current;
    if (at === null || !v) return;
    const s = shotOf(at);
    if (v.currentTime > (s + 1) * SHOT - 0.35) v.currentTime = s * SHOT + 0.7;
  };
  useEffect(() => () => stopSpeaking(), []);

  const l = at === null ? null : lines[at];
  const toks = l ? l.ko.split(/\s+/) : [];
  const word = Math.min(toks.length - 1, Math.floor(frac * toks.length));
  return (
    <section className={`fm ${on ? 'on' : ''}`} aria-label={title}>
      <div className="fm-screen">
        <video ref={video} src={`${src}.mp4`} poster={`${src}.jpg`} muted playsInline preload="metadata" onTimeUpdate={hold} aria-hidden="true" tabIndex={-1} />
        <button type="button" className="fm-hit" aria-label={on ? "To'xtatish" : "Filmni ko'rish"} onClick={() => { if (!on) return start(); haptic(); stopSpeaking(); stop(false); }} />
        <span className="fm-bars" aria-hidden="true">{lines.map((_, i) => <i key={i}><u style={{ transform: `scaleX(${at === null ? 0 : i < at ? 1 : i === at ? frac : 0})` }} /></i>)}</span>
      </div>
      {!on && (
        <button type="button" className="fm-start" onClick={start}>
          <span className="dr-go"><Ic name="play" size={24} /></span>
          <b>{seen ? "Yana ko'rish" : "Filmni ko'rish"}</b>
        </button>
      )}
      {l && (
        <div className="fm-sub" key={at} aria-live="off" data-no-i18n>
          <p lang="ko">{toks.map((t, i) => <span key={i} className={i <= word ? 'on' : ''}>{t}</span>)}</p>
          {uz && <small>{l.uz}</small>}
        </div>
      )}
      {on && <button type="button" className={`gt-btn sm ${uz ? 'soft' : 'text'} fm-uz`} aria-pressed={uz} onClick={() => { haptic(); setUz(!uz); }}>{uz && <Ic name="check" size={18} />} Tarjima</button>}
    </section>
  );
}
