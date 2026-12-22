// Qurilma darajasi. Avval bitta «lite» rejimi hamma narsani o'chirardi: Telegram'ning Android WebView'ida
// (asosiy platforma) birorta ham animatsiya ko'rinmasdi. Endi daraja ikkita:
//  lite — blur, og'ir soya va cheksiz bezak harakatlari yo'q; o'tishlar (transform/opacity) ishlaydi.
//         Barcha Android WebView'lar (ilova va Telegram) va o'zi yoqqanlar uchun.
//  weak — juda kuchsiz qurilma: siljish o'rniga faqat qisqa xiralashish, ketma-ket ochilish yo'q.
export type PerfTier = 'full' | 'lite' | 'weak';

export interface PerfInput {
  memory?: number;
  cores?: number;
  webview: boolean;
  /** localStorage «salut.lite»: '1' — yoqilgan, '0' — o'chirilgan. */
  saved: string | null;
}

export function perfTier({ memory = 8, cores = 8, webview, saved }: PerfInput): PerfTier {
  if (saved !== '0' && (memory <= 2 || cores <= 2)) return 'weak';
  if (webview || saved === '1') return 'lite';
  return saved !== '0' && (memory <= 3 || cores <= 3) ? 'lite' : 'full';
}

export function initPerf(): void {
  const root = document.documentElement.classList;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const w = window as Window & { AndroidAuth?: unknown; AndroidAdMob?: unknown };
  const webview = !!w.AndroidAuth || !!w.AndroidAdMob || /; wv\)/.test(navigator.userAgent);
  let saved: string | null = null;
  try {
    saved = localStorage.getItem('salut.lite');
  } catch {
    /* saqlash bloklangan */
  }
  const tier = perfTier({ memory: nav.deviceMemory, cores: navigator.hardwareConcurrency, webview, saved });
  if (webview) root.add('app');
  if (tier !== 'full') root.add('lite');
  if (tier === 'weak') root.add('weak');
}
