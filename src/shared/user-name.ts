// Foydalanuvchi ismi (username): ilova va server bitta qoida bilan tekshiradi.
export const NAME_MIN = 2, NAME_MAX = 24;

/** Bo'shliqlar bittaga tushadi, turli tutuq belgilari bir xil ' bo'ladi, ko'rinmas belgilar olib tashlanadi. */
export function tidyName(v: unknown): string {
  return String(v ?? '').normalize('NFC').replace(/[‘’`´]/g, "'").replace(/\p{Cf}/gu, '').replace(/\s+/g, ' ').trim();
}

/** Xato matni yoki null (ism yaraydi). */
export function nameProblem(name: string): string | null {
  const n = [...name].length;
  if (n < NAME_MIN) return "Ism kamida 2 ta belgidan iborat bo'lsin";
  if (n > NAME_MAX) return "Ism 24 ta belgidan oshmasin";
  if (!/^[\p{L}\p{M}\p{N} '._-]+$/u.test(name) || !/[\p{L}\p{N}]/u.test(name)) return "Ismda faqat harf, raqam, bo'sh joy va . _ - ' belgilari bo'lsin";
  return null;
}
