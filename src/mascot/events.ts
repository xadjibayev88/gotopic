// Ilovaning haqiqiy voqealari → Hori'ning emotsiyasi, gapi va keyingi harakati. Yagona xarita: boshqa joyda tanlanmaydi.
import type { CharacterId } from '../data/characters';
import type { ViviCue } from '../shared/vivi-cue';
import { MascotEmotion as E } from './emotions';

export type MascotEvent =
  | 'appOpen' | 'returned' | 'inactive' | 'tap' | 'goodbye'
  | 'correct' | 'combo' | 'wrong' | 'cheerUp' | 'struggle' | 'hardQuestion'
  | 'listenStart' | 'readStart' | 'speakStart' | 'speakEnd' | 'browse'
  | 'lessonComplete' | 'testPassed' | 'testFailed' | 'achievement' | 'levelUp'
  | 'reward' | 'streakRisk' | 'nudge' | 'heartsEmpty' | 'error'
  | 'hit' | 'hitHard' | 'knockedOut' | 'gotUp';

export type EventRule = {
  emotion: E;
  /** context — holat almashadi va turadi; reaction — bir marta o'ynab, holatga qaytadi. */
  as: 'context' | 'reaction';
  say?: string;
  ms?: number;
  /** Reaksiya tugagach ketidan keladigan voqea (xato → avval xafa, keyin dalda). */
  then?: MascotEvent;
};

export const SAY = {
  greeting: 'Salom! Bugun koreys tilini o‘rganamizmi? 😍',
  correct: 'Barakalla! Juda zo‘r! 🎉',
  wrong: 'Hechqisi yo‘q! Yana bir bor urinib ko‘r! 💪',
  lesson: 'Ajoyib! Sen bugun ham bir qadam oldinga yurding! 🏆',
  listening: 'Quloq sol! Bu so‘zni diqqat bilan tingla! 🎧',
  motivation: 'Sen uddalaysan! Taslim bo‘lma! ❤️',
  levelUp: 'Vau! Yangi bosqichga chiqding! 🔥',
} as const;

/** Ketma-ket shuncha to'g'ri javobda — hayajon. */
export const COMBO_STEP = 5;

export const EVENT_RULES: Record<MascotEvent, EventRule> = {
  appOpen: { emotion: E.Greeting, as: 'reaction', say: SAY.greeting, ms: 5000 },
  returned: { emotion: E.Greeting, as: 'reaction' },
  inactive: { emotion: E.Sleeping, as: 'context' },
  tap: { emotion: E.Wink, as: 'reaction' },
  goodbye: { emotion: E.Greeting, as: 'reaction', ms: 5000 },
  correct: { emotion: E.Happy, as: 'reaction', say: SAY.correct },
  combo: { emotion: E.Excited, as: 'reaction', say: SAY.correct },
  wrong: { emotion: E.Sad, as: 'reaction', say: SAY.wrong, then: 'cheerUp' },
  cheerUp: { emotion: E.Motivation, as: 'reaction' },
  struggle: { emotion: E.Motivation, as: 'reaction', say: SAY.motivation },
  hardQuestion: { emotion: E.Thinking, as: 'context' },
  listenStart: { emotion: E.Listening, as: 'context', say: SAY.listening },
  readStart: { emotion: E.Reading, as: 'context' },
  speakStart: { emotion: E.Speaking, as: 'context' },
  speakEnd: { emotion: E.Blinking, as: 'context' },
  browse: { emotion: E.Blinking, as: 'context' },
  lessonComplete: { emotion: E.Victory, as: 'reaction', say: SAY.lesson },
  testPassed: { emotion: E.Victory, as: 'reaction', say: SAY.lesson },
  testFailed: { emotion: E.Motivation, as: 'reaction', say: SAY.motivation, ms: 4800 },
  achievement: { emotion: E.Excited, as: 'reaction' },
  levelUp: { emotion: E.LevelUp, as: 'reaction', say: SAY.levelUp },
  reward: { emotion: E.Happy, as: 'reaction' },
  streakRisk: { emotion: E.Motivation, as: 'reaction', ms: 7200 },
  nudge: { emotion: E.Motivation, as: 'reaction', ms: 7200 },
  heartsEmpty: { emotion: E.Sad, as: 'reaction', ms: 6000 },
  error: { emotion: E.Sad, as: 'reaction', ms: 3000, then: 'cheerUp' },
  hit: { emotion: E.Hit, as: 'reaction' },
  hitHard: { emotion: E.HitHard, as: 'reaction' },
  knockedOut: { emotion: E.Knockout, as: 'context' },
  gotUp: { emotion: E.Motivation, as: 'reaction', ms: 2000 },
};

/** Ovozli suhbat: qaysi xarakter qanday harakat bilan gapiradi. */
export const TALK_BY: Record<CharacterId, E> = { classic: E.Talk, strict: E.TalkStrict, kind: E.TalkSoft, witty: E.TalkFun, adult: E.TalkCool };
/** Gapning tuyg'usi → shu tuyg'uda gapirish. Neytral gapda har xarakterning o'z harakati (TALK_BY) qoladi. */
export const TALK_MOOD: Partial<Record<ViviCue['face'], E>> = {
  happy: E.TalkHappy, amused: E.TalkFun, curious: E.TalkCurious, confused: E.TalkCurious, surprised: E.TalkSurprised, supportive: E.TalkSoft, proud: E.TalkProud, excited: E.TalkExcited,
  skeptical: E.TalkSkeptical, unimpressed: E.TalkUnimpressed, fired_up: E.TalkFired, nervous: E.TalkNervous, sad: E.TalkSad, sly: E.TalkCool, calm: E.TalkCalm,
};
