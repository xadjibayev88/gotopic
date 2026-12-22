// Sahifalar ishlatadigan qisqa buyruqlar. Holatning o'zi bitta joyda — MascotController (src/mascot/controller.ts).
import type { LegacyEmotion } from '../../mascot/alias';
import { toEmotion, type AnyEmotion } from '../../mascot/alias';
import { mascot, useMascot } from '../../mascot/controller';

export type PalMood = 'idle' | 'happy' | 'cheer' | 'love' | 'sad' | 'shock' | 'think' | 'sleep' | 'wink' | 'listen' | 'talk' | 'curious'
  | 'angry' | 'proud' | 'laugh' | 'cool' | 'shy' | 'silly' | 'nervous' | 'star' | 'encourage' | 'levelup';
/** Maskot kayfiyati yoki to'g'ridan-to'g'ri Hori emotsiyasi. */
export type Mood = PalMood | AnyEmotion | LegacyEmotion;

/** Kayfiyat: `ms` berilsa — reaksiya (tugagach holatga qaytadi), berilmasa — turg'un holat. */
export function palMood(mood: Mood, ms = 0) {
  if (ms > 0) mascot.play(toEmotion(mood), { ms });
  else mascot.setContext(toEmotion(mood));
}
/** Maskot gap aytadi (pufakcha), ixtiyoriy kayfiyat bilan. */
export function palSay(text: string, mood: Mood = 'happy', ms = 5200) {
  mascot.speak(text, ms);
  mascot.play(toEmotion(mood), { ms });
}
export const palHush = () => mascot.speak(null);
export const currentMood = () => mascot.get().emotion;
export function usePal() {
  const s = useMascot();
  return { mood: s.emotion, say: s.say, sayId: s.sayId, turn: s.turn };
}

// Ko'zlar barmoq/sichqoncha tomonga qaraydi: chizilgan (SVG) maskotlar uchun CSS o'zgaruvchilari yoziladi.
let tracking = false;
export function startPalEyes() {
  if (tracking || typeof window === 'undefined') return;
  tracking = true;
  let raf = 0;
  let px = window.innerWidth / 2;
  let py = window.innerHeight / 2;
  const apply = () => {
    raf = 0;
    document.querySelectorAll<HTMLElement>('.pal').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const dx = px - (r.left + r.width / 2);
      const dy = py - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 260);
      el.style.setProperty('--ex', ((dx / d) * k * 6).toFixed(2));
      el.style.setProperty('--ey', ((dy / d) * k * 5).toFixed(2));
    });
  };
  const on = (x: number, y: number) => { px = x; py = y; if (!raf) raf = requestAnimationFrame(apply); };
  window.addEventListener('pointermove', (e) => on(e.clientX, e.clientY), { passive: true });
  window.addEventListener('pointerdown', (e) => on(e.clientX, e.clientY), { passive: true });
}
