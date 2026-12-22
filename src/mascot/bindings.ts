// Butun ilovaga tegishli voqealar: Hori ovoz chiqarib o'qiyapti, foydalanuvchi qaytdi, internet uzildi.
import { onSpeechProgress } from '../engine/audio';
import { mascot } from './controller';
import { MascotEmotion } from './emotions';

/** Shundan uzoq yo'q bo'lsa, qaytganda salom beradi. */
const AWAY_MS = 120_000;

export function bindMascot(): () => void {
  let talking = false;
  let before = MascotEmotion.Blinking;
  // Ovoz boshlanganda og'zi gapiradi, tugagach avvalgi holatiga qaytadi. Tinglash mashqida Hori tinglayveradi.
  const speech = onSpeechProgress((p) => {
    if (!!p === talking) return;
    talking = !!p;
    if (talking) {
      before = mascot.current();
      if (before !== MascotEmotion.Listening) mascot.emit('speakStart');
    } else if (mascot.current() === MascotEmotion.Speaking) mascot.setContext(before);
  });
  let left = 0;
  const vis = () => {
    if (document.hidden) { left = Date.now(); return; }
    if (left && Date.now() - left > AWAY_MS) mascot.emit('returned');
    left = 0;
  };
  const off = () => mascot.emit('error', { say: 'Internet uzildi. Ulansangiz, davom etamiz.' });
  document.addEventListener('visibilitychange', vis);
  window.addEventListener('offline', off);
  return () => { speech(); document.removeEventListener('visibilitychange', vis); window.removeEventListener('offline', off); };
}
