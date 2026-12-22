// Klip kadri (4:5) ichidan ko'rinadigan joy. «full» — butun bo'y; kanvas qutidan chiqib turadi, shunda sakrash va buyumlar kesilmaydi.
// «bust» — kichik o'lchamlarda yuz yaqinroq.
export type Frame = 'full' | 'bust';
const RATIO = 540 / 480;
/** Klipdagi kvadrat: chap, tepa, eni (klip eniga nisbatan). */
const SQUARE: Record<Frame, { x: number; y: number; w: number }> = {
  full: { x: 0.13, y: 0.17, w: 0.74 },
  bust: { x: 0.225, y: 0.13, w: 0.55 },
};
export const frameFor = (size: number): Frame => (size < 64 ? 'bust' : 'full');
/** Klip to'liq chizilganda qutiga nisbatan joyi (ulushda): left, top, width, height. */
export function place(f: Frame) {
  const s = SQUARE[f];
  return { left: -s.x / s.w, top: -(s.y * RATIO) / s.w, width: 1 / s.w, height: RATIO / s.w };
}
