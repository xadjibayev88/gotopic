// GoTopic yordamchi oynasi: istalgan savolga javob, tarjima, ovozli mashq, dars. Hori suhbat holatiga qarab
// tinglaydi, o'ylaydi, gapiradi va quvonadi. Suhbat qurilmada saqlanadi va har savolda tarix bo'lib boradi.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { playSfx } from '../../engine/audio';
import { askTutor, frenchParts, learnerContext, TutorError } from '../../engine/tutor';
import { handTutor } from '../../engine/tutor-handoff';
import { aiSpeak, stopAiSpeak } from '../../engine/voice/aiSpeak';
import { loadPrefs } from '../../engine/voice/prefs';
import { GotopicMascot } from '../../mascot/GotopicMascot';
import { MascotEmotion as E } from '../../mascot/emotions';
import { useStore } from '../../state/store';
import { Ic, type IconName } from '../Icons';
import { RichText } from '../RichText';
import { historyOf, loadTurns, MAX, parseAnswer, saveTurns, unanswered, type GoId, type Turn } from './turns';
import './assistant.css';

const goTab = (tab: string) => { if (location.hash !== `#/${tab}`) location.hash = `#/${tab}`; };
const GO: Record<GoId, { label: string; run: () => void }> = {
  speak: { label: 'Gapirib mashq qilish', run: () => handTutor({ mode: 'voice' }) },
  tutor: { label: 'Hori bilan dars', run: () => handTutor({ mode: 'text', scenario: 'free' }) },
  learn: { label: 'Darslar', run: () => goTab('learn') },
  practice: { label: 'Mashqlar', run: () => goTab('practice') },
};
type Quick = { id: 'speak' | 'translate' | 'grammar' | 'learn'; label: string; icon: IconName };
const QUICK: Quick[] = [
  { id: 'speak', label: 'Gapirib mashq qilay', icon: 'mic' },
  { id: 'translate', label: 'Iborani tarjima qil', icon: 'globe' },
  { id: 'grammar', label: 'Grammatikani tushuntir', icon: 'book' },
  { id: 'learn', label: 'Darsni davom ettiray', icon: 'target' },
];
const ASKS = ['Koreyaga o‘qishga qanday boriladi?', 'TOPIK 1 ga qanday tayyorlanaman?', 'Menga 5 ta foydali ibora o‘rgat'];

export function AssistantPanel({ hidden, onClose }: { hidden?: boolean; onClose: () => void }) {
  const { state } = useStore();
  const [turns, setTurns] = useState<Turn[]>(loadTurns);
  const [text, setText] = useState('');
  const [stream, setStream] = useState<string | null>(null);
  const [mood, setMood] = useState<E>(E.Greeting);
  const [sure, setSure] = useState(false);
  const busy = stream !== null;
  const abort = useRef<AbortController | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const born = useRef(Date.now());
  const waitConsent = useRef(false);
  const sfx = (k: 'tap' | 'pop' | 'wrong') => playSfx(k, state.settings.sound);

  useEffect(() => { sfx('pop'); return () => { abort.current?.abort(); stopAiSpeak(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => saveTurns(turns), [turns]);
  useEffect(() => {
    const on = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [onClose]);
  useEffect(() => { if (!sure) return; const t = window.setTimeout(() => setSure(false), 3500); return () => clearTimeout(t); }, [sure]);

  // Pastga yopishgan bo'lsa — matn oqqan sari ergashadi; yuqorini o'qiyotganda tortib ketmaydi.
  const pinned = useRef(true);
  const onScroll = () => { const el = log.current; if (el) pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; };
  useLayoutEffect(() => { const el = log.current; if (el && pinned.current && (turns.length || stream !== null)) el.scrollTop = el.scrollHeight; }, [turns, stream]);
  useEffect(() => {
    // Klaviatura ochilib oyna qisqarganda ham oxirgi xabar ko'rinib tursin.
    const el = log.current;
    if (!el) return;
    const ro = new ResizeObserver(() => { if (pinned.current && !el.querySelector('.as-empty')) el.scrollTop = el.scrollHeight; });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => { const el = field.current; if (!el) return; el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 118)}px`; }, [text]);

  const ask = useCallback(async (raw: string, before: Turn[]) => {
    const q = raw.trim();
    if (!q || abort.current) return;
    const ac = new AbortController();
    abort.current = ac;
    waitConsent.current = false;
    pinned.current = true;
    stopAiSpeak();
    setTurns([...before, { role: 'user' as const, text: q, ts: Date.now() }].slice(-MAX));
    setStream('');
    let acc = '';
    const put = (t: Turn) => setTurns((v) => [...v, t].slice(-MAX));
    try {
      await askTutor({ scenario: 'assistant', message: q, history: historyOf(before), context: learnerContext(state), lang: loadPrefs().lang }, (d) => { acc += d; setStream(acc); }, ac.signal);
      if (!parseAnswer(acc).text) throw new Error('Javob kelmadi. Qayta urinib ko‘ring.');
      put({ role: 'bot', text: acc.trim(), ts: Date.now() });
      setMood(E.Happy);
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') {
        // To'xtatilsa, kelgan qismi saqlanadi.
        if (parseAnswer(acc).text) put({ role: 'bot', text: acc.trim(), ts: Date.now() });
        setMood(E.Blinking);
      } else {
        waitConsent.current = e instanceof TutorError && e.code === 'ai_consent_required';
        put({ role: 'bot', ts: Date.now(), error: true, text: waitConsent.current ? 'Javob berishim uchun AI’dan foydalanishga rozilik kerak. Ruxsat bersangiz, savolingizga o‘zim javob beraman.' : e instanceof Error && e.message ? e.message : 'Kutilmagan xato yuz berdi.' });
        setMood(E.Sad);
        sfx('wrong');
      }
    } finally {
      abort.current = null;
      setStream(null);
    }
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const pending = busy ? null : unanswered(turns);
  const retry = () => {
    if (!pending) return;
    const at = turns.map((t) => t.role === 'user' && t.text === pending).lastIndexOf(true);
    void ask(pending, turns.slice(0, at));
  };
  const again = useRef(retry);
  again.current = retry;
  useEffect(() => {
    const on = () => { if (waitConsent.current) again.current(); };
    window.addEventListener('ai-consent-granted', on);
    return () => window.removeEventListener('ai-consent-granted', on);
  }, []);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (busy || !text.trim()) return;
    sfx('tap');
    void ask(text, turns);
    setText('');
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } };
  const leave = (run: () => void) => { sfx('tap'); onClose(); run(); };
  const quick = (id: Quick['id']) => {
    if (id === 'speak') return leave(GO.speak.run);
    if (id === 'grammar') return leave(() => handTutor({ mode: 'text', scenario: 'grammar' }));
    if (id === 'learn') return leave(GO.learn.run);
    sfx('tap');
    setText('Tarjima qil: ');
    window.setTimeout(() => { const f = field.current; f?.focus(); f?.setSelectionRange(f.value.length, f.value.length); }, 30);
  };
  const forget = () => {
    if (!sure) return setSure(true);
    abort.current?.abort();
    setTurns([]);
    setSure(false);
    setMood(E.Greeting);
    sfx('tap');
  };

  const face = busy ? (stream ? E.Speaking : E.Thinking) : mood;
  const status = busy ? (stream ? 'yozmoqda…' : "o'ylayapti…") : turns.length ? 'Suhbatimizni eslab qolaman' : "Koreys tili bo'yicha yordamchingiz";
  const rows = useMemo(() => turns.map((t, i) => <Row key={`${t.ts}-${i}`} turn={t} fresh={t.ts > born.current} last={i === turns.length - 1} onGo={(id) => leave(GO[id].run)} />), [turns]); // eslint-disable-line react-hooks/exhaustive-deps
  const talking = turns.length > 0 || busy;

  if (hidden) return null;
  return (
    <div className="modal-back as-back" onClick={onClose}>
      <section className="sheet as" role="dialog" aria-modal="true" aria-label="GoTopic yordamchi" onClick={(e) => e.stopPropagation()}>
        <header className="as-head">
          <i className="as-grip" aria-hidden="true" />
          <span className="as-hori"><GotopicMascot emotion={face} size={86} interactive showShadow={false} /></span>
          <div className="as-who">
            <b data-no-i18n>GoTopic</b>
            <small className={busy ? 'on' : ''} role="status">{status}</small>
          </div>
          {turns.length > 0 && (
            <button type="button" className={`as-ib ${sure ? 'sure' : ''}`} onClick={forget} aria-label="Suhbat xotirasini tozalash">
              <Ic name="trash" size={19} />{sure && <span>Tozalash</span>}
            </button>
          )}
          <button type="button" className="as-ib" onClick={onClose} aria-label="Yopish"><Ic name="close" size={19} /></button>
        </header>

        <div className="as-log" ref={log} onScroll={onScroll} aria-live="polite">
          {!talking && (
            <div className="as-empty">
              <h3>Bugun nima qilamiz?</h3>
              <div className="as-cards">
                {QUICK.map((q) => (
                  <button key={q.id} type="button" onClick={() => quick(q.id)}>
                    <span><Ic name={q.icon} size={21} /></span><b>{q.label}</b>
                  </button>
                ))}
              </div>
              <p>Yoki shunchaki so‘rang</p>
              <div className="as-asks">
                {ASKS.map((q) => <button key={q} type="button" onClick={() => { sfx('tap'); void ask(q, turns); }}>{q}</button>)}
              </div>
            </div>
          )}
          {rows}
          {busy && (
            <div className="as-row bot as-new">
              <div className="gt-bubble">{stream && parseAnswer(stream).text ? <RichText text={parseAnswer(stream).text} streaming /> : <span className="gt-typing" role="status" aria-label="o'ylayapti…"><i /><i /><i /></span>}</div>
            </div>
          )}
          {pending && (
            <button type="button" className="as-retry" onClick={retry}><Ic name="refresh" size={16} /> Qayta so‘rash</button>
          )}
        </div>

        {talking && (
          <div className="gt-chips as-chips">
            {QUICK.map((q) => <button key={q.id} type="button" onClick={() => quick(q.id)}><Ic name={q.icon} size={16} /> {q.label}</button>)}
          </div>
        )}
        <form className="as-form" onSubmit={submit}>
          <textarea ref={field} rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} placeholder="Savolingizni yozing…" aria-label="Savolingizni yozing…" enterKeyHint="send" maxLength={1000} />
          {busy ? (
            <button type="button" className="gt-send" onClick={() => abort.current?.abort()} aria-label="To'xtatish"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="3" /></svg></button>
          ) : text.trim() ? (
            <button type="submit" className="gt-send" aria-label="Yuborish"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V6M6 11.5L12 5.5l6 6" /></svg></button>
          ) : (
            <button type="button" className="gt-send" onClick={() => quick('speak')} aria-label="Ovozli suhbat"><Ic name="mic" size={21} /></button>
          )}
        </form>
      </section>
    </div>
  );
}

function Row({ turn, fresh, last, onGo }: { turn: Turn; fresh: boolean; last: boolean; onGo: (id: GoId) => void }) {
  if (turn.role === 'user') return <div className={`as-row me ${fresh ? 'as-new' : ''}`}><div className="gt-bubble" data-no-i18n>{turn.text}</div></div>;
  const a = parseAnswer(turn.text);
  const ko = turn.error ? [] : frenchParts(a.text);
  return (
    <div className={`as-row bot ${turn.error ? 'err' : ''}`}>
      <div className="gt-bubble">{turn.error ? turn.text : <RichText text={a.text} />}</div>
      {(ko.length > 0 || (last && a.go.length > 0)) && (
        <div className="as-acts">
          {ko.length > 0 && <button type="button" onClick={() => aiSpeak(ko)}><Ic name="speaker" size={16} /> Tinglash</button>}
          {last && a.go.map((id) => <button key={id} type="button" className="go" onClick={() => onGo(id)}>{GO[id].label} <span aria-hidden="true">→</span></button>)}
        </div>
      )}
    </div>
  );
}
