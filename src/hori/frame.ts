// Kadr o'lchamlari: 3D kanvas, zaxira rasm va yozib olish vositasi bir xil hisobni ishlatadi, shuning uchun almashganda sakramaydi.
export type Frame = 'full' | 'bust';
/** Kanvas quti (size) dan katta: sakrash va zarralar kesilmaydi. Qiymatlar quti ulushida. */
export const FRAME: Record<Frame, { w: number; h: number; left: number; top: number; unit: number; base: number }> = {
  full: { w: 1.7, h: 1.7, left: -.35, top: -.5, unit: 1 / 2.12, base: 1.7 - .22 },
  bust: { w: 1.24, h: 1.24, left: -.12, top: -.24, unit: 1 / 1.34, base: 1.24 + .60 },
};
export const frameFor = (size: number): Frame => (size < 84 ? 'bust' : 'full');

/** 3D vaqtincha o'chirilgan bo'lsa — qachongacha (ms). */
export const OFF_KEY = 'gotopic.hori.off';
