// Hori'ning emotsiyalari (yangi 3D model). Har biri — alohida animatsiya: src/mascot/clips/<nom>.{webm,mp4,webp}.
// Nomlar enum orqali ishlatiladi; tasodifiy tanlash yo'q — qaysi voqeada qaysi emotsiya chiqishi events.ts da.
export enum MascotEmotion {
  Greeting = 'greeting', Happy = 'happy', Excited = 'excited', Thinking = 'thinking', Blinking = 'blinking', Wink = 'wink', Sad = 'sad', Surprised = 'surprised',
  Sleeping = 'sleeping', Listening = 'listening', Speaking = 'speaking', Victory = 'victory', Reading = 'reading', Motivation = 'motivation', LevelUp = 'levelUp',
  // Ovozli suhbat: diqqat bilan tinglash, har xarakterning o'z gapirish harakati (og'iz ovozga bog'langan) va o'yindagi zarbalar.
  Attentive = 'attentive', Talk = 'talk', TalkStrict = 'talkStrict', TalkSoft = 'talkSoft', TalkFun = 'talkFun', TalkCool = 'talkCool',
  Hit = 'hit', HitHard = 'hitHard', Knockout = 'knockout',
}
export const MASCOT_EMOTIONS = Object.values(MascotEmotion);

/** Klip fayli. «walk» — tepadagi yuradigan Hori. Liboslar alohida qatlam: dress.ts. */
export type ClipName = Exclude<`${MascotEmotion}`, 'blinking'> | 'idle' | 'walk';

export type EmotionMeta = { clip: ClipName; title: string; /** Reaksiya sifatida necha ms o'ynaydi (klip davriga karrali). */ ms: number; /** Kattasi ustun: daraja > g'alaba > javob > salom > tegish. */ priority: number };
export const EMOTION_META: Record<MascotEmotion, EmotionMeta> = {
  greeting: { clip: 'greeting', title: 'Salom', ms: 2500, priority: 2 },
  happy: { clip: 'happy', title: 'Xursand', ms: 1500, priority: 3 },
  excited: { clip: 'excited', title: 'Hayajon', ms: 4000, priority: 4 },
  thinking: { clip: 'thinking', title: "O'ylash", ms: 3000, priority: 1 },
  blinking: { clip: 'idle', title: "Tinch (ko'z pirpiratadi)", ms: 3000, priority: 0 },
  wink: { clip: 'wink', title: "Ko'z qisish", ms: 2000, priority: 1 },
  sad: { clip: 'sad', title: 'Xafa', ms: 1500, priority: 3 },
  surprised: { clip: 'surprised', title: 'Hayrat', ms: 2000, priority: 2 },
  sleeping: { clip: 'sleeping', title: 'Uyqu', ms: 6000, priority: 0 },
  listening: { clip: 'listening', title: 'Tinglash', ms: 4000, priority: 1 },
  speaking: { clip: 'speaking', title: 'Gapirish', ms: 2400, priority: 1 },
  victory: { clip: 'victory', title: "G'alaba", ms: 4800, priority: 5 },
  reading: { clip: 'reading', title: "O'qish", ms: 3000, priority: 1 },
  motivation: { clip: 'motivation', title: 'Dalda', ms: 2400, priority: 3 },
  levelUp: { clip: 'levelUp', title: 'Yangi daraja', ms: 6000, priority: 6 },
  attentive: { clip: 'attentive', title: 'Diqqat bilan tinglash', ms: 3600, priority: 1 },
  talk: { clip: 'talk', title: 'Suhbat', ms: 4000, priority: 1 },
  talkStrict: { clip: 'talkStrict', title: 'Suhbat: professor', ms: 3200, priority: 1 },
  talkSoft: { clip: 'talkSoft', title: 'Suhbat: mehribon', ms: 4000, priority: 1 },
  talkFun: { clip: 'talkFun', title: 'Suhbat: hazilkash', ms: 2400, priority: 1 },
  talkCool: { clip: 'talkCool', title: 'Suhbat: bezori', ms: 3600, priority: 1 },
  hit: { clip: 'hit', title: 'Zarba', ms: 1000, priority: 4 },
  hitHard: { clip: 'hitHard', title: 'Kuchli zarba', ms: 1300, priority: 5 },
  knockout: { clip: 'knockout', title: 'Nokaut', ms: 2400, priority: 6 },
};
/** Qisqa ishoralar: turg'un holat qilib berilsa ham shuncha ms o'ynaydi, keyin Hori tinch turadi (cheksiz sakramaydi, qo'l silkitmaydi). */
export const GESTURE_MS: Partial<Record<MascotEmotion, number>> = { greeting: 2500, happy: 3000, excited: 4000, wink: 2000, surprised: 2000, motivation: 4800 };
/** Doimiy holat bo'la oladigan emotsiyalar (sahifa/mashq holati); qolganlari reaksiya: tugagach holatga qaytadi. */
export const isMascotEmotion = (v: unknown): v is MascotEmotion => typeof v === 'string' && v in EMOTION_META;
