// O'yinlarning Go Topic'ga ulanishi: so'zlar, ovoz, Hori, rekord va XP. Boshqa fayllar (core, gloss, o'yinlar) uch ilovada bir xil.
import { useMemo } from 'react';
import { playSfx, speak, stopSpeaking, vibrate, type Sfx } from '../engine/audio';
import { applyGameXp, gameXpFor, gameXpLeft, GAME_XP_DAILY_CAP, wordPool } from '../engine/minigames';
import { reducedMotion } from '../engine/reduce-motion';
import { currentLang } from '../i18n';
import { GotopicMascot } from '../mascot/GotopicMascot';
import type { ClipName, MascotEmotion } from '../mascot/emotions';
import { useStore } from '../state/store';
import { recordOf, saveResult, type AWord, type GameId } from './core';
import { gloss } from './gloss';

export const APP = {
  buddy: 'Hori',
  code: () => 'ko',
  /** AI bahsida aytiladigan til nomi. */
  language: () => 'koreys',
  stt: () => 'ko-KR',
  script: () => /\p{Script=Hangul}/u,
  avatar: './arcade/avatar.webp',
};

/** O'yin so'zlari: kursdagi tartibda, ma'nosi foydalanuvchi tilida. Bir ma'noga bitta so'z. */
export function pool(lang: string): AWord[] {
  const out: AWord[] = [];
  const seen = new Set<string>();
  for (const x of wordPool()) {
    if (gloss(x.uz, 'en') === null) continue;
    const m = gloss(x.uz, lang === APP.code() ? 'uz' : lang);
    if (!m || seen.has(`m${m}`) || seen.has(`w${x.ko}`)) continue;
    seen.add(`m${m}`).add(`w${x.ko}`);
    out.push({ w: x.ko, m, k: x.uz.toLowerCase() });
  }
  return out;
}

export const say = (text: string) => speak(text, 0.9);
export { stopSpeaking as hush, reducedMotion as calm };

export type Mood = 'rest' | 'run' | 'happy' | 'cheer' | 'oops' | 'think' | 'listen' | 'talk' | 'hit' | 'hitHard' | 'ko' | 'win' | 'sleep';
const CLIP: Record<Mood, `${MascotEmotion}`> = {
  rest: 'blinking', run: 'blinking', happy: 'happy', cheer: 'motivation', oops: 'surprised', think: 'thinking', listen: 'attentive', talk: 'talkCool',
  hit: 'hit', hitHard: 'hitHard', ko: 'knockout', win: 'victory', sleep: 'sleeping',
};
/** Maskot: `mood` — turg'un holat, `react` — voqeaga bir martalik javob. */
export function Buddy({ mood, react, size, hero = false }: { mood: Mood; react?: { mood: Mood; key: number }; size: number; hero?: boolean }) {
  const run = mood === 'run' && !react;
  return <GotopicMascot emotion={CLIP[mood]} clip={run ? ('walk' as ClipName) : undefined} speed={run ? 1.7 : 1} react={react && { emotion: CLIP[react.mood], key: react.key }} size={size} hero={hero} loop={mood === 'talk'} />;
}

export function useHost() {
  const { state, update } = useStore();
  const lang = currentLang();
  const words = useMemo(() => pool(lang), [lang]);
  const { sound } = state.settings;
  return {
    state, words,
    record: (id: GameId) => recordOf(state, id),
    sfx: (k: Sfx) => { playSfx(k, sound); if (k === 'wrong') vibrate(40); },
    xpToday: GAME_XP_DAILY_CAP - gameXpLeft(state),
    xpCap: GAME_XP_DAILY_CAP,
    /** Natijani yozadi va haqiqatan berilgan XP'ni qaytaradi (kunlik chegara bilan). */
    finish(id: GameId, score: number, right: number): number {
      const xp = applyGameXp(state, gameXpFor(right)).xp;
      update((s) => applyGameXp(saveResult(s, id, score), gameXpFor(right)).state);
      return xp;
    },
  };
}
export type Host = ReturnType<typeof useHost>;
