// TOPIK mashqlari: grammatika (186 ta, kategoriyalar bo'yicha), o'qish va tinglash (matn + savollar).
// To'g'ri javob — +2 XP (turnir, seriya va kunlik maqsadga qo'shiladi). Rasmiy TOPIK savollari emas.
import { mascot } from '../mascot/controller';
import { useEffect, useMemo, useState } from 'react';
import { freeScroll, useScrollTopOn } from '../engine/scrollTop';
import { GRAM_CATS, GRAMMAR, LISTENING, READING, type GramItemX as GramItem, type TopikTextX as TopikText } from '../data/topikAll';
import { Glossed } from '../components/Glossed';
import { useStore } from '../state/store';
import { grantXp } from '../engine/game';
import { onSpeechProgress, playSfx, speakQueue, stopSpeaking, ttsSupported, type SpeechProgress } from '../engine/audio';
import { Ic, type IconName } from '../components/Icons';
import { Bar, Chevron, Head, Jamo, Seg } from '../components/gt';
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

const TABS: readonly (readonly [Tab, string, IconName])[] = [
  ['gram', 'Grammatika', 'letters'],
  ['read', "O'qish", 'book'],
  ['listen', 'Tinglash', 'headphones'],
];

export function Topik() {
  const [tab, setTab] = useState<Tab>(readTab);
  // Sahifa xotirada qoladi: «O'qish» havolasi bilan qayta kirilganda ham to'g'ri bo'lim ochiladi.
  useEffect(() => {
    const on = () => {
      if (/^#\/topik\?.*tab=/.test(location.hash)) setTab(readTab());
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const at = TABS.findIndex(([id]) => id === tab);
  return (
    <div className="page gt-page gt-stagger gt-topik">
      <Head art="shield" title="TOPIK mashqlari" sub="Grammatika, o'qish va tinglash — har to'g'ri javob +2 XP" />
      <Seg role="tablist" at={at}>
        {TABS.map(([id, label, icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => (stopSpeaking(), setTab(id))}>
            <Ic name={icon} size={18} /> {label}
          </button>
        ))}
      </Seg>
      <div key={tab} className="gt-swap">
        {tab === 'gram' && <Grammar />}
        {tab === 'read' && <Texts items={READING} listen={false} />}
        {tab === 'listen' && <Texts items={LISTENING} listen />}
      </div>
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
    <div className="gq-q">
      <div className="gt-q-top">
        <Bar value={(index + (picked ? 1 : 0)) / total} label={`${index + 1} / ${total}`} />
        <small>{index + 1}/{total}</small>
      </div>
      <div className="gq-prompt">{prompt}</div>
      <div className="gq-options">
        {opts.map((o, n) => (
          <button
            key={o}
            type="button"
            className={`gq-opt ${picked ? (o === answer ? 'right' : o === picked ? 'wrong' : 'dim') : ''}`}
            disabled={!!picked}
            onClick={() => {
              setPicked(o);
              playSfx(o === answer ? 'correct' : 'wrong', state.settings.sound);
              mascot.emit(o === answer ? 'correct' : 'wrong');
            }}
          >
            <i aria-hidden="true">{picked && o === answer ? <Ic name="check" size={16} /> : picked === o ? <Ic name="close" size={16} /> : '①②③④⑤⑥'[n]}</i>
            <span>{o}</span>
          </button>
        ))}
      </div>
      {picked && (
        <div className={`gq-feedback ${ok ? 'ok' : 'bad'}`}>
          <b>{ok ? `To'g'ri! +${XP_PER} XP` : `To'g'ri javob: ${answer}`}</b>
          {why && <p>{why}</p>}
          <span className="gq-hori"><Mascot size={104} talks="left" /></span>
          <button type="button" className="gt-btn main lg" onClick={() => onDone(ok)}>
            Davom etish
          </button>
        </div>
      )}
    </div>
  );
}

function Summary({ right, total, onAgain, onBack }: { right: number; total: number; onAgain: () => void; onBack: () => void }) {
  useEffect(() => { mascot.emit(right / total >= 0.7 ? 'testPassed' : 'testFailed', { quiet: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="gq-summary">
      <Mascot emotion={right / total >= 0.7 ? 'victory' : 'motivation'} size={150} />
      <h2>{`${right} / ${total} to'g'ri`}</h2>
      <p className="muted">{right / total >= 0.7 ? "Zo'r natija! TOPIKga bir qadam yaqinlashdingiz." : "Yaxshi boshlanish — yana bir marta urinib ko'ring."}</p>
      <b className="gq-xp">{`+${right * XP_PER} XP`}</b>
      <button type="button" className="gt-btn main lg" onClick={onAgain}>
        Yana mashq qilish
      </button>
      <button type="button" className="gt-btn text" onClick={onBack}>
        Ro'yxatga qaytish
      </button>
    </div>
  );
}

// Kategoriya belgisi — Hangul'ning birinchi undoshlari.
const CAT_JAMO = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅎ'];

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
      <div className="gq-cats">
        {['Hammasi', ...GRAM_CATS].map((c, ci) => {
          const n = c === 'Hammasi' ? GRAMMAR.length : GRAMMAR.filter((g) => g.cat === c).length;
          return (
            <button key={c} type="button" className={`gq-cat ${c === 'Hammasi' ? 'all' : ''}`} onClick={() => start(c)}>
              <Jamo size={44} shape={ci % 2 ? 'circle' : 'square'} tone={ci ? 'soft' : 'glass'}>{CAT_JAMO[ci % CAT_JAMO.length]}</Jamo>
              <span className="gt-grow">
                <b>{c}</b>
                <small>{`${n} ta savol`}</small>
              </span>
              <Chevron />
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
    <button type="button" className="back-pill gt-back" onClick={() => setCat(null)}>
      <BackIc /> Ro'yxatga qaytish
    </button>
    <Question
      key={`${cat}-${i}`}
      index={i}
      total={set.length}
      prompt={
        <>
          <p className="gq-sentence" lang="ko">
            <Glossed text={before} words={g.words} />
            <span className="gq-blank">{'＿＿'}</span>
            <Glossed text={after ?? ''} words={g.words} />
          </p>
          {g.words && <small className="gq-hint">So'zni bosing — tarjimasi chiqadi</small>}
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
    const el = document.querySelector('.gq-sen.gq-now');
    freeScroll();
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
      <div className="gq-cats">
        {items.map((t, n) => (
          <button
            key={t.title}
            type="button"
            className="gq-cat"
            onClick={() => {
              setOpen(n);
              setQi(-1);
              setRight(0);
              setShowText(!listen);
              setShowUz(false);
            }}
          >
            <span className={`gt-ico ${listen ? 'pink' : ''}`}><Ic name={listen ? 'headphones' : 'book'} size={22} /></span>
            <span className="gt-grow">
              <b>{t.title}</b>
              <small>{`${t.qs.length} ta savol · ${listen ? 'dialog' : 'matn'}`}</small>
            </span>
            <Chevron />
          </button>
        ))}
      </div>
    );
  }
  const t = items[open];
  if (qi >= t.qs.length) return <Summary right={right} total={t.qs.length} onAgain={() => (setQi(-1), setRight(0))} onBack={close} />;
  return (
    <div className="gq-text">
      <button type="button" className="back-pill gt-back" onClick={close}>
        <BackIc /> Ro'yxatga qaytish
      </button>
      <div className="gq-card">
        <div className="gq-card-head">
          <h3>{t.title}</h3>
          {ttsSupported() && (
            <button type="button" className={`gq-play ${now ? 'is-on' : ''}`} onClick={play} aria-label={now ? "To'xtatish" : 'Tinglash'}>
              <Ic name={now ? 'close' : listen ? 'headphones' : 'speaker'} size={20} /> {now ? "To'xtatish" : listen ? 'Tinglash' : "O'qib berish"}
            </button>
          )}
        </div>
        {showText ? (
          <div className={`gq-lines ${now ? 'is-reading' : ''}`} lang="ko">
            {t.lines.map((l, k) => (
              <p key={k} className={t.lines.length > 1 ? `who-${l.who}` : ''}>
                {t.lines.length > 1 && <span className="gq-who">{l.who ? 'B' : 'A'}</span>}
                {(segs[k] ?? [l.ko]).map((sen, j) => {
                  const idx = (offsets[k] ?? 0) + j;
                  const on = now?.part === idx;
                  const nw = sen.trim().split(/\s+/).length;
                  const active = on ? Math.min(nw - 1, Math.floor((now?.frac ?? 0) * nw)) : undefined;
                  return (
                    <span key={j} className={`gq-sen ${on ? 'gq-now' : ''} ${now && idx < now.part ? 'gq-done' : ''}`}>
                      <Glossed text={sen} words={t.words} active={active} />{' '}
                    </span>
                  );
                })}
              </p>
            ))}
          </div>
        ) : (
          <button type="button" className="gt-btn soft" onClick={() => setShowText(true)}>
            Matnni ko'rsatish
          </button>
        )}
        {showText && (
          <button type="button" className="gt-btn text" onClick={() => setShowUz((v) => !v)}>
            {showUz ? 'Tarjimani yashirish' : "O'zbekcha tarjima"}
          </button>
        )}
        {showUz && <p className="gq-uz">{t.uz}</p>}
      </div>
      {qi < 0 ? (
        <button type="button" className="gt-btn main lg" onClick={() => setQi(0)}>
          Savollarga o'tish
        </button>
      ) : (
        <Question
          key={`${open}-${qi}`}
          index={qi}
          total={t.qs.length}
          prompt={<p className="gq-sentence">{t.qs[qi].q}</p>}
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
      <button type="button" className="gt-btn text" onClick={close}>
        Ro'yxatga qaytish
      </button>
    </div>
  );
}
