// Foydalanuvchilarni saqlab qolish: Telegram orqali kirganlarga kuniga 2 ta eslatma (egasi buyrug'i, 2026-12-11):
// ertalab (10:00–13:00) va kechqurun (18:00–21:00, Toshkent). Bugun dars qilganlarga eslatma bormaydi.
// Matnlar almashib turadi: seriya xavfda, Hori kutyapti, bugungi dars, kun so'zi, TOPIK maslahati va
// (18-dekabrgacha, Super'siz foydalanuvchilarga) narx oshishi haqida eslatma.
// 30 kundan ko'p kirmaganlarga yuborilmaydi. /eslatma_off yoki tugma bilan o'chiriladi; botni bloklaganlar avtomatik o'chiriladi.
import { db } from './db.ts';
import { hikeAt, hikeActive, priceUzs } from './billing.ts';
import { ensureFriends, friendDone, friendList, learnerOf } from './friends.ts';
import { firstName, helpText, saverText } from './saver.ts';
import { cardAt, type DayCard } from './wordcard.ts';

const TZ_MS = 5 * 3600_000;
const H = 3600_000;
const D = 24 * H;
const WORDS: [string, string][] = [
  ['사랑', 'sevgi'], ['괜찮아', 'hammasi joyida'], ['보고 싶어', "sog'indim"], ['화이팅', "olg'a, uddalaysan!"], ['대박', "zo'r!"],
  ['고마워', 'rahmat'], ['친구', "do'st"], ['꿈', 'orzu'], ['행복', 'baxt'], ['시작', 'boshlanish'], ['오늘', 'bugun'], ['공부', "o'qish"],
  ['약속', "va'da"], ['노력', 'harakat'], ['희망', 'umid'], ['선생님', "o'qituvchi"],
];
const TIPS = [
  "TOPIK'da so'z boyligi hal qiladi: kuniga 10 ta so'z = oyiga 300 ta 💪",
  "Koreyslar «화이팅!» deb bir-birini ruhlantiradi — bugun siz ham o'zingizga ayting 😉",
  "Ovoz chiqarib o'qing: talaffuz shunda tez yaxshilanadi 🗣",
  "Har kuni 5 daqiqa — haftada bir marta 1 soatdan samaraliroq ⏱",
  "Xato qilishdan qo'rqmang: Hori har xatoni tushuntirib beradi 🐯",
];

let ready: unknown = null;
function ensure() {
  if (ready === db()) return;
  db().exec(`CREATE TABLE IF NOT EXISTS retention (user_id TEXT PRIMARY KEY, last_sent INTEGER NOT NULL DEFAULT 0, sent INTEGER NOT NULL DEFAULT 0, optout INTEGER NOT NULL DEFAULT 0)`);
  db().exec(`CREATE TABLE IF NOT EXISTS broadcasts (id TEXT NOT NULL, user_id TEXT NOT NULL, sent_at INTEGER NOT NULL, PRIMARY KEY (id, user_id))`);
  db().exec(`CREATE TABLE IF NOT EXISTS friend_tells (user_id TEXT PRIMARY KEY, at INTEGER NOT NULL)`);
  ready = db();
}

/** Ilova sozlamasi uchun: Telegram ulanganmi va eslatma yoqilganmi. */
export function reminderState(userId: string): { linked: boolean; on: boolean } {
  const chat = chatOf(userId);
  return { linked: !!chat, on: !!chat && !optedOut(userId) };
}
const chatOf = (userId: string) => (db().prepare("SELECT subject FROM identities WHERE provider = 'telegram' AND user_id = ? LIMIT 1").get(userId) as { subject: string } | undefined)?.subject;
const optedOut = (userId: string) => (ensure(), !!(db().prepare('SELECT optout FROM retention WHERE user_id = ?').get(userId) as { optout: number } | undefined)?.optout);
export function setReminders(userId: string, on: boolean) {
  ensure();
  db().prepare('INSERT INTO retention (user_id, optout) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET optout = excluded.optout').run(userId, on ? 0 : 1);
}
/** Xabar olishga rozi bo'lgan odamning Telegram chati (bo'lmasa null). */
export const reachable = (userId: string): string | null => (optedOut(userId) ? null : chatOf(userId) ?? null);

export function setReminderOptOut(chatId: string, off: boolean): boolean {
  ensure();
  const r = db().prepare("SELECT user_id FROM identities WHERE provider = 'telegram' AND subject = ?").get(chatId) as { user_id: string } | undefined;
  if (!r) return false;
  db().prepare('INSERT INTO retention (user_id, optout) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET optout = excluded.optout').run(r.user_id, off ? 1 : 0);
  return true;
}

export type ReminderKind = 'streak' | 'comeback' | 'lesson' | 'hike' | 'friend';
export interface Reminder { chat: string; userId: string; text: string; kind: ReminderKind; card?: DayCard | null }

/** Hozirgi eslatma «oynasi»: ertalab yoki kechqurun, va u boshlangan vaqt. */
function slotOf(now: number): { name: 'am' | 'pm'; start: number } | null {
  const local = now + TZ_MS;
  const hour = new Date(local).getUTCHours();
  const dayStart = Math.floor(local / D) * D - TZ_MS;
  if (hour >= 10 && hour < 13) return { name: 'am', start: dayStart + 10 * H };
  if (hour >= 18 && hour < 21) return { name: 'pm', start: dayStart + 18 * H };
  return null;
}

const som = (n: number) => n.toLocaleString('ru-RU').replace(/ /g, ' ');

/** «6 kun 5 soat» ko'rinishida qolgan vaqt. */
export function leftText(ms: number): string {
  if (ms <= 0) return '0 soat';
  const d = Math.floor(ms / D);
  const h = Math.floor((ms % D) / H);
  if (d >= 1) return `${d} kun${h ? ` ${h} soat` : ''}`;
  const m = Math.floor((ms % H) / 60_000);
  return `${h} soat${m ? ` ${m} daqiqa` : ''}`;
}

/** Hozir yuborilishi kerak bo'lgan eslatmalar (ko'pi bilan `limit` ta). */
export function dueReminders(now = Date.now(), limit = 300): Reminder[] {
  ensure();
  const slot = slotOf(now);
  if (!slot) return [];
  const todayStart = Math.floor((now + TZ_MS) / D) * D - TZ_MS;
  const rows = db().prepare(`SELECT i.subject AS chat, u.id AS uid, u.name AS name, COALESCE(p.updated_at, u.created_at) AS upd,
        CAST(json_extract(p.state, '$.streak') AS INTEGER) AS streak, COALESCE(r.sent, 0) AS sent,
        (SELECT expires_at FROM subscriptions s WHERE s.user_id = u.id) AS sub
      FROM identities i JOIN users u ON u.id = i.user_id LEFT JOIN progress p ON p.user_id = u.id
      LEFT JOIN retention r ON r.user_id = u.id
      WHERE i.provider = 'telegram' AND COALESCE(r.optout, 0) = 0 AND COALESCE(r.last_sent, 0) < ?
        AND COALESCE(p.updated_at, u.created_at) > ?
      ORDER BY upd DESC LIMIT ?`).all(slot.start, now - 30 * D, limit) as { chat: string; uid: string; name: string | null; upd: number; streak: number | null; sent: number; sub: number | null }[];
  const out: Reminder[] = [];
  const day = Math.floor((now + TZ_MS) / D);
  for (const r of rows) {
    const studiedToday = r.upd >= todayStart;
    if (studiedToday) continue; // bugun dars qilgan — bezovta qilmaymiz
    const away = now - r.upd;
    if (away > 6 * D && slot.name === 'pm') continue; // uzoq kirmaganlarga kuniga faqat bitta
    const first = firstName(r.name);
    const n = day * 2 + (slot.name === 'pm' ? 1 : 0) + r.sent;
    const card = cardAt(day * 2 + (slot.name === 'pm' ? 1 : 0));
    const [ko, uz] = card ? [card.word.w, card.word.m] : WORDS[n % WORDS.length];
    const word = `📖 Kun so'zi: <b>${ko}</b> — ${uz}`;
    const isSuper = (r.sub ?? 0) > now;
    // Narx oshishigacha: har ikkinchi eslatma (va oxirgi 2 kunda har biri) Super'siz foydalanuvchiga narx haqida.
    const hikeIn = hikeAt() - now;
    if (!isSuper && !hikeActive(now) && hikeIn > 0 && (n % 2 === 0 || hikeIn < 2 * D)) {
      out.push({ chat: r.chat, userId: r.uid, kind: 'hike', text: `⏳ <b>${first}, 18-dekabrdan Super narxi 2 barobar oshadi!</b>\n\nHozir 1 oy — atigi <b>${som(priceUzs('month', now))} so'm</b>. 18-dekabrdan — <b>${som(priceUzs('month', hikeAt()))} so'm</b>.\n\n⌛ Qoldi: <b>${leftText(hikeIn)}</b>\n\n🐯 Hori bilan cheksiz suhbat, Gemini Live va reklamasiz darslar — hozirgi narxda ulgurib qoling!` });
      continue;
    }
    if (!studiedToday && (r.streak ?? 0) >= 1 && away < 44 * H) {
      out.push({ chat: r.chat, userId: r.uid, kind: 'streak', text: `${saverText({ uid: r.uid, first, streak: r.streak ?? 0, day, mascot: 'Hori', morning: slot.name === 'am', friend: slot.name === 'pm' ? friendDone(r.uid, now) : null })}\n\n${word}`, card });
    } else if (away >= 44 * H) {
      out.push({ chat: r.chat, userId: r.uid, kind: 'comeback', text: `🐯 <b>${first}, Hori sizni sog'indi!</b>\n\nBugun bitta kichik dars — va TOPIK sari yana bir qadam.\n\n${word}\nBilarmidingiz? 😉`, card });
    } else {
      const pick = n % 3;
      const text = pick === 0
        ? `🐯 <b>${first}, Hori sizni kutyapti!</b>\n\nBugungi dars hali qolib ketyapti — 5 daqiqa yetadi ⏱\n\n${word}`
        : pick === 1
          ? `📚 <b>${first}, bugungi darsingiz tayyor!</b>\n\n${TIPS[n % TIPS.length]}\n\n${word}`
          : `🇰🇷 <b>${first}, bugun koreyschada yangi so'z o'rganamizmi?</b>\n\n${word}\n\nDarsni oching — Hori bilan mashq qiling 🐯`;
      out.push({ chat: r.chat, userId: r.uid, kind: 'lesson', text, card });
    }
  }
  return out;
}

/** Kechqurun: bugun dars qilgan odamga — do'stining soyaboni tugagan bo'lsa. Bir odamga ko'pi bilan 3 kunda bir marta. */
export function dueFriendHelp(now = Date.now(), limit = 200): Reminder[] {
  ensure();
  if (slotOf(now)?.name !== 'pm') return [];
  const rows = ensureFriends().prepare(`SELECT DISTINCT i.user_id AS uid, i.subject AS chat FROM identities i
      JOIN friends f ON f.a = i.user_id OR f.b = i.user_id
      LEFT JOIN retention r ON r.user_id = i.user_id LEFT JOIN friend_tells t ON t.user_id = i.user_id
      WHERE i.provider = 'telegram' AND COALESCE(r.optout, 0) = 0 AND COALESCE(t.at, 0) < ? LIMIT ?`).all(now - 3 * D, limit) as { uid: string; chat: string }[];
  const out: Reminder[] = [];
  for (const r of rows) {
    const me = learnerOf(r.uid, now);
    if (!me.today) continue;
    const f = friendList(r.uid, now).friends.find((x) => x.needsHelp && !x.gifted && x.streak >= 3);
    if (f) out.push({ chat: r.chat, userId: r.uid, kind: 'friend', text: helpText(firstName(me.name), f.name || "Do'stingiz", f.streak) });
  }
  return out;
}
export function markTold(userId: string, now = Date.now()) {
  ensure();
  db().prepare('INSERT INTO friend_tells (user_id, at) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET at = excluded.at').run(userId, now);
}

export function markSent(userId: string, now = Date.now()) {
  ensure();
  db().prepare('INSERT INTO retention (user_id, last_sent, sent) VALUES (?, ?, 1) ON CONFLICT(user_id) DO UPDATE SET last_sent = excluded.last_sent, sent = retention.sent + 1').run(userId, now);
}
export function markBlocked(userId: string) {
  ensure();
  db().prepare('INSERT INTO retention (user_id, optout) VALUES (?, 1) ON CONFLICT(user_id) DO UPDATE SET optout = 1').run(userId);
}

// ---------- Bir martalik e'lonlar (har foydalanuvchiga bir marta; qayta ishga tushganda davom etadi) ----------

export interface Broadcast { id: string; from: number; to: number; text: (now: number) => string }

/** Narx oshishi e'lonlari: darhol (11–17 dekabr) va oxirgi kun (17 dekabr). */
export function hikeBroadcasts(): Broadcast[] {
  const at = hikeAt();
  const price = (now: number) => `▫️ 1 hafta — <b>${som(priceUzs('week', now))}</b> → ${som(priceUzs('week', at))} so'm\n🔥 1 oy — <b>${som(priceUzs('month', now))}</b> → ${som(priceUzs('month', at))} so'm\n▫️ 3 oy — <b>${som(priceUzs('quarter', now))}</b> → ${som(priceUzs('quarter', at))} so'm`;
  return [
    {
      id: 'hike-announce-2026-12', from: 0, to: at - D,
      text: (now) => `📢 <b>Muhim e'lon: 18-dekabrdan Go Topic Super narxi 2 barobar oshadi!</b>\n\nHozirgi narxda obuna bo'lib ulgurib qoling 👇\n\n${price(now)}\n\n⌛ Qoldi: <b>${leftText(at - now)}</b>\n\n🐯 Super bilan: Hori AI ustoz, Gemini Live jonli suhbat, cheksiz xabarlar, reklamasiz darslar.\n\nObuna bo'lganlar uchun narx o'zgarmaydi — muddati tugaguncha.`,
    },
    {
      id: 'hike-lastday-2026-12', from: at - D, to: at,
      text: (now) => `⏰ <b>Oxirgi kun! Ertadan Super narxi 2 barobar oshadi.</b>\n\n${price(now)}\n\n⌛ Qoldi: <b>${leftText(at - now)}</b>\n\nHozirgi narx bugun yarim tungacha amal qiladi 👇`,
    },
  ];
}

/** E'lon hali yetmagan foydalanuvchilar (botni bloklamagan, eslatmani o'chirmagan). */
export function broadcastTargets(id: string, limit = 300): { chat: string; userId: string }[] {
  ensure();
  return db().prepare(`SELECT i.subject AS chat, i.user_id AS userId FROM identities i LEFT JOIN retention r ON r.user_id = i.user_id
      WHERE i.provider = 'telegram' AND COALESCE(r.optout, 0) = 0
        AND NOT EXISTS (SELECT 1 FROM broadcasts b WHERE b.id = ? AND b.user_id = i.user_id) LIMIT ?`).all(id, limit) as { chat: string; userId: string }[];
}
export function markBroadcast(id: string, userId: string, now = Date.now()) {
  ensure();
  db().prepare('INSERT OR IGNORE INTO broadcasts (id, user_id, sent_at) VALUES (?, ?, ?)').run(id, userId, now);
}
/** E'lon vaqti: faqat 10:00–21:00 (Toshkent), o'z oralig'ida. */
export function broadcastOpen(b: Broadcast, now = Date.now()): boolean {
  const hour = new Date(now + TZ_MS).getUTCHours();
  return now >= b.from && now < b.to && hour >= 10 && hour < 21;
}
