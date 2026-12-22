// Avvalgi 79 hissiyot nomi ilovaning ko'p joyida ishlatiladi: har biri yangi modelning mos emotsiyasiga yo'naltiriladi.
import { isMascotEmotion, MascotEmotion as E } from './emotions';

export const ALIAS = {
  idle: E.Blinking, smiling: E.Blinking, laughing: E.Happy, giggling: E.Happy, proud: E.Happy, confident: E.Happy, winking: E.Wink, celebrating: E.Victory, dancing: E.Happy, jumping: E.Excited,
  kiss: E.Wink, thumbsUp: E.Wink, clapping: E.Happy, heartEyes: E.Excited, sendHeart: E.Motivation,
  deepThinking: E.Thinking, confused: E.Sad, curious: E.Thinking, listenClose: E.Listening, writing: E.Thinking, speakingKorean: E.Speaking, teaching: E.Reading, pointing: E.Greeting, pencil: E.Thinking,
  glasses: E.Reading, explaining: E.Speaking, pronunciation: E.Speaking, idea: E.Excited, detective: E.Thinking,
  gentleNo: E.Motivation, disappointed: E.Sad, encouraging: E.Motivation, concerned: E.Sad, shocked: E.Surprised, worried: E.Sad, embarrassed: E.Wink, shy: E.Wink, frustrated: E.Sad, determined: E.Motivation,
  comforting: E.Motivation, secondChance: E.Motivation, motivating: E.Motivation, crying: E.Sad,
  wakingUp: E.Surprised, yawning: E.Sleeping, stretching: E.Blinking, goodbye: E.Greeting, eating: E.Sad, koreanFlag: E.Greeting, hanbok: E.Greeting, graduation: E.Victory, trophy: E.Victory, crown: E.LevelUp,
  reward: E.Happy, xpSign: E.Excited, legendary: E.LevelUp, streakFire: E.Excited, birthday: E.Excited, newYear: E.Excited, chuseok: E.Greeting, springDay: E.Happy, funnyDance: E.Happy, coolShades: E.Wink,
  dizzy: E.Surprised, peek: E.Greeting, withCub: E.Greeting, snackGimbap: E.Happy, walking: E.Blinking, loading: E.Reading,
  // eski «kayfiyat» nomlari (pal-store)
  cheer: E.Victory, love: E.Excited, shock: E.Surprised, think: E.Thinking, sleep: E.Sleeping, listen: E.Listening, talk: E.Speaking, angry: E.Motivation, laugh: E.Happy, cool: E.Wink, silly: E.Wink,
  nervous: E.Sad, star: E.Excited, encourage: E.Motivation, levelup: E.LevelUp,
} as const satisfies Record<string, E>;
export type LegacyEmotion = keyof typeof ALIAS;
/** Istalgan nom: yangi emotsiya yoki eski ism. */
export type AnyEmotion = `${E}` | LegacyEmotion;
export const toEmotion = (v: AnyEmotion): E => (isMascotEmotion(v) ? v : ALIAS[v as LegacyEmotion] ?? E.Blinking);
