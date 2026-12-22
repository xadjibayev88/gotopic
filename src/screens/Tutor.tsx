import { useEffect, useMemo, useRef, useState } from 'react';
import { Ic } from '../components/Icons';
import { Seg } from '../components/gt';
import { applyChatTurn } from '../engine/game';
import { uiMotionAllowed } from '../engine/motion';
import { playSfx } from '../engine/audio';
import { aiSpeak, onAiVoice, stopAiSpeak } from '../engine/voice/aiSpeak';
import { askTutor, updateMemory, frenchParts, learnerContext, parseRich, SCENARIOS, TutorError, tutorFailureMessage, type ChatMessage, type Scenario } from '../engine/tutor';
import { useStore } from '../state/store';
import { Mascot } from '../components/Mascot';
import { FrChip } from '../components/FrChip';
import { VoiceHub } from './voice/VoiceHub';
import { loadPrefs } from '../engine/voice/prefs';
import { answerLang } from '../engine/voice/markers';
import { KruaLive } from '../components/KruaLive';
import { CloudStt, cloudSttSupported } from '../engine/voice/stt';
import { MemoryReviewDialog, type MemoryReviewTurn } from '../components/MemoryReviewDialog';
import { NEUTRAL_VIVI_CUE, validateViviCue, type ViviCue } from '../shared/vivi-cue';
import { HANDOFF_EVENT, takeTutorHandoff, type TutorHandoff } from '../engine/tutor-handoff';

const CHAT_KEY = 'salut.chat.v1';
type Chats = Partial<Record<Scenario, ChatMessage[]>>;

function loadChats(): Chats {
  try {
    return JSON.parse(localStorage.getItem(CHAT_KEY) ?? '{}') as Chats;
  } catch {
    return {};
  }
}
function saveChats(c: Chats) {
  try {
    localStorage.setItem(CHAT_KEY, JSON.stringify(c));
  } catch {
    /* xotira to'la */
  }
}

const uid = () => Math.random().toString(36).slice(2, 10);

type SR = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};
const SpeechRec: (new () => SR) | undefined =
  typeof window !== 'undefined' ? ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as (new () => SR) | undefined : undefined;

export function RichText({ text, streaming = false }: { text: string; streaming?: boolean }) {
  const { state } = useStore();
  const segs = useMemo(() => parseRich(text, streaming), [text, streaming]);
  // Tarjima uchun kontekst: shu xabarning o'zbekcha qismi (qisqa).
  const ctx = useMemo(() => segs.filter((x) => x.kind !== 'fr').map((x) => x.text).join(' ').slice(0, 300), [segs]);
  return (
    <>
      {segs.map((s, i) =>
        s.kind === 'fr' ? (
          <FrChip key={i} text={s.text} context={ctx} rate={state.settings.ttsRate} />
        ) : s.kind === 'bold' ? (
          <b key={i}>{s.text}</b>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}

const StopIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="3" /></svg>
);

function TextChat({ handoff }: { handoff?: TutorHandoff | null }) {
  const { state, update } = useStore();
  const [scenario, setScenario] = useState<Scenario>(handoff?.scenario ?? 'free');
  // Maskot yordamchidan kelgan birinchi xabar: mavzu o'rnatilgach bir marta yuboriladi.
  const pendingText = useRef<string | null>(handoff?.text ?? null);
  const [chats, setChats] = useState<Chats>(loadChats);
  const [input, setInput] = useState('');
  const [streamText, setStreamText] = useState<string | null>(null);
  const [streamCue, setStreamCue] = useState<ViviCue | undefined>();
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [memoryReview, setMemoryReview] = useState<{ memory: string; turns: MemoryReviewTurn[]; name: string } | null>(null);
  const [memoryUpdating, setMemoryUpdating] = useState(false);
  const [micLang, setMicLang] = useState<'uz-UZ' | 'ko-KR'>('uz-UZ');
  // AI aniqlash (Gemini): o'zbekcha, koreyscha va aralash gapni tilni tanlamasdan to'g'ri yozadi.
  const cloudMic = useMemo(() => cloudSttSupported() && !!navigator.mediaDevices?.getUserMedia, []);
  const [transcribing, setTranscribing] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const cloudRef = useRef<{ stt: CloudStt; stream: MediaStream } | null>(null);
  const [xpToast, setXpToast] = useState<number | null>(null);
  const [voiceOut, setVoiceOut] = useState(false);
  // Bugungi AI ovoz limiti tugasa — telefon ovoziga o'tmaymiz, faqat ogohlantiramiz.
  const voiceQuota = () => {
    setVoiceOut(true);
    window.setTimeout(() => setVoiceOut(false), 4000);
  };
  const abortRef = useRef<AbortController | null>(null);
  /** Rozilik kutayotgan xabar — ruxsat berilgach o'zi qayta yuboriladi. */
  const awaitingConsent = useRef(false);
  const recRef = useRef<SR | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const noAnim = useRef('');

  const info = SCENARIOS.find((s) => s.id === scenario)!;
  const greeting: ChatMessage = useMemo(() => ({ id: `greet-${scenario}`, role: 'tutor', text: info.greet(state.name), ts: 0 }), [scenario, info, state.name]);
  const messages = chats[scenario] ?? [];
  const all = [greeting, ...messages];

  useEffect(() => saveChats(chats), [chats]);
  useEffect(() => {
    if (!handoff) return;
    if (handoff.scenario) setScenario(handoff.scenario);
    pendingText.current = handoff.text ?? null;
    if (!handoff.text) window.setTimeout(() => inputRef.current?.focus(), 80);
  }, [handoff]);
  useEffect(() => {
    const t = pendingText.current;
    if (!t || busy) return;
    if (handoff?.scenario && handoff.scenario !== scenario) return;
    pendingText.current = null;
    void send(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenario, handoff, busy]);
  useEffect(() => {
    // Oqim paytida har bo'lakda «smooth» yangidan boshlanib qotardi — matn oqayotganda darhol, yangi xabarda silliq.
    if (all.length <= 1) return; // faqat salom: sarlavha ko'rinib tursin
    endRef.current?.scrollIntoView({ block: 'end', behavior: streamText || !uiMotionAllowed() ? 'auto' : 'smooth' });
  }, [all.length, streamText]);
  // Yozuv maydoni matn uzunligiga qarab o'sadi (5 qatorgacha).
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [input]);
  useEffect(
    () => () => {
      abortRef.current?.abort();
      recRef.current?.stop();
      stopAiSpeak();
    },
    [],
  );

  const setMessages = (fn: (m: ChatMessage[]) => ChatMessage[]) => setChats((c) => ({ ...c, [scenario]: fn(c[scenario] ?? []).slice(-40) }));

  async function send(textRaw: string, before = messages) {
    const text = textRaw.trim();
    if (!text || busy || memoryReview) return;
    recRef.current?.stop();
    stopAiSpeak();
    const userMsg: ChatMessage = { id: uid(), role: 'user', text, ts: Date.now() };
    const history = [greeting, ...before].filter((m) => !m.error).slice(-12).map((m) => ({ role: m.role, text: m.text }));
    setMessages((m) => [...m, userMsg]);
    setInput('');
    setBusy(true);
    setStreamText('');
    setStreamCue(undefined);
    playSfx('tap', state.settings.sound);
    const ac = new AbortController();
    abortRef.current = ac;
    let acc = '';
    let replyCue: ViviCue | undefined;
    try {
      const vp = loadPrefs();
      await askTutor({ scenario, message: text, history, context: learnerContext(state), character: vp.character, lang: vp.lang, explicit: vp.explicit && vp.adultConfirmed }, (d) => {
        acc += d;
        setStreamText(acc);
      }, ac.signal, (cue) => {
        replyCue = cue;
        setStreamCue(cue);
      });
      const replyText = acc.trim();
      if (!replyText) throw new TutorError('empty_response', 'Tutor javobi bo‘sh. Qayta urinib ko‘ring.');
      const reply: ChatMessage = { id: uid(), role: 'tutor', text: replyText, cue: replyCue, ts: Date.now() };
      noAnim.current = reply.id; // matn allaqachon ekranda — pufak ikkinchi marta animatsiya qilinmaydi
      setMessages((m) => [...m, reply]);
      // Har 6 ta xabardan keyin Hori xotirasini yangilaymiz (fon rejimida).
      const userCount = messages.filter((m) => m.role === 'user').length + 1;
      if (userCount % 6 === 0) {
        const recent = [...messages, userMsg, reply].filter((m) => !m.error).slice(-20).map((m) => ({ role: m.role, text: m.text }));
        setMemoryReview({ memory: state.memory ?? '', turns: recent, name: state.name });
      }
      // Mikrofon tili avtomatik: Hori koreyscha javob kutsa — FR, aks holda UZ.
      const want = answerLang(reply.text);
      if (want) setMicLang(want === 'fr' ? 'ko-KR' : 'uz-UZ');
      if (state.settings.tutorVoice) aiSpeak(frenchParts(reply.text), voiceQuota);
      const r = applyChatTurn(state);
      update(() => r.state);
      if (r.xp) {
        setXpToast(r.xp);
        setTimeout(() => setXpToast(null), 1400);
      }
    } catch (e) {
      awaitingConsent.current = e instanceof TutorError && e.code === 'ai_consent_required';
      const failure = tutorFailureMessage(e);
      if (failure) setMessages((m) => [...m, { ...failure, id: uid(), ts: Date.now() }]);
    } finally {
      setBusy(false);
      setStreamText(null);
      setStreamCue(undefined);
      abortRef.current = null;
    }
  }

  async function confirmMemoryUpdate() {
    const review = memoryReview;
    if (!review || memoryUpdating) return;
    setMemoryUpdating(true);
    try {
      const memory = await updateMemory(review.memory, review.turns, review.name, true);
      if (memory) update((s) => ({ ...s, memory }));
    } finally {
      setMemoryReview(null);
      setMemoryUpdating(false);
    }
  }

  async function toggleCloudMic() {
    if (cloudRef.current) {
      // Ikkinchi bosish — yozuv tugaydi va matnga aylantirishga yuboriladi.
      setListening(false);
      setTranscribing(true);
      cloudRef.current.stt.stop();
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      setMicError("Mikrofonga ruxsat berilmadi — brauzer sozlamalaridan ruxsat bering.");
      return;
    }
    const stt = new CloudStt(() => stream, 60_000);
    const lastTutor = [...[greeting, ...messages]].reverse().find((m) => m.role === 'tutor' && !m.error);
    stt.context = () => lastTutor?.text ?? '';
    const base = input ? `${input.trim()} ` : '';
    const done = () => {
      stream.getTracks().forEach((t) => t.stop());
      cloudRef.current = null;
      setListening(false);
      setTranscribing(false);
    };
    stt.onFinal = (result) => {
      done();
      const t = result.text;
      if (t.trim()) {
        setInput(base + t.trim());
        inputRef.current?.focus();
      } else setMicError("Ovoz eshitilmadi — mikrofonga yaqinroq, aniqroq gapiring.");
    };
    stt.onError = (e, m) => {
      if (e === 'too-long') return;
      done();
      setMicError(m ?? "Ovozni matnga aylantirib bo'lmadi — qayta urinib ko'ring.");
    };
    cloudRef.current = { stt, stream };
    stopAiSpeak();
    // Til majburlanmaydi: o'zbekcha, maqsad til yoki aralash gap avtomatik aniqlanadi.
    stt.start('auto');
    setMicError(null);
    setListening(true);
  }

  useEffect(() => () => {
    cloudRef.current?.stt.abort();
    cloudRef.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);

  function toggleMic() {
    if (cloudMic) return void toggleCloudMic();
    if (!SpeechRec) return;
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new SpeechRec();
    rec.lang = micLang;
    rec.interimResults = true;
    rec.continuous = false;
    const base = input ? `${input.trim()} ` : '';
    rec.onresult = (e) => {
      let t = '';
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      setInput(base + t);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    stopAiSpeak();
    rec.start();
    setListening(true);
  }

  const retry = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    const before = messages.slice(0, messages.lastIndexOf(lastUser));
    setMessages(() => before);
    setTimeout(() => send(lastUser.text, before), 0);
  };
  const retryNow = useRef(retry);
  retryNow.current = retry;
  useEffect(() => {
    const on = () => {
      if (!awaitingConsent.current) return;
      awaitingConsent.current = false;
      retryNow.current();
    };
    window.addEventListener('ai-consent-granted', on);
    return () => window.removeEventListener('ai-consent-granted', on);
  }, []);

  // Faqat alohida kelgan, validatsiya qilingan semantik cue ko'rsatiladi; matn belgilaridan harakat olinmaydi.
  const lastTutor = [...messages].reverse().find((m) => m.role === 'tutor' && !m.error);
  // Hori holati: tinglayapti → o'ylayapti → yozyapti/gapiryapti.
  const [voice, setVoice] = useState(0);
  const quiet = useRef(0);
  useEffect(() => onAiVoice((l) => {
    clearTimeout(quiet.current);
    if (l > 0) setVoice(l);
    else quiet.current = window.setTimeout(() => setVoice(0), 350); // bo'g'inlar orasidagi jimlikda og'iz «o'chib-yonmasin»
  }), []);
  const live = useMemo<ViviCue>(() => listening || transcribing
    ? { state: 'listening', face: 'curious' }
    : busy && !streamText
    ? { state: 'thinking', face: 'curious', ornament: 'thought_dots' }
    : streamText || voice > 0
    ? { state: 'speaking', face: 'happy' }
    : validateViviCue(streamCue ?? lastTutor?.cue ?? NEUTRAL_VIVI_CUE),
  [busy, lastTutor?.cue, streamCue, listening, transcribing, !!streamText, voice > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const showSuggestions = !busy && messages.length < 2;
  const lastIsError = messages[messages.length - 1]?.error;

  return (
    <div className="gt-chat">
      <header className="gt-chat-head">
        <span className="gt-chat-ava"><KruaLive cue={live} level={voice || (streamText ? 0.5 : 0)} size={46} /></span>
        <span className="gt-grow">
          <b>Hori ustoz</b>
          <small className={live.state !== 'idle' ? 'on' : ''}>{listening ? 'tinglayapti…' : busy && !streamText ? "o'ylayapti…" : busy ? 'yozmoqda…' : voice > 0 ? 'gapiryapti…' : 'AI · koreys tili ustozi'}</small>
        </span>
        <button
          type="button"
          className={`gt-ibtn ${state.settings.tutorVoice ? 'on' : ''}`}
          title="Koreyscha qismlarni avtomatik o'qish"
          aria-label="Koreyscha qismlarni avtomatik o'qish"
          aria-pressed={state.settings.tutorVoice}
          onClick={() => update((s) => ({ ...s, settings: { ...s.settings, tutorVoice: !s.settings.tutorVoice } }))}
        >
          <Ic name={state.settings.tutorVoice ? 'speaker' : 'mute'} size={20} />
        </button>
        <button type="button" className="gt-ibtn" title="Yangi suhbat" aria-label="Yangi suhbat" disabled={busy || !messages.length} onClick={() => setMessages(() => [])}>
          <Ic name="refresh" size={20} />
        </button>
      </header>

      <div className="gt-chips" role="list" aria-label="Mavzu">
        {SCENARIOS.map((s) => (
          <button key={s.id} type="button" className={s.id === scenario ? 'on' : ''} aria-pressed={s.id === scenario} disabled={busy} onClick={() => setScenario(s.id)}>
            {s.title}
          </button>
        ))}
      </div>

      <div className="gt-msgs" aria-live="polite">
        {all.map((m) => (
          <div key={m.id} className={`gt-msg ${m.role === 'user' ? 'me' : 'hori'} ${m.error ? 'error' : ''} ${m.id === noAnim.current ? 'still' : ''}`}>
            {m.role === 'tutor' && <span className="gt-msg-ava"><Mascot size={30} mood="happy" /></span>}
            <div className="gt-bubble">
              {m.role === 'tutor' ? <RichText text={m.text} /> : m.text}
              {m.role === 'tutor' && !m.error && frenchParts(m.text).length > 0 && (
                <button type="button" className="gt-msg-act" onClick={() => aiSpeak(frenchParts(m.text), voiceQuota)} title="Koreyscha qismlarni tinglash">
                  <Ic name="play" size={14} /> koreyscha
                </button>
              )}
              {m.upsell && (
                <button type="button" className="gt-btn main sm" onClick={() => (location.hash = '#/shop')}>
                  <Ic name="crown" size={16} /> Super — cheksiz suhbat
                </button>
              )}
              {m.error && !m.upsell && m === messages[messages.length - 1] && (
                <button type="button" className="gt-msg-act" onClick={retry}>
                  <Ic name="refresh" size={14} /> Qayta urinish
                </button>
              )}
            </div>
          </div>
        ))}
        {streamText !== null && (
          <div className="gt-msg hori">
            <span className="gt-msg-ava"><Mascot size={30} mood={streamText ? 'happy' : 'think'} /></span>
            <div className="gt-bubble">
              {streamText ? <RichText text={streamText} streaming /> : <span className="gt-typing" role="status" aria-label="yozmoqda…"><i /><i /><i /></span>}
            </div>
          </div>
        )}
        {showSuggestions && !lastIsError && (
          <div className="gt-suggest">
            {info.suggestions.map((s) => (
              <button key={s} type="button" onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        <p className="gt-note">Hori — sun'iy intellekt. Ba'zan xato qilishi mumkin; muhim narsalarni darslar bilan tekshiring.</p>
        <div ref={endRef} className="gt-msgs-end" />
      </div>

      <form
        className="gt-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        {(cloudMic || SpeechRec) && (
          <button
            type="button"
            className={`gt-ibtn mic ${listening ? 'live' : ''}`}
            onClick={toggleMic}
            title={listening ? "To'xtatish va yuborish" : 'Ovoz bilan yozish (o\'zbekcha yoki koreyscha)'}
            aria-label={listening ? "To'xtatish va yuborish" : 'Ovoz bilan yozish (o\'zbekcha yoki koreyscha)'}
            disabled={busy || transcribing}
          >
            {transcribing ? <span className="gt-spin" /> : listening ? <StopIcon /> : <Ic name="mic" size={22} />}
          </button>
        )}
        {SpeechRec && !cloudMic && (
          <button type="button" className="gt-miclang" onClick={() => setMicLang(micLang === 'uz-UZ' ? 'ko-KR' : 'uz-UZ')} title="Mikrofon tili (Hori javobiga qarab o'zi almashadi)">
            {micLang === 'uz-UZ' ? 'UZ' : 'KO'}
          </button>
        )}
        <textarea
          ref={inputRef}
          value={input}
          rows={1}
          maxLength={800}
          placeholder={transcribing ? 'Matnga aylantirilmoqda…' : listening ? 'Gapiring… tugatgach to‘xtating' : 'Xabar yozing…'}
          aria-label="Xabar yozing (o'zbekcha yoki koreyscha)"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
        />
        {busy ? (
          <button type="button" className="gt-send" onClick={() => abortRef.current?.abort()} title="To'xtatish" aria-label="To'xtatish">
            <StopIcon />
          </button>
        ) : (
          <button type="submit" className="gt-send" disabled={!input.trim()} title="Yuborish" aria-label="Yuborish">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
          </button>
        )}
      </form>
      {xpToast && <div className="xp-toast">+{xpToast} XP</div>}
      {voiceOut && (
        <p className="gt-alert" role="status" onClick={() => setVoiceOut(false)}>
          Bugungi ovoz limiti tugadi — Hori javobi matn ko'rinishida qoladi.
        </p>
      )}
      {micError && (
        <p className="gt-alert" role="alert" onClick={() => setMicError(null)}>
          {micError}
        </p>
      )}
      {memoryReview && (
        <MemoryReviewDialog
          turns={memoryReview.turns}
          busy={memoryUpdating}
          onConfirm={() => void confirmMemoryUpdate()}
          onCancel={() => setMemoryReview(null)}
        />
      )}
    </div>
  );
}


const MODE_KEY = 'salut.tutor.mode';

/** Hori AI faqat Super uchun: obunasiz kirilganda chiroyli taklif ekrani. */
export function Tutor() {
  const [mode, setMode] = useState<'voice' | 'text'>(() => {
    try {
      return localStorage.getItem(MODE_KEY) === 'text' ? 'text' : 'voice';
    } catch {
      return 'voice';
    }
  });
  const pick = (m: 'voice' | 'text') => {
    setMode(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      /* e'tiborsiz */
    }
  };
  // Hori hamma uchun ochiq: bepul — telefon ovozi, Super — Gemini'ning tabiiy ovozi.
  // Maskot yordamchidan kelgan so'rov: kerakli rejim va mavzu bilan ochiladi.
  const [handoff, setHandoff] = useState<TutorHandoff | null>(null);
  useEffect(() => {
    const take = () => {
      const h = takeTutorHandoff();
      if (!h) return;
      pick(h.mode);
      if (h.mode === 'text') setHandoff({ ...h });
    };
    take();
    window.addEventListener(HANDOFF_EVENT, take);
    return () => window.removeEventListener(HANDOFF_EVENT, take);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="page gt-page gt-tutor">
      <Seg role="tablist" at={mode === 'voice' ? 0 : 1}>
        <button type="button" role="tab" aria-selected={mode === 'voice'} className={mode === 'voice' ? 'on' : ''} onClick={() => pick('voice')}>
          <Ic name="mic" size={18} /> Ovozli
        </button>
        <button type="button" role="tab" aria-selected={mode === 'text'} className={mode === 'text' ? 'on' : ''} onClick={() => pick('text')}>
          <Ic name="chat" size={18} /> Matn
        </button>
      </Seg>
      <div key={mode} className="gt-swap">{mode === 'voice' ? <VoiceHub /> : <TextChat handoff={handoff} />}</div>
    </div>
  );
}
