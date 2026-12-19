// TOPIK mashqlari: grammatika (186 ta, kategoriyalar bo'yicha), o'qish va tinglash (matn + savollar).
// To'g'ri javob — +2 XP (turnir, seriya va kunlik maqsadga qo'shiladi). Rasmiy TOPIK savollari emas.
import { useEffect, useMemo, useState } from 'react';
import { useScrollTopOn } from '../engine/scrollTop';
import { GRAM_CATS, GRAMMAR, LISTENING, READING, type GramItemX as GramItem, type TopikTextX as TopikText } from '../data/topikAll';
import { Glossed } from '../components/Glossed';
import { useStore } from '../state/store';
import { grantXp } from '../engine/game';
import { onSpeechProgress, playSfx, speakQueue, stopSpeaking, ttsSupported, type SpeechProgress } from '../engine/audio';
import { Ic } from '../components/Icons';
import { Mascot } from '../components/Mascot';
import { reducedMotion } from '../engine/reduce-motion';

type Tab = 'gram' | 'read' | 'listen';
const BackIc = () => (
  <span className="back-pill-ic" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
  </span>
);
const XP_PER = 2;

function shuffle<T>(a: readonly T[]): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

function readTab(): Tab {
  const t = new URLSearchParams(location.hash.split('?')[1] ?? '').get('tab');
  return t === 'read' || t === 'listen' ? t : 'gram';
}

export function Topik() {
  const [tab, setTab] = useState<Tab>(readTab);
  return (
    <div className="page topik">
      <header className="tp-head">
        <div>
          <h1 className="page-title">TOPIK mashqlari</h1>
          <p className="muted">Grammatika, o'qish va tinglash — har to'g'ri javob +2 XP</p>
        </div>
        <span className="tp-badge" aria-hidden="true">
          T
        </span>
      </header>
      <div className="seg tp-seg" role="tablist">
        {(
          [
            ['gram', 'Grammatika'],
            ['read', "O'qish"],
            ['listen', 'Tinglash'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => (stopSpeaking(), setTab(id))}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'gram' && <Grammar />}
      {tab === 'read' && <Texts items={READING} listen={false} />}
      {tab === 'listen' && <Texts items={LISTENING} listen />}
    </div>
  );
}

/** Bitta savol: variantlar aralashtiriladi; javobdan keyin to'g'ri variant yashil, xato — qizil. */
function Question({ prompt, options, answer, why, onDone, index, total }: { prompt: React.ReactNode; options: string[]; answer: string; why?: string; onDone: (ok: boolean) => void; index: number; total: number }) {
  const { state } = useStore();
  const opts = useMemo(() => shuffle(options), [options]);
  const [picked, setPicked] = useState<string | null>(null);
  useScrollTopOn(picked);
  const ok = picked === answer;
  return (
    <div className="tp-q">
      <div className="tp-progress" aria-label={`${index + 1} / ${total}`}>
        <span style={{ width: `${((index + (picked ? 1 : 0)) / total) * 100}%` }} />
      </div>
      <div className="tp-prompt">{prompt}</div>
      <div className="tp-options">
        {opts.map((o) => (
          <button
            key={o}
            type="button"
            className={`tp-opt ${picked ? (o === answer ? 'right' : o === picked ? 'wrong' : 'dim') : ''}`}
            disabled={!!picked}
            onClick={() => {
              setPicked(o);
              playSfx(o === answer ? 'correct' : 'wrong', state.settings.sound);
            }}
          >
            {o}
          </button>
        ))}
      </div>
      {picked && (
        <div className={`tp-feedback ${ok ? 'ok' : 'bad'}`}>
          <b>{ok ? `To'g'ri! +${XP_PER} XP` : `To'g'ri javob: ${answer}`}</b>
          {why && <p>{why}</p>}
          <button type="button" className="btn btn-primary btn-lg" onClick={() => onDone(ok)}>
            Davom etish
          </button>
        </div>
      )}
    </div>
  );
}

function Summary({ right, total, onAgain, onBack }: { right: number; total: number; onAgain: () => void; onBack: () => void }) {
  return (
    <div className="tp-summary">
      <Mascot mood={right / total >= 0.7 ? 'cheer' : 'happy'} size={120} />
      <h2>{`${right} / ${total} to'g'ri`}</h2>
      <p className="muted">{right / total >= 0.7 ? "Zo'r natija! TOPIKga bir qadam yaqinlashdingiz." : "Yaxshi boshlanish — yana bir marta urinib ko'ring."}</p>
      <b className="tp-xp">{`+${right * XP_PER} XP`}</b>
      <button type="button" className="btn btn-primary btn-lg" onClick={onAgain}>
        Yana mashq qilish
      </button>
      <button type="button" className="btn btn-text" onClick={onBack}>
        Ro'yxatga qaytish
      </button>
    </div>
  );
}

function Grammar() {
  const { update } = useStore();
  const [cat, setCat] = useState<string | null>(null);
  useScrollTopOn(cat);
  const [set, setSet] = useState<GramItem[]>([]);
  const [i, setI] = useState(0);
  const [right, setRight] = useState(0);
  const start = (c: string) => {
    setCat(c);
    setSet(shuffle(c === 'Hammasi' ? GRAMMAR : GRAMMAR.filter((g) => g.cat === c)).slice(0, 10));
    setI(0);
    setRight(0);
  };
  if (!cat) {
    return (
      <div className="tp-cats">
        {['Hammasi', ...GRAM_CATS].map((c) => {
          const n = c === 'Hammasi' ? GRAMMAR.length : GRAMMAR.filter((g) => g.cat === c).length;
          return (
            <button key={c} type="button" className="tp-cat" onClick={() => start(c)}>
              <b>{c}</b>
              <small>{`${n} ta savol`}</small>
              <Ic name="arrow" size={18} />
            </button>
          );
        })}
      </div>
    );
  }
  if (i >= set.length) return <Summary right={right} total={set.length} onAgain={() => start(cat)} onBack={() => setCat(null)} />;
  const g = set[i];
  const [before, after] = g.q.split('___');
  return (
    <>
    <button type="button" className="back-pill tp-back" onClick={() => setCat(null)}>
      <BackIc /> Ro'yxatga qaytish
    </button>
    <Question
      key={`${cat}-${i}`}
      index={i}
      total={set.length}
      prompt={
        <>
          <p className="tp-sentence" lang="ko">
            <Glossed text={before} words={g.words} />
            <span className="tp-blank">{'＿＿'}</span>
            <Glossed text={after ?? ''} words={g.words} />
          </p>
          {g.words && <small className="tp-hint">👆 So'zni bosing — tarjimasi chiqadi</small>}
        </>
      }
      options={g.options}
      answer={g.a}
      why={g.uz ? `${g.why} Tarjima: «${g.uz}»` : g.why}
      onDone={(ok) => {
        if (ok) {
          setRight((r) => r + 1);
          update((s) => grantXp(s, XP_PER));
        }
        setI((x) => x + 1);
      }}
    />
    </>
  );
}

/** Matnni gaplarga ajratadi (. ! ? va koreyscha tugashlar) — har gap alohida o'qiladi va yoritiladi. */
function splitSentences(text: string): string[] {
  const out = (text.match(/[^.!?。…]+[.!?。…]*["'”’)]*\s*/g) ?? [text]).map((x) => x.trim()).filter(Boolean);
  return out.length ? out : [text];
}

function Texts({ items, listen }: { items: TopikText[]; listen: boolean }) {
  const { state, update } = useStore();
  const [open, setOpen] = useState<number | null>(null);
  useScrollTopOn(open);
  const [qi, setQi] = useState(-1);
  const [right, setRight] = useState(0);
  const [showText, setShowText] = useState(!listen);
  const [showUz, setShowUz] = useState(false);

  // O'qib berish gapma-gap: har gap alohida o'qiladi, o'qilayotgan gap va so'z yoritiladi, ekran unga ergashadi.
  const [now, setNow] = useState<SpeechProgress>(null);
  useEffect(() => onSpeechProgress(setNow), []);
  const segs = useMemo(() => (open === null ? [] : items[open].lines.map((l) => splitSentences(l.ko))), [open, items]);
  const offsets = useMemo(() => segs.reduce<number[]>((a, _s, i) => [...a, i ? a[i - 1] + segs[i - 1].length : 0], []), [segs]);
  const play = () => {
    if (!ttsSupported()) return;
    if (now) { stopSpeaking(); setNow(null); return; }
    setShowText(true);
    setNow({ part: 0, frac: 0 });
    speakQueue(segs.flat(), 0.9 * state.settings.ttsRate);
  };
  useEffect(() => {
    if (!now) return;
    const el = document.querySelector('.tp-sen.tp-now');
    if (el) el.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [now?.part]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stopSpeaking(), []);
  const close = () => {
    stopSpeaking();
    setNow(null);
    setOpen(null);
  };

  if (open === null) {
    return (
      <div className="tp-cats">
        {items.map((t, n) => (
          <button
            key={t.title}
            type="button"
            className="tp-cat"
            onClick={() => {
              setOpen(n);
              setQi(-1);
              setRight(0);
              setShowText(!listen);
              setShowUz(false);
            }}
          >
            <b>{t.title}</b>
            <small>{`${t.qs.length} ta savol · ${listen ? 'dialog' : 'matn'}`}</small>
            <Ic name={listen ? 'headphones' : 'book'} size={18} />
          </button>
        ))}
      </div>
    );
  }
  const t = items[open];
  if (qi >= t.qs.length) return <Summary right={right} total={t.qs.length} onAgain={() => (setQi(-1), setRight(0))} onBack={close} />;
  return (
    <div className="tp-text">
      <button type="button" className="back-pill tp-back" onClick={close}>
        <BackIc /> Ro'yxatga qaytish
      </button>
      <div className="tp-card">
        <div className="tp-card-head">
          <h3>{t.title}</h3>
          {ttsSupported() && (
            <button type="button" className={`tp-play ${now ? 'is-on' : ''}`} onClick={play} aria-label={now ? "To'xtatish" : 'Tinglash'}>
              <Ic name={now ? 'close' : listen ? 'headphones' : 'speaker'} size={20} /> {now ? "To'xtatish" : listen ? 'Tinglash' : "O'qib berish"}
            </button>
          )}
        </div>
        {showText ? (
          <div className={`tp-lines ${now ? 'is-reading' : ''}`} lang="ko">
            {t.lines.map((l, k) => (
              <p key={k} className={t.lines.length > 1 ? `who-${l.who}` : ''}>
                {t.lines.length > 1 && <span className="tp-who">{l.who ? 'B' : 'A'}</span>}
                {(segs[k] ?? [l.ko]).map((sen, j) => {
                  const idx = (offsets[k] ?? 0) + j;
                  const on = now?.part === idx;
                  const nw = sen.trim().split(/\s+/).length;
                  const active = on ? Math.min(nw - 1, Math.floor((now?.frac ?? 0) * nw)) : undefined;
                  return (
                    <span key={j} className={`tp-sen ${on ? 'tp-now' : ''} ${now && idx < now.part ? 'tp-done' : ''}`}>
                      <Glossed text={sen} words={t.words} active={active} />{' '}
                    </span>
                  );
                })}
              </p>
            ))}
          </div>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={() => setShowText(true)}>
            Matnni ko'rsatish
          </button>
        )}
        {showText && (
          <button type="button" className="btn btn-text tp-uz-btn" onClick={() => setShowUz((v) => !v)}>
            {showUz ? 'Tarjimani yashirish' : "O'zbekcha tarjima"}
          </button>
        )}
        {showUz && <p className="tp-uz">{t.uz}</p>}
      </div>
      {qi < 0 ? (
        <button type="button" className="btn btn-primary btn-lg" onClick={() => setQi(0)}>
          Savollarga o'tish
        </button>
      ) : (
        <Question
          key={`${open}-${qi}`}
          index={qi}
          total={t.qs.length}
          prompt={<p className="tp-sentence">{t.qs[qi].q}</p>}
          options={t.qs[qi].options}
          answer={t.qs[qi].options[0]}
          onDone={(ok) => {
            if (ok) {
              setRight((r) => r + 1);
              update((s) => grantXp(s, XP_PER));
            }
            setQi((x) => x + 1);
          }}
        />
      )}
      <button type="button" className="btn btn-text" onClick={close}>
        Ro'yxatga qaytish
      </button>
    </div>
  );
}
