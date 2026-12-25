// Eski chaqiruvlar uchun ko'prik: hammasi yangi GotopicMascot orqali chiziladi (src/mascot).
import type { CSSProperties } from 'react';
import { toEmotion } from '../mascot/alias';
import { EMOTION_META } from '../mascot/emotions';
import { dressPoster } from '../mascot/dress';
import type { Frame } from '../mascot/frame';
import { GotopicMascot, type MASCOT_SIZES } from '../mascot/GotopicMascot';
import { posterUrl, preload } from '../mascot/player';
import { thrifty } from '../engine/calm';
import type { EmotionName } from './emotions';
import type { OutfitName } from './outfits';

export const stillUrl = (e: EmotionName) => posterUrl(EMOTION_META[toEmotion(e)].clip);
export const wearUrl = (o: OutfitName) => (o === 'default' ? undefined : dressPoster(o, 'idle')) ?? posterUrl('idle');
/** Bosh sahifada bo'sh vaqtda faqat eng kerakli uch klip olinadi; qolgani dars boshlanganda (har klip ~160 KB, trafik bekorga ketmasin). */
export const preloadHori = () => { if (!thrifty()) void preload(['idle', 'happy', 'sad']); };
export const preloadHoriLesson = () => { if (!thrifty()) void preload(['happy', 'sad', 'thinking', 'motivation', 'listening', 'excited', 'victory']); };

export type HoriProps = {
  emotion?: EmotionName; outfit?: OutfitName; size?: number | keyof typeof MASCOT_SIZES; interactive?: boolean; animation?: 'auto' | 'still';
  react?: { emotion: EmotionName; ms?: number; key: number | string }; frame?: Frame; speed?: number; className?: string; style?: CSSProperties; label?: string; onTap?: () => void;
};
export function HoriMascot({ emotion = 'idle', animation = 'auto', ...p }: HoriProps) {
  return <GotopicMascot {...p} emotion={emotion} animated={animation === 'auto'} />;
}
