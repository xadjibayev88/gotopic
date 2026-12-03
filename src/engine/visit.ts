// Statistika uchun anonim «kirish» belgisi: tasodifiy qurilma ID (shaxsiy ma'lumot emas).
// Ilova ochilganda, ishlatilayotganda har 1 daqiqada va yopilayotganda yuboriladi — admin «hozir ilovada» sonini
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
const ACTIVE_MS = 120_000;
const TICK_MS = 5_000;
const PING_MS = 60_000;
let lastAct = Date.now();
const touch = () => { lastAct = Date.now(); };
const isActive = () => !document.hidden && Date.now() - lastAct < ACTIVE_MS;

// Faol soniyalar qurilmaning o'zida sanaladi va yuboriladi; server qabul qilmagan (tarmoq, 429) soniyalar keyingi signalga qo'shiladi.
let pending = 0;
let lastTick = Date.now();
function tick() {
  const now = Date.now();
  const dt = Math.min(now - lastTick, TICK_MS * 2); // telefon uxlab qolgan bo'lsa — katta sakrash sanalmaydi
  lastTick = now;
  if (isActive()) pending += dt / 1000;
}

export function installVisitPing(): void {
  if (typeof window === 'undefined' || navigator.webdriver) return;
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll', 'input']) window.addEventListener(ev, touch, { passive: true, capture: true });
  // Ovoz/video eshitilayotgan payt ham faollik (masalan, darsdagi talaffuz). Ovozsiz yoki takrorlanuvchi fon videolari
  // (sahnalardagi autoplay muted loop) hisobga olinmaydi — aks holda ekran ochiq qolsa vaqt to'xtovsiz o'saveradi.
  const onMedia = (e: Event) => {
    const m = e.target as HTMLMediaElement | null;
    if (m && !m.muted && !m.loop && !m.paused && m.volume > 0) touch();
  };
  for (const ev of ['play', 'timeupdate']) document.addEventListener(ev, onMedia, { passive: true, capture: true });
  let sending = false;
  const ping = (closing = false) => {
    tick();
    if (!closing && !isActive()) return; // ekran ochiq, lekin hech kim ishlatmayapti (yoki ilova fonda)
    const d = deviceId();
    if (!d || (sending && !closing)) return;
    const t = Math.floor(pending);
    if (closing && t <= 0) return;
    const body = JSON.stringify({ d, s: source(), a: 1, t, c: closing ? 1 : 0 });
    if (closing) {
      pending -= t; // sahifa yopilyapti — javobni kutib bo'lmaydi
      void fetch('./api/visit', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => undefined);
      return;
    }
    sending = true;
    fetch('./api/visit', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body, keepalive: true })
      .then((r) => { if (r.ok) pending = Math.max(0, pending - t); })
      .catch(() => undefined)
      .finally(() => { sending = false; });
  };
  window.setInterval(tick, TICK_MS);
  // Telegram WebApp skripti yuklanishi uchun biroz kutamiz.
  window.setTimeout(() => ping(), 1500);
  window.setInterval(() => ping(), PING_MS);
  // Ilova yopilayotganda (fon yoki boshqa ilovaga o'tilganda) oxirgi soniyalar ham hisobga tushsin; fonda vaqt sanalmaydi.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      ping(true);
    } else {
      lastTick = Date.now();
      touch();
      ping();
    }
  });
  window.addEventListener('pagehide', () => ping(true));
}
