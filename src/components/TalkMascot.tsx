// Suhbatdagi katta Hori. Har gapning tuyg'usi uning yuzida, qo'llarida va ortidagi aurada ko'rinadi: gap boshlanishidan oldin yuz almashadi,
// gapirganda og'zi ovozga mos harakatlanadi, o'quvchi gapirganda ham shu tuyg'uda tinglaydi va keyingi javobda o'zgaradi.
// Qaysi tuyg'uda qaysi klip — mascot/events.ts da; shakl, turish va harakatlar — MoodAura.tsx da (uch ilovada bir xil).
import { useEffect, useRef, useState } from 'react';
import type { CharacterId } from '../data/characters';
import { reducedMotion } from '../engine/reduce-motion';
import { voiceLevel } from '../engine/voice/level';
import type { TalkPhase } from '../engine/voice/talk';
import { EVENT_RULES, TALK_BY, TALK_MOOD } from '../mascot/events';
import { EMOTION_META, MascotEmotion } from '../mascot/emotions';
import { GotopicMascot } from '../mascot/GotopicMascot';
import { preload } from '../mascot/player';
import type { ViviCue } from '../shared/vivi-cue';
import { MoodAura, moveOf, POSE } from './MoodAura';
import type { Revenge } from './RevengeGame';

/** Kliplar: avval eng ko'p uchraydigan tuyg'ular. */
const WARM = [...new Set((['happy', 'proud', 'curious', 'supportive', 'surprised', 'excited', 'amused', 'skeptical', 'calm', 'sad', 'nervous', 'unimpressed', 'fired_up', 'sly'] as const).map((f) => EMOTION_META[TALK_MOOD[f] ?? MascotEmotion.Talk].clip))];
const EASE = 'cubic-bezier(.16,1,.3,1)';

export function TalkMascot({ phase, cue, character, size, game }: { phase: TalkPhase; cue: ViviCue; character: CharacterId; size: number; game?: Revenge | null }) {
  const body = useRef<HTMLSpanElement>(null);
  const face = cue.face, talking = phase === 'speaking';

  // Tuyg'u gap bilan bir vaqtda ko'rinishi uchun kliplar suhbat boshida, ko'p uchraydiganidan boshlab, birma-bir keshga olinadi.
  useEffect(() => {
    const t = window.setTimeout(() => void preload(WARM, true), 1200);
    return () => clearTimeout(t);
  }, []);

  // Gap boshi yoki gap ichida tuyg'u almashishi: tana bir marta siqilib-cho'zilib, shu tuyg'uning harakatini qiladi.
  useEffect(() => {
    if (!talking || reducedMotion()) return;
    body.current?.animate?.(moveOf(cue), { duration: 780, easing: EASE });
  }, [`${face}:${cue.action ?? ''}`, talking]); // eslint-disable-line react-hooks/exhaustive-deps

  // Zarba: tegish tomonidan siltanadi va o'z animatsiyasini o'ynaydi.
  const hit = game?.hit;
  useEffect(() => {
    if (!hit || reducedMotion()) return;
    const push = hit.side * (hit.heavy ? -7 : -4);
    body.current?.animate?.([{ transform: 'none' }, { transform: `translateX(${push}%) rotate(${push}deg) scale(1.04,.95)`, offset: 0.22 }, { transform: 'none' }], { duration: hit.heavy ? 520 : 360, easing: EASE });
  }, [hit?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // Kuchsiz telefonda video o'rniga afisha turadi: tana ovoz balandligiga qarab yengil harakat qiladi — jonsiz ko'rinmaydi.
  const pulse = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!talking || !document.documentElement.classList.contains('weak') || reducedMotion()) return;
    let raf = 0, v = 0;
    const step = () => {
      raf = requestAnimationFrame(step);
      if (pulse.current?.querySelector('.is-live')) { pulse.current.style.transform = ''; return; }
      v += (voiceLevel.out() - v) * 0.25;
      if (pulse.current) pulse.current.style.transform = `translateY(${(-v * 2.2).toFixed(2)}%) scale(${(1 - v * 0.012).toFixed(4)},${(1 + v * 0.028).toFixed(4)})`;
    };
    raf = requestAnimationFrame(step);
    const el = pulse.current;
    return () => { cancelAnimationFrame(raf); if (el) el.style.transform = ''; };
  }, [talking]);

  const ko = game?.ko, mood = TALK_MOOD[face];
  const emotion = ko === 'down' ? EVENT_RULES.knockedOut.emotion
    : talking ? mood ?? TALK_BY[character]
      : phase === 'thinking' || phase === 'connecting' || phase === 'review' ? MascotEmotion.Thinking
        : phase === 'ended' ? MascotEmotion.Greeting : mood ?? MascotEmotion.Attentive;
  const blow = ko === 'down' ? undefined
    : ko === 'respawn' ? { emotion: EVENT_RULES.gotUp.emotion, ms: EVENT_RULES.gotUp.ms, key: 'up' }
      : hit ? { emotion: EVENT_RULES[hit.heavy ? 'hitHard' : 'hit'].emotion, ms: EMOTION_META[hit.heavy ? 'hitHard' : 'hit'].ms, key: `h${hit.n}` } : undefined;
  const [fresh, setFresh] = useState(false);
  useEffect(() => { if (!hit) return; setFresh(true); const t = setTimeout(() => setFresh(false), 1400); return () => clearTimeout(t); }, [hit?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const aura = talking ? 'tutor' : phase === 'listening' ? 'user' : phase === 'thinking' || phase === 'connecting' ? 'think' : 'calm';
  return (
    <span className={`tk-hori is-${phase}`} data-mood={face} style={{ width: size, height: size }}>
      <MoodAura mode={aura} mood={face} size={Math.round(size * 1.42)} />
      <span className="tk-pose" style={{ transform: ko ? undefined : POSE[face] }}>
        <span ref={pulse} className="tk-body"><span ref={body} className="tk-body"><GotopicMascot hero emotion={emotion} quiet={!talking && !!mood} react={ko || fresh ? blow : undefined} size={Math.round(size * 0.82)} /></span></span>
      </span>
    </span>
  );
}
