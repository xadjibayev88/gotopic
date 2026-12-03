// Mahalliy eslatmalar jadvali (Android ilovasi, AndroidNotify ko'prigi). Egasi buyrug'i 2026-12-03: ushlab qolish.
// Har ochilishda va dars tugaganda jadval qayta yoziladi — foydalanuvchi faol bo'lsa eslatmalar oldinga suriladi,
// kirmay qo'ysa: bugun 20:00 seriya xavfi, ertaga sovg'a, so'ng 2/3/5/7/14-kunlarda qaytarish xabarlari (kuniga ko'pi 1 ta).
import { loginGiftStatus, streakActiveToday, type GameState } from './game';

type Item = { id: number; at: number; title: string; body: string };
type Bridge = { available(): boolean; granted(): boolean; ask(): void; schedule(json: string): void };

const WORDS: [string, string][] = [
  ['보고 싶어', "sog'indim"], ['화이팅', "olg'a, uddalaysan!"], ['괜찮아', 'hammasi joyida'], ['대박', "zo'r!"],
  ['친구', "do'st"], ['꿈', 'orzu'], ['행복', 'baxt'], ['오늘', 'bugun'], ['시작', 'boshlanish'], ['사랑', 'sevgi'],
];

export function notifyBridge(): Bridge | null {
  const b = (window as unknown as { AndroidNotify?: Bridge }).AndroidNotify;
  try {
    return b && b.available() ? b : null;
  } catch {
    return null;
  }
}

function at(base: Date, addDays: number, hour: number): number {
  const d = new Date(base);
  d.setDate(d.getDate() + addDays);
  d.setHours(hour, 0, 0, 0);
  return d.getTime();
}

export function buildReminders(s: GameState, now = new Date()): Item[] {
  const items: Item[] = [];
  const name = s.name ? `${s.name.split(' ')[0]}, ` : '';
  const w = (k: number) => WORDS[(now.getDate() + k) % WORDS.length];
  if (!streakActiveToday(s, now) && now.getHours() < 20) {
    items.push(s.streak > 0
      ? { id: 1, at: at(now, 0, 20), title: `🔥 ${s.streak} kunlik seriyangiz yonib ketmasin!`, body: `${name}bugun 3 daqiqalik dars yetarli — seriyani saqlab qoling.` }
      : { id: 1, at: at(now, 0, 20), title: '📚 Bugungi dars kutmoqda', body: `${name}5 daqiqa koreyscha — har kuni oz-ozdan, natija katta.` });
  }
  const gift = loginGiftStatus(s, new Date(at(now, 1, 12)));
  items.push({ id: 2, at: at(now, 1, 19), title: `🎁 Kunlik sovg'a tayyor: ${gift.gift.icon} ${gift.gift.label}`,
    body: s.streak > 0 ? `Seriyangiz ${s.streak} kun — bugun ham davom ettiring!` : 'Kirib oling va bugungi darsni boshlang.' });
  const back: [number, string][] = [
    [2, 'Hori sizni sog\'indi 🐯'], [3, '3 kun bo\'ldi… so\'zlar esdan chiqmasin'], [5, 'Bir daqiqaga kiring — yangi lavhalar qo\'shildi 🎬'],
    [7, 'Bir hafta! Koreyscha sizni kutmoqda 🇰🇷'], [14, 'Qaytib keling — boshidan emas, qolgan joyingizdan davom etamiz'],
  ];
  back.forEach(([d, title], k) => {
    const [ko, uz] = w(k);
    items.push({ id: 10 + d, at: at(now, d, 19), title, body: `Kun so'zi: ${ko} — «${uz}». Bugun 5 daqiqa ajrating.` });
  });
  return items.filter((i) => i.at > now.getTime());
}

let last = '';
export function syncReminders(s: GameState): void {
  const b = notifyBridge();
  if (!b || !s.onboarded) return;
  const json = JSON.stringify(buildReminders(s));
  if (json === last) return;
  last = json;
  try {
    b.schedule(json);
  } catch {
    /* e'tiborsiz */
  }
}
