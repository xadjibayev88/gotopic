// Lavhalar va kitoblar uchun umumiy o'qish qismlari: gaplar (so'zni bosib tarjima, tinglash, AI izohi), so'z paneli va mini test.
// Uslub: design/study.css.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { onSpeechProgress, playSfx, speak, speakQueue, stopSpeaking } from '../engine/audio';
import { flyCoins, flyXp } from '../engine/fly';
import { grantOnce, saveWord } from '../engine/game';
import { haptic } from '../engine/haptic';
import { handTutor } from '../engine/tutor-handoff';
import { bare, makeQuiz, PASS, type Ask, type Level, type StudyLine, type Vocab } from '../shared/study';
import { useStore } from '../state/store';
import { Confetti } from './Confetti';
import { Bar, firstHangul, Jamo } from './gt';
import { CoinIcon } from './TopBarIcons';
import { Ic } from './Icons';
import { Pal } from './pal/Pal';
import { palMood } from './pal/pal-store';
import { ON_CORRECT, ON_WRONG, pick as pickMood } from '../hori/names';

export const LevelTag = ({ level }: { level: Level }) => <span className="st-level" data-no-i18n>{level}</span>;

export function FavButton({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`gt-ibtn st-fav ${on ? 'on' : ''}`} aria-pressed={on} aria-label="Sevimlilarga qo'shish" onClick={() => { haptic(); onClick(); }}>
      <Ic name="heart" size={22} />
    </button>
  );
}

export const Skeleton = ({ grid }: { grid?: boolean }) => (
  <div className={grid ? 'st-grid gt-skel st-skel' : 'gt-words gt-skel'} aria-busy="true" aria-label="Yuklanmoqda">{[0, 1, 2, 3].map((i) => <span key={i} />)}</div>
);

/** So'z paneli: pastdan chiqadi, tinglash va lug'atga saqlash. */
function WordPanel({ word, onClose }: { word: Vocab; onClose: () => void }) {
  const { state, update } = useStore();
  const saved = state.customWords.some((w) => w.fr === word.ko);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    // Pastki menyu hashchange chiqarmaydi: panel yangi sahifa ustida qolib ketardi.
    window.addEventListener('hashchange', onClose);
    window.addEventListener('tab:change', onClose);
    return () => {
      window.removeEventListener('keydown', k);
      window.removeEventListener('hashchange', onClose);
      window.removeEventListener('tab:change', onClose);
    };
  }, [onClose]);
  return createPortal(
    <div className="st-word" role="dialog" aria-label={word.ko}>
      <button type="button" className="gt-ibtn" aria-label="Tinglash" onClick={() => speak(word.ko, state.settings.ttsRate)}><Ic name="speaker" size={22} /></button>
      <span className="gt-grow" data-no-i18n><b lang="ko">{word.ko}</b><small>{word.uz}</small></span>
      <button type="button" className={`gt-btn sm ${saved ? 'soft' : 'main'}`} disabled={saved} onClick={() => { haptic('success'); update((s) => saveWord(s, word.ko, word.uz)); }}>{saved ? 'Saqlangan' : 'Saqlash'}</button>
      <button type="button" className="gt-ibtn" aria-label="Yopish" onClick={onClose}><Ic name="close" size={20} /></button>
    </div>,
    document.body,
  );
}

/** So'zlar ro'yxati: bosilsa o'qiladi, tugma lug'atga saqlaydi. */
export function WordList({ words }: { words: Vocab[] }) {
  const { state, update } = useStore();
  const saved = useMemo(() => new Set(state.customWords.map((w) => w.fr)), [state.customWords]);
  return (
    <div className="gt-words" data-no-i18n>
      {words.map((w, i) => (
        <div key={w.ko} className="gt-word" role="button" tabIndex={0} onClick={() => speak(w.ko, state.settings.ttsRate)}>
          <Jamo size={42} shape={i % 2 ? 'circle' : 'square'}>{firstHangul(w.ko)}</Jamo>
          <span className="gt-grow"><b lang="ko">{w.ko}</b><small>{w.uz}</small></span>
          <button type="button" className={`gt-ibtn ${saved.has(w.ko) ? 'on' : ''}`} disabled={saved.has(w.ko)} aria-label="Lug'atga saqlash" onClick={(e) => { e.stopPropagation(); haptic('success'); update((s) => saveWord(s, w.ko, w.uz)); }}><Ic name={saved.has(w.ko) ? 'check' : 'book'} size={20} /></button>
        </div>
      ))}
    </div>
  );
}

type LinesProps = {
  lines: StudyLine[];
  heard?: number[];
  onHeard?: (i: number) => void;
  mark?: number;
  onMark?: (i: number) => void;
  /** AI izohi uchun qisqa kontekst. */
  about: string;
};

/** Gaplar ro'yxati. O'qilayotgan gap va so'z ajralib turadi. */
export function StudyLines({ lines, heard = [], onHeard, mark, onMark, about }: LinesProps) {
  const { state } = useStore();
  const [uz, setUz] = useState(true);
  const [word, setWord] = useState<Vocab | null>(null);
  const [base, setBase] = useState<number | null>(null); // navbat qaysi gapdan boshlangan
  const [now, setNow] = useState<{ line: number; frac: number } | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const close = useCallback(() => setWord(null), []);

  useEffect(() => {
    if (base === null) return;
    return onSpeechProgress((p) => {
      if (!p) { setBase(null); setNow(null); return; }
      setNow({ line: base + p.part, frac: p.frac });
    });
  }, [base]);
  useEffect(() => { if (now) onHeard?.(now.line); }, [now?.line]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => stopSpeaking, []);

  const play = (from: number, all: boolean) => {
    if (base !== null && (all || now?.line === from)) { stopSpeaking(); setBase(null); setNow(null); return; }
    stopSpeaking(); // boshqa joydagi ovoz (masalan, bob filmi) to'xtaydi
    setBase(from);
    onHeard?.(from);
    speakQueue(all ? lines.map((l) => l.ko) : [lines[from].ko], state.settings.ttsRate);
  };

  return (
    <div className="st-lines">
      <div className="st-tools">
        <button type="button" className="gt-btn soft sm" onClick={() => play(0, true)}><Ic name={base !== null ? 'close' : 'play'} size={18} /> {base !== null ? "To'xtatish" : 'Hammasini tinglash'}</button>
        <button type="button" className={`gt-btn sm ${uz ? 'soft' : 'text'}`} aria-pressed={uz} onClick={() => { haptic(); setUz(!uz); }}>{uz && <Ic name="check" size={18} />} Tarjima</button>
      </div>
      {lines.map((l, i) => {
        const toks = l.ko.split(/\s+/);
        const at = now?.line === i ? Math.min(toks.length - 1, Math.floor(now.frac * toks.length)) : -1;
        return (
          <article key={i} id={`line-${i}`} className={`st-line ${at >= 0 ? 'now' : ''} ${mark === i ? 'marked' : ''}`}>
            <button type="button" className={`gt-ibtn st-play ${heard.includes(i) ? 'on' : ''}`} aria-label="Gapni tinglash" onClick={() => play(i, false)}><Ic name={at >= 0 ? 'mute' : 'speaker'} size={20} /></button>
            <div className="st-text">
              <p lang="ko" data-no-i18n>
                {toks.map((t, k) => (
                  <button key={k} type="button" className={`st-tok ${k === at ? 'on' : ''} ${word?.ko === bare(t) ? 'sel' : ''}`} onClick={() => { haptic(); setWord({ ko: bare(t), uz: l.words[k] }); }}>{t}</button>
                ))}
              </p>
              {uz && <p className="st-uz" data-no-i18n>{l.uz}</p>}
              {open === i && (
                <div className="st-more">
                  <ul data-no-i18n>{toks.map((t, k) => <li key={k}><b lang="ko">{bare(t)}</b> {l.words[k]}</li>)}</ul>
                  <button type="button" className="gt-btn soft sm" onClick={() => handTutor({ mode: 'text', scenario: 'grammar', text: `«${l.ko}» — shu gapni tushuntirib bering: grammatikasi, har bir so'zning vazifasi va qachon ishlatiladi. (${about})` })}><Ic name="chat" size={18} /> AI tushuntirsin</button>
                </div>
              )}
              <div className="st-acts">
                <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>So'zma-so'z</button>
                {onMark && <button type="button" aria-pressed={mark === i} onClick={() => { haptic(); onMark(i); }}>{mark === i ? "Xatcho'p qo'yilgan" : "Xatcho'p"}</button>}
              </div>
            </div>
          </article>
        );
      })}
      {word && <WordPanel word={word} onClose={close} />}
    </div>
  );
}

/** Eshitish savoli: gap o'qiladi; eshita olmagan odam matnni ochishi mumkin. */
function Listen({ ko, open }: { ko: string; open: boolean }) {
  const { state } = useStore();
  const [show, setShow] = useState(false);
  useEffect(() => { speak(ko, state.settings.ttsRate); return stopSpeaking; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="st-hear">
      <button type="button" className="gt-ibtn" aria-label="Tinglash" onClick={() => speak(ko, state.settings.ttsRate)}><Ic name="speaker" size={30} /></button>
      {show || open ? <p className="st-qko" lang="ko" data-no-i18n>{ko}</p> : <button type="button" className="gt-btn text sm" onClick={() => setShow(true)}>Matnni ko'rsatish</button>}
    </div>
  );
}

/** Gap tuzish: bo'lak bosilsa gapga qo'shiladi, gapdagisi bosilsa qaytadi. */
function Build({ tiles, answer, pick, onDone }: { tiles: string[]; answer: string; pick: string | null; onDone: (s: string, el: Element) => void }) {
  const [put, setPut] = useState<number[]>([]);
  const ok = pick === answer;
  return (
    <div className="st-build">
      <div className={`st-slot ${pick ? (ok ? 'ok' : 'bad') : ''}`} lang="ko" data-no-i18n>
        {put.map((i) => <button key={i} type="button" className="st-tile" disabled={!!pick} onClick={() => { haptic(); setPut(put.filter((x) => x !== i)); }}>{tiles[i]}</button>)}
      </div>
      {pick ? !ok && <p className="st-right"><span>To'g'ri javob</span> <b lang="ko" data-no-i18n>{answer}</b></p> : (
        <>
          <div className="st-bank" lang="ko" data-no-i18n>
            {tiles.map((t, i) => <button key={i} type="button" className="st-tile" disabled={put.includes(i)} onClick={() => { haptic(); setPut([...put, i]); }}>{t}</button>)}
          </div>
          <button type="button" className="gt-btn main lg" disabled={put.length < tiles.length} onClick={(e) => onDone(put.map((i) => tiles[i]).join(' '), e.currentTarget)}>Tekshirish</button>
        </>
      )}
    </div>
  );
}

/** Mini test. O'tilganda mukofot faqat bir marta beriladi (`rewardKey`). */
export function MiniQuiz({ lines, words, ask, rewardKey, xp, gems, onPass, next }: { lines: StudyLine[]; words: Vocab[]; ask?: Ask[]; rewardKey: string; xp: number; gems: number; onPass: (score: number) => void; next?: { label: string; go: () => void } }) {
  const { state, update } = useStore();
  const [round, setRound] = useState(0);
  const qs = useMemo(() => makeQuiz(lines, words, ask), [lines, words, ask, round]);
  const [at, setAt] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const [good, setGood] = useState(0);
  const [end, setEnd] = useState<{ pass: boolean; paid: boolean } | null>(null);
  const q = qs[at];

  const choose = (o: string, el: Element) => {
    if (pick) return;
    const ok = o === q.answer;
    setPick(o);
    if (ok) setGood((n) => n + 1);
    haptic(ok ? 'light' : 'error');
    playSfx(ok ? 'correct' : 'wrong', state.settings.sound);
    palMood(ok ? pickMood(ON_CORRECT) : pickMood(ON_WRONG), 1800);
    if (at < qs.length - 1) return;
    const score = (good + (ok ? 1 : 0)) / qs.length;
    const pass = score >= PASS;
    const paid = pass && !state.once?.[rewardKey];
    window.setTimeout(() => {
      setEnd({ pass, paid });
      palMood(pass ? 'victory' : 'encouraging', 3000);
      if (!pass) return;
      haptic('success');
      if (paid) {
        flyXp(xp, el.closest('.st-quiz') ?? el);
        flyCoins(gems, el.closest('.st-quiz') ?? el);
        update((s) => grantOnce(s, rewardKey, xp, gems).state);
      }
      onPass(score);
    }, !ok && q.kind === 'build' ? 2200 : 900); // to'g'ri gapni o'qib olishga vaqt
  };
  const again = () => { setRound((r) => r + 1); setAt(0); setPick(null); setGood(0); setEnd(null); };

  if (!q) return null;
  if (end) return (
    <section className="gt-card gt-night st-quiz st-end">
      {end.pass && <Confetti count={60} />}
      <Pal kind="cat" size={140} mood={end.pass ? 'victory' : 'secondChance'} />
      <h2>{end.pass ? 'Test topshirildi!' : "Yana bir urinib ko'ramiz"}</h2>
      <p>{`${good} / ${qs.length} to'g'ri`}</p>
      {end.pass && <p className="st-paid">{end.paid ? <span className="gt-pill gold" data-no-i18n>{`+${xp} XP`} <CoinIcon /> {`+${gems}`}</span> : 'Mukofot avval olingan'}</p>}
      <div className="st-endbtns">
        {end.pass && next && <button type="button" className="gt-btn main lg" onClick={next.go}>{next.label}</button>}
        <button type="button" className={`gt-btn ${end.pass && next ? 'soft' : 'main'} lg`} onClick={again}>Qayta ishlash</button>
      </div>
    </section>
  );
  return (
    <section className="gt-card st-quiz">
      <div className="st-qhead"><Bar value={(at + (pick ? 1 : 0)) / qs.length} /><small data-no-i18n>{`${at + 1}/${qs.length}`}</small></div>
      <div className="gt-swap" key={`${round}-${at}`}>
        <h3>{q.ask}</h3>
        {q.uz && <p className="st-quz" data-no-i18n>{q.uz}</p>}
        {q.ko && (q.kind === 'listen' ? <Listen ko={q.ko} open={!!pick} /> : <p className="st-qko" lang="ko" data-no-i18n>{q.ko}</p>)}
        {q.kind === 'build' ? <Build tiles={q.options} answer={q.answer} pick={pick} onDone={choose} /> : <div className="st-opts" data-no-i18n>
          {q.options.map((o) => (
            <button key={o} type="button" lang={q.koOptions ? 'ko' : undefined} disabled={!!pick} className={`st-opt ${pick ? (o === q.answer ? 'ok' : o === pick ? 'bad' : '') : ''}`} onClick={(e) => choose(o, e.currentTarget)}>{o}</button>
          ))}
        </div>}
      </div>
      {pick && at < qs.length - 1 && <button type="button" className="gt-btn main lg" onClick={() => { setPick(null); setAt(at + 1); }}>Keyingisi</button>}
    </section>
  );
}
