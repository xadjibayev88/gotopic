import { GotopicMascot } from '../mascot/GotopicMascot';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { CEFR, COURSE, levelLabel, type Cefr, type Lesson, type Unit } from '../data/course';
import { buildPath, isLessonUnlocked, nodeState, spinWheel, type GameState, type PathNode, type WheelPrize } from '../engine/game';
import { playSfx, speak } from '../engine/audio';
import { uiMotionAllowed } from '../engine/motion';
import { freeScroll } from '../engine/scrollTop';
import { dayKey } from '../engine/time';
import { useStore } from '../state/store';
import { Mascot } from '../components/Mascot';
import { AdSlot } from '../components/AdSlot';
import { Ic } from '../components/Icons';
import { Bar, Chevron, firstHangul, Jamo, Ring } from '../components/gt';
import { CoinIcon, FishIcon } from '../components/TopBarIcons';
import { FlipSheet } from '../components/FlipSheet';
import type { SessionConfig } from './Session';

// Darslar — asosiy ekran. Tepada bitta aniq qadam: keyingi dars («Davom etish»), ostida TOPIK darajalari
// va liniyalar. Hozirgi liniya ochiq turadi (ilon izi yo'l, tepadan pastga), qolganlari bitta qatorga yig'ilgan.
// Bekat yuzida — shu darsda o'rganiladigan birinchi Hangul harfi.

const ROW = 104; // bekatlar orasidagi vertikal masofa (px)
const NODE = 68;
const LANE = [0, 1, 3, 2]; // yo'lak tartibi: chap chet, chap, o'ng chet, o'ng

/** Oxirgi ko'rilgan keyingi dars: qiymat o'zgargan bo'lsa, xaritada yangi bekat ochilish harakati bilan chiqadi. */
let lastNext: string | null | undefined;

const doneCount = (s: GameState, u: Unit) => u.lessons.filter((l) => s.lessonsDone[l.id]).length;

export function Learn({ onStart }: { onStart: (c: SessionConfig) => void }) {
  const { state } = useStore();
  const [guide, setGuide] = useState<Unit | null>(null);
  const [sheet, setSheet] = useState<PathNode | null>(null);
  const [wheel, setWheel] = useState<PathNode | null>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  // Keyingi dars: birinchi tugatilmagan. Hammasi tugagan bo'lsa — null.
  const next = useMemo(() => {
    for (let ui = 0; ui < COURSE.length; ui++) {
      const li = COURSE[ui].lessons.findIndex((l) => !state.lessonsDone[l.id]);
      if (li >= 0) return { ui, li, unit: COURSE[ui], lesson: COURSE[ui].lessons[li] };
    }
    return null;
  }, [state.lessonsDone]);
  const [fresh, setFresh] = useState<string | null>(null);
  useEffect(() => {
    const id = next?.lesson.id ?? null;
    if (lastNext !== undefined && id && lastNext !== id) {
      setFresh(id);
      window.setTimeout(() => {
        const el = activeRef.current;
        if (!el || el.closest('[hidden]')) return;
        freeScroll();
        el.scrollIntoView({ block: 'center', behavior: uiMotionAllowed() ? 'smooth' : 'auto' }); // boshqa sahifa ochilgan bo'lsa siljitmaydi
      }, 420);
    }
    lastNext = id;
  }, [next]);
  // Foydalanuvchi ochgan/yopgan liniyalar; tegilmagan bo'lsa — faqat hozirgisi ochiq.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const isOpen = (u: Unit, ui: number) => toggled[u.id] ?? ui === next?.ui;

  // Hozirgi bekat ko'rinmay qolsa — pastda unga qaytaradigan tugma.
  const [away, setAway] = useState<0 | 1 | -1>(0);
  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      const r = activeRef.current?.getBoundingClientRect();
      const v = !r || !r.height ? 0 : r.top > window.innerHeight * 1.6 ? 1 : r.bottom < -240 ? -1 : 0;
      setAway((p) => (p === v ? p : v));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => {
      window.removeEventListener('scroll', on);
      cancelAnimationFrame(raf);
    };
  }, []);
  const focusActive = useCallback(() => {
    activeRef.current?.scrollIntoView({ block: 'center', behavior: uiMotionAllowed() ? 'smooth' : 'auto' });
  }, []);
  // Pastki menyuda «Darslar» qayta bosilganda — joriy darsga.
  useEffect(() => {
    window.addEventListener('learn:focus', focusActive);
    return () => window.removeEventListener('learn:focus', focusActive);
  }, [focusActive]);

  const openLevel = (lvl: Cefr) => document.getElementById(`lv-${lvl}`)?.scrollIntoView({ block: 'start', behavior: uiMotionAllowed() ? 'smooth' : 'auto' });

  return (
    <div className="gt-learn gt-stagger">
      <LearnHero next={next} onStart={onStart} />
      <nav className="gt-levels" aria-label="TOPIK">
        {CEFR.map((lvl) => {
          const units = COURSE.filter((u) => (u.level ?? 'A1') === lvl);
          const all = units.reduce((a, u) => a + u.lessons.length, 0);
          const done = units.reduce((a, u) => a + doneCount(state, u), 0);
          return (
            <button key={lvl} type="button" aria-label={levelLabel(lvl)} className={lvl === (next?.unit.level ?? 'A1') ? 'on' : ''} onClick={() => openLevel(lvl)}>
              <small>TOPIK</small>
              <b>{levelLabel(lvl).replace(/\D/g, '')}</b>
              <Bar value={all ? done / all : 0} />
            </button>
          );
        })}
      </nav>
      {COURSE.map((u, ui) => {
        const locked = !isLessonUnlocked(state, u.lessons[0].id);
        const done = doneCount(state, u);
        const lvl = u.level ?? 'A1';
        const levelStart = ui === 0 || (COURSE[ui - 1].level ?? 'A1') !== lvl;
        const open = isOpen(u, ui);
        const complete = done === u.lessons.length;
        return (
          <section key={u.id} className={`gt-unit ${locked ? 'locked' : ''} ${complete ? 'complete' : ''} ${open ? 'open' : ''}`}>
            {levelStart && (
              <div className="gt-level" id={`lv-${lvl}`}>
                <div>
                  <h2>{LEVEL_NAMES[lvl]}</h2>
                  <small>{levelLabel(lvl)}</small>
                </div>
                {locked && ui > 0 && (
                  <button type="button" className="gt-btn soft sm" onClick={() => onStart({ kind: 'jump', level: lvl })}>
                    <Ic name="bolt" size={16} /> {levelLabel(lvl)} ga sakrash
                  </button>
                )}
              </div>
            )}
            <div className="gt-unit-card">
              <button type="button" className="gt-unit-head" aria-expanded={open} onClick={() => setToggled((t) => ({ ...t, [u.id]: !open }))}>
                <Jamo shape={ui % 2 ? 'circle' : 'square'} tone={ui === next?.ui ? 'grad' : 'soft'} size={50}>
                  {locked ? <Ic name="lock" size={20} /> : complete ? <Ic name="check" size={24} /> : firstHangul(u.lessons[0].words[0]?.fr ?? '')}
                </Jamo>
                <span className="gt-unit-text">
                  <small>{`Liniya ${ui + 1}`}</small>
                  <b>{u.title}</b>
                  <Bar value={done / u.lessons.length} label={`${done} / ${u.lessons.length}`} />
                </span>
                <span className="gt-unit-n">{done}/{u.lessons.length}</span>
                <Chevron />
              </button>
              {open && (
                <div className="gt-unit-body">
                  <p>{u.description}</p>
                  <div className="gt-unit-acts">
                    <button type="button" className="gt-btn soft sm" onClick={() => setGuide(u)}>
                      <Ic name="book" size={18} /> Qo'llanma
                    </button>
                    <button type="button" className="gt-btn soft sm" onClick={() => (location.hash = '#/tutor')}>
                      <Ic name="chat" size={18} /> Hori bilan gaplashish
                    </button>
                  </div>
                  <PathMap fresh={fresh} nodes={buildPath(ui)} onOpen={setSheet} onWheel={setWheel} onStart={onStart} activeRef={activeRef} />
                </div>
              )}
            </div>
          </section>
        );
      })}
      {!next && (
        <div className="gt-empty">
          <Mascot emotion="graduation" size={150} interactive />
          <p>Go Topic! Siz TOPIK 6 — eng yuqori darajaga yetdingiz. 축하해요!</p>
        </div>
      )}
      <AdSlot />
      {createPortal(
        <button type="button" className={`gt-tocur ${away ? 'on' : ''} ${away < 0 ? 'up' : ''}`} onClick={focusActive} aria-label="Hozirgi darsga tushish" tabIndex={away ? 0 : -1}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 5v13M6 12l6 6 6-6" />
          </svg>
        </button>,
        document.body,
      )}
      {sheet && <NodeSheet node={sheet} onClose={() => setSheet(null)} onStart={onStart} />}
      {wheel && <BoxModal node={wheel} onClose={() => setWheel(null)} />}
      {guide && <GuideModal unit={guide} onClose={() => setGuide(null)} />}
    </div>
  );
}

type Next = { ui: number; li: number; unit: Unit; lesson: Lesson } | null;

/** Qahramon karta: kunlik maqsad halqasi va keyingi darsga bitta katta tugma. */
function LearnHero({ next, onStart }: { next: Next; onStart: (c: SessionConfig) => void }) {
  const { state } = useStore();
  const today = state.xpByDay[dayKey()] ?? 0;
  const goal = state.dailyGoal;
  const hit = today >= goal;
  // Kirganda bir marta: salom; maqsad bajarilganda — kubok. Keyin tinch turadi, e'tiborni tortavermaydi.
  const hello = { emotion: hit ? 'victory' : today > 0 ? 'motivation' : 'greeting', key: hit ? 'hit' : 'in' } as const;
  return (
    <section className="gt-learn-top">
      <div className="gt-hello">
        <div>
          {/* Ism so'z o'rtasidan bo'linmaydi: uzun bo'lsa shrift kichrayadi. */}
          <h1 style={{ '--n': Math.max(8, state.name.length + 1) } as CSSProperties}>{state.name ? <>Salom, <span className="gt-hello-name" data-no-i18n>{state.name}!</span></> : 'Salom!'}</h1>
          <div className="gt-hello-goal">
            <Ring value={today / goal} size={54} stroke={6} tone="gold" label={`Kunlik maqsad: ${today} / ${goal} XP`}>
              {hit ? <Ic name="check" size={20} /> : <b>{today}</b>}
            </Ring>
            <p>{hit ? 'Bugungi maqsad bajarildi' : `Bugungi maqsadgacha ${goal - today} XP`}</p>
          </div>
        </div>
        <GotopicMascot react={hello} size={128} className="gt-hello-hori" interactive />
      </div>
      {next && (
        <div className="gt-night gt-next">
          <span className="gt-next-glyph" lang="ko" aria-hidden="true">{firstHangul(next.lesson.words[0]?.fr ?? '')}</span>
          <small>{`Liniya ${next.ui + 1} · ${next.li + 1}-dars`}</small>
          <h2>{next.lesson.title}</h2>
          <div className="gt-next-words" lang="ko" data-no-i18n>
            {next.lesson.words.slice(0, 4).map((w) => (
              <button key={w.fr} type="button" onClick={() => speak(w.fr, state.settings.ttsRate)}>{w.fr}</button>
            ))}
          </div>
          <button type="button" className="gt-btn main lg" onClick={() => onStart({ kind: 'lesson', lessonId: next.lesson.id })}>
            <Ic name="play" size={20} /> Davom etish <em>+10 XP</em>
          </button>
        </div>
      )}
    </section>
  );
}

const LEVEL_NAMES: Record<Cefr, string> = {
  A1: "Boshlang'ich",
  A2: 'Elementar',
  B1: "O'rta",
  B2: "O'rtadan yuqori",
  C1: "Ilg'or",
  C2: 'Mukammal',
};

/** Bitta liniya yo'li: tepadan pastga ilon izi, o'tilgan qismi rangli; nom bekatning keng tomonida. */
function PathMap({
  nodes,
  onOpen,
  onWheel,
  onStart,
  activeRef,
  fresh,
}: {
  fresh: string | null;
  nodes: PathNode[];
  onOpen: (n: PathNode) => void;
  onWheel: (n: PathNode) => void;
  onStart: (c: SessionConfig) => void;
  activeRef: React.RefObject<HTMLButtonElement>;
}) {
  const { state } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(320);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    setW(el.clientWidth || 320);
    const ro = new ResizeObserver(() => setW(el.clientWidth || 320));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const H = nodes.length * ROW;
  const edge = NODE / 2 + 8;
  const lanes = [edge, edge + w * 0.16, w - edge - w * 0.16, w - edge];
  const pts = nodes.map((_, i) => ({ x: lanes[LANE[i % 4]], y: ROW / 2 + i * ROW, right: LANE[i % 4] > 1 }));
  const states = nodes.map((n) => nodeState(state, n));
  const reached = states.reduce((a, st, i) => (st !== 'locked' ? i : a), -1);
  const pathTo = (k: number) =>
    pts.slice(1, k + 1).reduce((d, b, i) => {
      const a = pts[i];
      return `${d} C${a.x},${a.y + ROW * 0.6} ${b.x},${b.y - ROW * 0.6} ${b.x},${b.y}`;
    }, `M${pts[0].x},${pts[0].y}`);

  return (
    <div className="gt-path" ref={box} style={{ height: H }}>
      <svg width={w} height={H} aria-hidden="true">
        <path d={pathTo(nodes.length - 1)} className="rest" />
        {reached > 0 && <path d={pathTo(reached)} className="done" pathLength={1} />}
      </svg>
      {nodes.map((n, i) => {
        const st = states[i];
        const p = pts[i];
        const lesson = n.type === 'lesson' ? COURSE[n.unitIndex].lessons[n.lessonIndex] : null;
        const stars = n.type === 'lesson' ? Math.min(3, state.lessonsDone[n.id] ?? 0) : n.type === 'review' && st === 'done' ? 3 : 0;
        const isNext = st === 'active' && n.type === 'lesson';
        const title = n.type === 'lesson' ? n.title : n.type === 'review' ? 'Yakuniy takrorlash' : 'Sirli quti';
        const open = () => (n.type === 'chest' && st === 'active' ? onWheel(n) : onOpen(n));
        const side = p.right ? { right: w - p.x + NODE / 2 + 14, left: 0 } : { left: p.x + NODE / 2 + 14, right: 0 };
        return (
          <div key={n.id} className={`gt-node ${st} t-${n.type} ${isNext ? 'next' : ''} ${fresh === n.id ? 'fresh' : ''} ${p.right ? 'r' : 'l'}`} style={{ top: p.y, ['--i' as string]: i } as CSSProperties}>
            <button type="button" className={`gt-node-btn ${i % 2 ? 'sq' : ''}`} style={{ left: p.x }} ref={isNext ? activeRef : undefined} onClick={open} aria-label={title}>
              {n.type === 'chest' ? <GoldBox className="gt-node-box" /> : n.type === 'review' ? <Ic name="trophy" size={30} /> : <b lang="ko" data-no-i18n>{firstHangul(lesson?.words[0]?.fr ?? '')}</b>}
              {(st === 'locked' || fresh === n.id) && <span className="gt-node-lock"><Ic name="lock" size={13} /></span>}
            </button>
            <div className="gt-node-side" style={side}>
              <b>{title}</b>
              {isNext ? (
                <button type="button" className="gt-btn main sm" onClick={() => onStart({ kind: 'lesson', lessonId: n.id })}>
                  Boshlash
                </button>
              ) : (
                n.type !== 'chest' && st !== 'locked' && (
                  <span className="gt-stars" aria-label={`${stars} yulduz`}>
                    {[0, 1, 2].map((k) => (
                      <Ic key={k} name="star" size={15} className={k < stars ? 'on' : ''} />
                    ))}
                  </span>
                )
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function NodeSheet({ node, onClose, onStart }: { node: PathNode; onClose: () => void; onStart: (c: SessionConfig) => void }) {
  const { state } = useStore();
  const st = nodeState(state, node);
  const unit = COURSE[node.unitIndex];
  const times = node.type === 'lesson' ? state.lessonsDone[node.id] ?? 0 : 0;
  return createPortal(
    <div className="modal-back" onClick={onClose}>
      <div className="sheet lsheet" onClick={(e) => e.stopPropagation()} style={{ ['--unit' as string]: unit.color }}>
        {node.type === 'lesson' && (
          <>
            <span className="lsheet-badge">{`${node.lessonIndex + 1}-dars`}</span>
            <h3>{node.title}</h3>
            {st === 'locked' ? (
              <p className="muted">Bu bekatga yetish uchun oldingi darslarni tugating.</p>
            ) : (
              <>
                {times > 0 && <p className="muted">{`O'tilgan · ${times} marta — takrorlab yulduz yig'ing`}</p>}
                <div className="pop-words">
                  {unit.lessons[node.lessonIndex].words.map((w) => (
                    <button key={w.fr} type="button" onClick={() => speak(w.fr, state.settings.ttsRate)}>
                      <Ic name="speaker" size={15} /> {w.fr}
                    </button>
                  ))}
                </div>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => onStart({ kind: 'lesson', lessonId: node.id })}>
                  {st === 'done' ? 'Takrorlash' : 'Darsni boshlash · +10 XP'}
                </button>
              </>
            )}
          </>
        )}
        {node.type === 'review' && (
          <>
            <span className="lsheet-badge"><Ic name="trophy" size={22} /></span>
            <h3>Yakuniy takrorlash</h3>
            <p className="muted">{st === 'locked' ? 'Avval liniyadagi barcha darslarni tugating.' : "Bo'limdagi hamma so'z va gaplarni mustahkamlang."}</p>
            {st !== 'locked' && (
              <button type="button" className="btn btn-primary btn-lg" onClick={() => onStart({ kind: 'review', unitIndex: node.unitIndex })}>
                {st === 'done' ? 'Takrorlash' : 'Takrorlashni boshlash · +15 XP'}
              </button>
            )}
          </>
        )}
        {node.type === 'chest' && (
          <>
            <span className="lsheet-badge"><Ic name="gift" size={22} /></span>
            <h3>Sirli quti</h3>
            <p className="muted">{st === 'done' ? 'Bu quti allaqachon ochilgan.' : "Qutini ochish uchun oldingi bekatlardan o'ting."}</p>
          </>
        )}
        <button type="button" className="btn btn-text" onClick={onClose}>
          Yopish
        </button>
      </div>
    </div>,
    document.body,
  );
}

const PRIZE_FACE: Record<WheelPrize['kind'], { icon: React.ReactNode }> = {
  gems: { icon: <CoinIcon /> },
  fish: { icon: <FishIcon /> },
  boost: { icon: <Ic name="bolt" size={26} /> },
  freeze: { icon: <Ic name="shield" size={26} /> },
};
const prizeText = (p: WheelPrize) =>
  p.kind === 'gems' ? `+${p.amount} Hori` : p.kind === 'fish' ? `+${p.amount} baliqcha` : p.kind === 'boost' ? `2x XP · ${p.minutes} daqiqa` : '+1 seriya soyaboni';

/** Oltin sirli quti (izometrik 3D SVG): korpus va qopqoq alohida — ochilganda qopqoq uchib ketadi. */
function GoldBox({ className = 'gbox' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 196" aria-hidden="true">
      <defs>
        <linearGradient id="gb-top" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF4C8" />
          <stop offset="1" stopColor="#FFD776" />
        </linearGradient>
        <linearGradient id="gb-left" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFD56E" />
          <stop offset="1" stopColor="#E9A23A" />
        </linearGradient>
        <linearGradient id="gb-right" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E7A541" />
          <stop offset="1" stopColor="#B9741C" />
        </linearGradient>
        <linearGradient id="gb-gem" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFD23F" />
          <stop offset=".55" stopColor="#FF6B9A" />
          <stop offset="1" stopColor="#9B5CFF" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="186" rx="70" ry="9" fill="rgba(0,0,0,.28)" />
      <g className="gbox-body">
        <path d="M30 76 100 106v80L30 156z" fill="url(#gb-left)" />
        <path d="M100 106 170 76v80l-70 30z" fill="url(#gb-right)" />
        <path d="M58 88l14 6v80l-14-6z" fill="#FFF0C2" opacity=".75" />
        <path d="M128 94l14-6v80l-14 6z" fill="#F6CF7E" opacity=".6" />
        <path d="M65 112l13 15-13 17-13-15z" fill="url(#gb-gem)" stroke="#FFF6DA" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M100 106v80" stroke="#FFF3D0" strokeWidth="1.5" opacity=".6" />
      </g>
      <g className="gbox-lid">
        <path d="M22 62 100 96v16L22 78z" fill="#F2BC52" />
        <path d="M100 96 178 62v16l-78 34z" fill="#C98526" />
        <path d="M100 28 178 62 100 96 22 62z" fill="url(#gb-top)" />
        <path d="M54 44l78 34M68 38l78 34" stroke="#FFF9E6" strokeWidth="9" opacity=".85" />
        <path d="M100 58c-16-24-46-22-40-6 4 10 26 8 40 6zM100 58c18-22 48-16 40-2-5 9-27 5-40 2z" fill="#FFE59A" stroke="#E8A93E" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="100" cy="58" r="6" fill="#FFD776" stroke="#E8A93E" strokeWidth="3" />
      </g>
    </svg>
  );
}

const DUST = Array.from({ length: 26 }, (_, i) => ({
  x: (i * 37) % 100,
  y: (i * 61) % 100,
  s: 2 + (i % 4),
  d: (i % 7) * 0.6,
  t: 5 + (i % 5),
}));

const SPARKS = Array.from({ length: 18 }, (_, i) => {
  const a = (i / 18) * Math.PI * 2;
  const d = 90 + (i % 3) * 26;
  return { x: Math.round(Math.cos(a) * d), y: Math.round(Math.sin(a) * d - 30), d: (i % 6) * 40, s: 4 + (i % 4) * 2 };
});

/** Sirli quti: bosiladi → silkinadi → qopqoq otilib chiqadi, nurlar va uchqunlar → sovg'a ko'tariladi. Faqat transform/opacity. */
function BoxModal({ node, onClose }: { node: PathNode; onClose: () => void }) {
  const { state, update } = useStore();
  const [stage, setStage] = useState<'idle' | 'shake' | 'open'>('idle');
  const [result, setResult] = useState<WheelPrize | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const open = () => {
    if (stage !== 'idle') return;
    const r = spinWheel(state, node.id, Math.random());
    const fast = !uiMotionAllowed();
    setStage('shake');
    if (navigator.vibrate) navigator.vibrate([10, 60, 10, 60, 10]);
    timers.current.push(
      window.setTimeout(() => {
        update(() => r.state);
        setResult(r.prize);
        setStage('open');
        playSfx('chest', state.settings.sound);
        if (navigator.vibrate) navigator.vibrate([25, 40, 40]);
      }, fast ? 30 : 750),
    );
  };

  return createPortal(
    <div className={`box-full bx-${stage}`} role="dialog" aria-modal="true" aria-label="Sirli quti" onClick={() => (result ? onClose() : open())}>
      <span className="box-dust" aria-hidden="true">
        {DUST.map((d, k) => (
          <i key={k} style={{ left: `${d.x}%`, top: `${d.y}%`, width: d.s, height: d.s, animationDelay: `${d.d}s`, animationDuration: `${d.t}s` }} />
        ))}
      </span>
      <button type="button" className="box-x" onClick={(e) => { e.stopPropagation(); if (stage !== 'shake') onClose(); }} aria-label="Yopish">
        <Ic name="close" size={20} />
      </button>
      <small className="box-kicker">{result ? 'BONUS OCHILDI' : stage === 'idle' ? 'OCHISH UCHUN BOSING' : 'OCHILMOQDA…'}</small>
      <div className="box-stage">
        <span className="box-rays" aria-hidden="true" />
        <span className="box-glow" aria-hidden="true" />
        <span className="box-sparks" aria-hidden="true">
          {SPARKS.map((p, k) => (
            <i key={k} style={{ ['--x' as string]: `${p.x * 1.4}px`, ['--y' as string]: `${p.y * 1.4}px`, ['--d' as string]: `${p.d}ms`, width: p.s, height: p.s }} />
          ))}
        </span>
        {result && <span className="box-prize">{PRIZE_FACE[result.kind].icon}</span>}
        <GoldBox />
      </div>
      <div className="box-foot">
        {result ? (
          <>
            <b className="box-prize-text">{prizeText(result)}</b>
            <button type="button" className="btn btn-primary btn-lg" onClick={(e) => { e.stopPropagation(); onClose(); }}>
              감사합니다!
            </button>
          </>
        ) : (
          <p>Ichida — Hori, baliqcha, 2x XP yoki seriya soyaboni.</p>
        )}
      </div>
    </div>,
    document.body,
  );
}

function GuideModal({ unit, onClose }: { unit: Unit; onClose: () => void }) {
  const vocab = unit.lessons.flatMap((l) => l.words);
  const [wordSheet, setWordSheet] = useState<number | null>(null);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="sheet guide" onClick={(e) => e.stopPropagation()} style={{ ['--unit' as string]: unit.color }}>
        <div className="guide-head">
          <h3><Ic name="book" size={22} /> {unit.title}: qo'llanma</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Yopish">
            <Ic name="close" size={18} />
          </button>
        </div>
        <div className="guide-body">
          <div className="guide-hori"><Mascot emotion="teaching" size={128} /></div>
          {unit.guide.map((g) => (
            <div key={g.title} className="guide-card">
              <h4>{g.title}</h4>
              <p>{g.text}</p>
              {g.examples && (
                <ul>
                  {g.examples.map(([fr, uz]) => (
                    <li key={fr}>
                      <button type="button" className="ex-fr" onClick={() => speak(fr)}>
                        <Ic name="speaker" size={16} /> {fr}
                      </button>
                      <span>{uz}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          <h4 className="vocab-h">Lug'at</h4>
          <div className="vocab-grid">
            {vocab.map((w, i) => (
                <button key={w.fr + w.uz} type="button" className="vocab" onClick={() => { speak(w.fr); setWordSheet(i); }}>
                  <b>{w.fr}</b>
                  <small>{w.uz}</small>
                </button>
              ))}
          </div>
          {wordSheet != null && vocab[wordSheet] && (
            <FlipSheet
              list={vocab.map((w) => ({ word: w.fr, uz: w.uz, tag: "Lug'at" }))}
              index={wordSheet}
              onIndex={(i) => { setWordSheet(i); speak(vocab[i].fr); }}
              onClose={() => setWordSheet(null)}
              say={(t) => speak(t)}
              lang="ko"
            />
          )}
        </div>
      </div>
    </div>
  );
}
