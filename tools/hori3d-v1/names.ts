// Yengil qism: hissiyot nomlari va eski maskot kayfiyatlari → yangi hissiyotlar (three.js yuklanmaydi).
import type { EmotionName } from './emotions';
import type { PalMood } from '../components/pal/pal-store';

export type { EmotionName };
export const FROM_PAL: Record<PalMood, EmotionName> = {
  idle: 'idle', happy: 'happy', cheer: 'celebrating', love: 'heartEyes', sad: 'disappointed', shock: 'surprised', think: 'thinking', sleep: 'sleeping', wink: 'winking', listen: 'listenClose', talk: 'idle', curious: 'curious',
  angry: 'determined', proud: 'proud', laugh: 'laughing', cool: 'coolShades', shy: 'shy', silly: 'giggling', nervous: 'worried', star: 'legendary', encourage: 'encouraging', levelup: 'levelUp',
};
export const emotionOf = (m: PalMood | EmotionName): EmotionName => FROM_PAL[m as PalMood] ?? (m as EmotionName);
/** Tegilganda chiqadigan reaksiyalar; kamdan-kam hazillar alohida. */
export const TOUCH: EmotionName[] = ['giggling', 'greeting', 'winking', 'jumping', 'sendHeart', 'kiss', 'laughing', 'thumbsUp', 'excited', 'shy'];
export const EASTER: EmotionName[] = ['funnyDance', 'peek', 'coolShades', 'hanbok', 'eating', 'withCub', 'snackGimbap', 'dizzy'];
/** Darsdagi reaksiyalar: ketma-ket bir xil chiqmaydi. Xatoda hech qachon koyimaydi. */
export const ON_CORRECT: EmotionName[] = ['clapping', 'thumbsUp', 'jumping', 'happy', 'excited', 'winking', 'proud'];
export const ON_COMBO: EmotionName[] = ['celebrating', 'dancing', 'victory', 'heartEyes'];
export const ON_WRONG: EmotionName[] = ['gentleNo', 'encouraging', 'secondChance'];
export const ON_WRONG_AGAIN: EmotionName[] = ['comforting', 'motivating', 'encouraging', 'sendHeart'];
let lastPick = '';
export function pick(list: readonly EmotionName[]): EmotionName {
  const rest = list.filter((e) => e !== lastPick);
  const e = rest[Math.floor(Math.random() * rest.length)] ?? list[0];
  lastPick = e;
  return e;
}
/** Mavsumiy bayram: Yangi yil (20-dek – 5-yan), Chuseok (sentabr oxiri), bahor (mart–aprel boshi). */
export function seasonal(d = new Date()): EmotionName | null {
  const m = d.getMonth() + 1, k = d.getDate(); if ((m === 12 && k >= 20) || (m === 1 && k <= 5)) return 'newYear'; if (m === 9 && k >= 20) return 'chuseok'; if ((m === 3 && k >= 18) || (m === 4 && k <= 10)) return 'springDay'; return null;
}
