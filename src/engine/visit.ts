// Statistika uchun anonim «kirish» belgisi: tasodifiy qurilma ID (shaxsiy ma'lumot emas).
// Ilova ochilganda, ko'rinib turgan paytda har 2 daqiqada va yopilayotganda yuboriladi — admin «hozir ilovada» sonini
// va ilovada o'tkazilgan vaqtni ko'radi.

function deviceId(): string {
  try {
    let id = localStorage.getItem('salut.device');
    if (!id || !/^[A-Za-z0-9_-]{12,64}$/.test(id)) {
      const b = new Uint8Array(16);
      crypto.getRandomValues(b);
      id = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      localStorage.setItem('salut.device', id);
    }
    return id;
  } catch {
    return '';
  }
}

function source(): 'web' | 'app' | 'tg' {
  const w = window as Window & { AndroidAuth?: unknown; AndroidAdMob?: unknown; Telegram?: { WebApp?: { initData?: string } } };
  if (w.Telegram?.WebApp?.initData || (window as Window & { __tgInitData?: string }).__tgInitData) return 'tg';
  if (w.AndroidAuth || w.AndroidAdMob || /; wv\)/.test(navigator.userAgent)) return 'app';
  return 'web';
}

// Faollik: oxirgi bosish/yozish/aylantirish yoki ovoz. Android WebView ilova yig'ilganda ham sahifani to'xtatmaydi
// (document.hidden o'zgarmaydi) — shu sabab vaqt va «onlayn» faqat foydalanuvchi haqiqatan ishlatayotganda sanaladi.
const ACTIVE_MS = 150_000;
let lastAct = Date.now();
const touch = () => { lastAct = Date.now(); };
const isActive = () => Date.now() - lastAct < ACTIVE_MS;

export function installVisitPing(): void {
  if (typeof window === 'undefined' || navigator.webdriver) return;
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']) window.addEventListener(ev, touch, { passive: true, capture: true });
  const ping = (closing = false) => {
    if (document.hidden && !closing) return;
    if (!closing && !isActive()) return; // ekran ochiq, lekin hech kim ishlatmayapti (yoki ilova fonda)
    const d = deviceId();
    if (!d) return;
    void fetch('./api/visit', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ d, s: source(), a: closing || isActive() ? 1 : 0 }),
      keepalive: true,
    }).catch(() => undefined);
  };
  // Telegram WebApp skripti yuklanishi uchun biroz kutamiz.
  window.setTimeout(() => ping(), 1500);
  window.setInterval(() => ping(), 2 * 60_000);
  // Ilova yopilayotganda (fon yoki boshqa ilovaga o'tilganda) oxirgi daqiqalar ham hisobga tushsin.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) touch();
    ping(document.hidden);
  });
}
