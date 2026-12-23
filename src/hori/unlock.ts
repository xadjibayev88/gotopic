// Liboslar qanday ochiladi: hammasi foydalanuvchining haqiqiy natijasidan (dars, XP, seriya, mashq).
import type { GameState } from '../engine/game';
import type { Look, OutfitName } from './outfits';

export type OutfitRule = { id: OutfitName; title: string; how: string; goal: number; progress: (s: GameState) => number };
const learned = (s: GameState) => Object.values(s.words).filter((w) => w.strength >= 3).length;
export const OUTFIT_RULES: OutfitRule[] = [
  { id: 'default', title: 'GoTopic koftasi', how: 'Doim siz bilan', goal: 0, progress: () => 0 },
  { id: 'uniform', title: 'Maktab formasi', how: '5 ta dars tugating', goal: 5, progress: (s) => s.lessonsCompleted },
  { id: 'summer', title: 'Yozgi ko‘ylak', how: '300 XP to‘plang', goal: 300, progress: (s) => s.xp },
  { id: 'hanbok', title: 'Hanbok', how: '7 kunlik seriya', goal: 7, progress: (s) => s.longestStreak },
  { id: 'detective', title: 'Izquvar', how: '10 marta mashq qiling', goal: 10, progress: (s) => s.practiceDone },
  { id: 'winter', title: 'Qishki kiyim', how: '1000 XP to‘plang', goal: 1000, progress: (s) => s.xp },
  { id: 'graduation', title: 'Bitiruvchi', how: '10 ta xatosiz dars', goal: 10, progress: (s) => s.perfectLessons },
  { id: 'space', title: 'Fazogir', how: '100 ta so‘z o‘rganing', goal: 100, progress: learned },
  { id: 'champion', title: 'Oltin chempion', how: '30 kunlik seriya', goal: 30, progress: (s) => s.longestStreak },
  { id: 'royal', title: 'Afsonaviy shoh', how: '5000 XP to‘plang', goal: 5000, progress: (s) => s.xp },
];
export const outfitOpen = (s: GameState, id: OutfitName) => { const r = OUTFIT_RULES.find((x) => x.id === id); return !!r && r.progress(s) >= r.goal; };
/** Kiyilgan libos: saqlangan, lekin hali ochilmagan bo'lsa — asosiy kofta. */
export const wornOutfit = (s: GameState): OutfitName => { const o = s.outfit as OutfitName | undefined; return o && outfitOpen(s, o) ? o : 'default'; };
/** Yangi ochilgan, hali ko'rsatilmagan liboslar. */
export const freshOutfits = (s: GameState): OutfitRule[] => OUTFIT_RULES.filter((r) => r.goal > 0 && r.progress(s) >= r.goal && !(s.outfitsSeen ?? []).includes(r.id));
/** Bayram ko'rinishi: Yangi yil (20-dekabr – 5-yanvar) — qizil qalpoq, Chuseok (sentabr oxiri) — hanbok. */
export function seasonal(d = new Date()): Look | undefined {
  const m = d.getMonth() + 1, k = d.getDate();
  if ((m === 12 && k >= 20) || (m === 1 && k <= 5)) return 'newyear';
  return m === 9 && k >= 20 ? 'hanbok' : undefined;
}
/** Ilovadagi hamma Hori kiyadigan ko'rinish: tanlangan libos, tanlanmagan bo'lsa — bayram kiyimi yoki asosiy kofta. */
export const currentLook = (s: GameState, d?: Date): Look => { const o = wornOutfit(s); return o === 'default' ? seasonal(d) ?? o : o; };
