// Dars tugaganda maskot koreyscha maqtaydi — so'zlarni o'qiydigan o'sha ovoz bilan (engine/audio.ts speak).
import { useEffect } from 'react';
import { speak, stopSpeaking, ttsSupported } from './audio';

const WORDS = {
  perfect: ['참 잘했어요!', '최고예요!', '멋져요!'],
  done: ['잘했어요!', '수고했어요!', '좋아요!'],
} as const;

/** Navbat bilan almashadi (o'tilgan darslar soniga qarab), tasodifiy emas. */
export function praiseWord(perfect: boolean, n: number): string {
  const list = WORDS[perfect ? 'perfect' : 'done'];
  return list[Math.max(0, Math.floor(n)) % list.length];
}

const AFTER_FANFARE_MS = 1600; // avval tantana ovozi tugaydi
/** Natija sahnasida bir marta aytadi; foydalanuvchi o'tib ketsa — aytilmaydi. */
export function usePraise(on: boolean, perfect: boolean, n: number, rate: number): void {
  useEffect(() => {
    if (!on || !ttsSupported()) return;
    let said = false;
    const t = window.setTimeout(() => { said = true; speak(praiseWord(perfect, n), rate); }, AFTER_FANFARE_MS);
    return () => { clearTimeout(t); if (said) stopSpeaking(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
