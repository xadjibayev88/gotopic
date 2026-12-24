// Suhbatdagi katta Hori: eshitganda diqqat bilan qaraydi, o'ylaganda o'ylaydi, gapirganda og'zi va qo'llari shu gapga mos,
// gapi tugagach tuyg'usini ko'rsatadi, o'yinda har zarbaga reaksiya bildiradi. Qaysi holatda qaysi emotsiya — mascot/events.ts da.
import { useEffect, useRef, useState } from 'react';
import type { CharacterId } from '../data/characters';
import { reducedMotion } from '../engine/reduce-motion';
import { voiceLevel } from '../engine/voice/level';
import type { TalkPhase } from '../engine/voice/talk';
import { AFTER_TALK, EVENT_RULES, TALK_BY } from '../mascot/events';
import { EMOTION_META, MascotEmotion } from '../mascot/emotions';
import { GotopicMascot } from '../mascot/GotopicMascot';
import type { ViviCue } from '../shared/vivi-cue';
import type { Revenge } from './RevengeGame';
import { VoiceRing } from './VoiceRing';

const EASE = 'cubic-bezier(.16,1,.3,1)';
/** Gap davomidagi tana harakati: gapirish klipi ustidan bir marta, og'iz to'xtamaydi. */
const BODY: Partial<Record<NonNullable<ViviCue['action']>, Keyframe[]>> = {
  head_tilt: [{ transform: 'none' }, { transform: 'rotate(-5deg)', offset: 0.35 }, { transform: 'none' }],
  ear_perk: [{ transform: 'none' }, { transform: 'scale(.98,1.05)', offset: 0.3 }, { transform: 'none' }],
  hop: [{ transform: 'none' }, { transform: 'scale(1.05,.93)', offset: 0.16 }, { transform: 'translateY(-9%) scale(.97,1.04)', offset: 0.44 }, { transform: 'scale(1.04,.95)', offset: 0.72 }, { transform: 'none' }],
  giggle: [{ transform: 'none' }, { transform: 'translateY(-2.5%)', offset: 0.18 }, { transform: 'translateY(0)', offset: 0.36 }, { transform: 'translateY(-2%)', offset: 0.54 }, { transform: 'translateY(0)', offset: 0.72 }, { transform: 'none' }],
  tail_wag: [{ transform: 'none' }, { transform: 'rotate(3deg)', offset: 0.3 }, { transform: 'rotate(-3deg)', offset: 0.62 }, { transform: 'none' }],
  wave: [{ transform: 'none' }, { transform: 'rotate(4deg) translateX(1.5%)', offset: 0.35 }, { transform: 'none' }],
};
const FACE_BODY: Partial<Record<ViviCue['face'], NonNullable<ViviCue['action']>>> = { happy: 'hop', proud: 'hop', amused: 'giggle', curious: 'head_tilt', confused: 'head_tilt', surprised: 'ear_perk', supportive: 'tail_wag' };

export function TalkMascot({ phase, cue, character, size, game }: { phase: TalkPhase; cue: ViviCue; character: CharacterId; size: number; game?: Revenge | null }) {
  const body = useRef<HTMLSpanElement>(null);
  const [after, setAfter] = useState<{ emotion: MascotEmotion; ms: number; key: string } | null>(null);

  // Gap tugadi: gapning tuyg'usi bir marta ko'rsatiladi. O'quvchi gapira boshlasa — darhol unga qaraydi.
  const was = useRef(phase), told = useRef(cue), n = useRef(0);
  useEffect(() => {
    if (phase === 'speaking') told.current = cue;
    if (was.current === 'speaking' && phase !== 'speaking') {
      const e = phase === 'ready' ? AFTER_TALK[told.current.face] : undefined;
      setAfter(e ? { ...e, key: `s${++n.current}` } : null);
    } else if (phase !== 'ready') setAfter(null);
    was.current = phase;
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Gap ichida tuyg'u almashsa — tana shu tuyg'uni bildiradi.
  const mood = `${cue.face}:${cue.action ?? ''}`;
  useEffect(() => {
    told.current = cue;
    const k = BODY[cue.action ?? FACE_BODY[cue.face] ?? 'blink'];
    if (phase !== 'speaking' || !k || reducedMotion()) return;
    body.current?.animate?.(k, { duration: 720, easing: EASE });
  }, [mood, phase === 'speaking']); // eslint-disable-line react-hooks/exhaustive-deps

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
    if (phase !== 'speaking' || !document.documentElement.classList.contains('weak') || reducedMotion()) return;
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
  }, [phase]);

  const ko = game?.ko;
  const emotion = ko === 'down' ? EVENT_RULES.knockedOut.emotion
    : phase === 'speaking' ? TALK_BY[character]
      : phase === 'thinking' || phase === 'connecting' || phase === 'review' ? MascotEmotion.Thinking
        : phase === 'ended' ? MascotEmotion.Greeting : MascotEmotion.Attentive;
  const blow = ko === 'down' ? undefined
    : ko === 'respawn' ? { emotion: EVENT_RULES.gotUp.emotion, ms: EVENT_RULES.gotUp.ms, key: 'up' }
      : hit ? { emotion: EVENT_RULES[hit.heavy ? 'hitHard' : 'hit'].emotion, ms: EMOTION_META[hit.heavy ? 'hitHard' : 'hit'].ms, key: `h${hit.n}` } : undefined;
  // Zarba har doim ustun; bo'lmasa — gapdan keyingi tuyg'u.
  const [fresh, setFresh] = useState(false);
  useEffect(() => { if (!hit) return; setFresh(true); const t = setTimeout(() => setFresh(false), 1400); return () => clearTimeout(t); }, [hit?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const react = ko || fresh ? blow : after ?? undefined;
  return (
    <span className={`tk-hori is-${phase}`} style={{ width: size, height: size }}>
      <span className="tk-glow" aria-hidden="true" />
      <VoiceRing mode={phase === 'speaking' ? 'tutor' : phase === 'listening' ? 'user' : phase === 'thinking' || phase === 'connecting' ? 'think' : 'calm'} size={Math.round(size * 1.18)} />
      <span ref={pulse} className="tk-body"><span ref={body} className="tk-body"><GotopicMascot hero emotion={emotion} react={react} size={Math.round(size * 0.82)} /></span></span>
    </span>
  );
}
