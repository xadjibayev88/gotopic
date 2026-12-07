// Foydalanuvchilarni saqlab qolish: Telegram orqali kirganlarga kuniga ko'pi bilan 1 ta eslatma (egasi buyrug'i, 2026-12-02).
// - Seriya xavfda: oxirgi dars 20–44 soat oldin bo'lsa — «🔥 N kunlik seriyangiz bugun yonib ketadi».
// - Qaytarish: 2 va 5 kun kirmaganlarga — «Hori sizni sog'indi» + kun so'zi.
// Faqat 10:00–21:00 (Toshkent). /eslatma_off yoki tugma bilan o'chiriladi; botni bloklaganlar avtomatik o'chiriladi.
import { db } from './db.ts';

const TZ_MS = 5 * 3600_000;
const H = 3600_000;
const WORDS: [string, string][] = [
  ['사랑', 'sevgi'], ['괜찮아', 'hammasi joyida'], ['보고 싶어', "sog'indim"], ['화이팅', 'olg\'a, uddalaysan!'], ['대박', "zo'r!"],
  ['고마워', 'rahmat'], ['친구', "do'st"], ['꿈', 'orzu'], ['행복', 'baxt'], ['시작', 'boshlanish'], ['오늘', 'bugun'], ['공부', "o'qish"],
];

let ready: unknown = null;
function ensure() {
  if (ready === db()) return;
  db().exec(`CREATE TABLE IF NOT EXISTS retention (user_id TEXT PRIMARY KEY, last_sent INTEGER NOT NULL DEFAULT 0, sent INTEGER NOT NULL DEFAULT 0, optout INTEGER NOT NULL DEFAULT 0)`);
  ready = db();
}

export function setReminderOptOut(chatId: string, off: boolean): boolean {
  ensure();
  const r = db().prepare("SELECT user_id FROM identities WHERE provider = 'telegram' AND subject = ?").get(chatId) as { user_id: string } | undefined;
  if (!r) return false;
  db().prepare('INSERT INTO retention (user_id, optout) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET optout = excluded.optout').run(r.user_id, off ? 1 : 0);
  return true;
}

export interface Reminder { chat: string; userId: string; text: string; kind: 'streak' | 'comeback' }

/** Hozir yuborilishi kerak bo'lgan eslatmalar (ko'pi bilan `limit` ta). */
export function dueReminders(now = Date.now(), limit = 150): Reminder[] {
  ensure();
  const hour = new Date(now + TZ_MS).getUTCHours();
  if (hour < 10 || hour >= 21) return [];
  const rows = db().prepare(`SELECT i.subject AS chat, u.id AS uid, u.name AS name, p.updated_at AS upd,
        CAST(json_extract(p.state, '$.streak') AS INTEGER) AS streak, COALESCE(r.last_sent, 0) AS last_sent, COALESCE(r.sent, 0) AS sent
      FROM identities i JOIN users u ON u.id = i.user_id JOIN progress p ON p.user_id = u.id
      LEFT JOIN retention r ON r.user_id = u.id
      WHERE i.provider = 'telegram' AND COALESCE(r.optout, 0) = 0 AND p.updated_at < ? AND p.updated_at > ? AND COALESCE(r.last_sent, 0) < ?
      ORDER BY p.updated_at DESC LIMIT ?`).all(now - 20 * H, now - 6 * 24 * H, now - 22 * H, limit) as { chat: string; uid: string; name: string | null; upd: number; streak: number | null; last_sent: number; sent: number }[];
  const out: Reminder[] = [];
  for (const r of rows) {
    const away = now - r.upd;
    const first = (r.name || '').split(/\s+/)[0].slice(0, 20) || "do'stim";
    const [ko, uz] = WORDS[(Math.floor(now / (24 * H)) + r.sent) % WORDS.length];
    if (away < 44 * H && (r.streak ?? 0) >= 1) {
      out.push({ chat: r.chat, userId: r.uid, kind: 'streak', text: `🔥 <b>${esc(first)}, ${r.streak} kunlik seriyangiz bugun yonib ketadi!</b>\n\n2 daqiqalik dars bilan saqlab qoling — Hori kutyapti 🐯\n\n📖 Bugungi so'z: <b>${ko}</b> — ${uz}` });
    } else if ((away >= 44 * H && away < 72 * H) || (away >= 5 * 24 * H && away < 6 * 24 * H)) {
      out.push({ chat: r.chat, userId: r.uid, kind: 'comeback', text: `🐯 <b>${esc(first)}, Hori sizni sog'indi!</b>\n\nBugun bitta kichik dars — va TOPIK sari yana bir qadam.\n\n📖 Kun so'zi: <b>${ko}</b> — ${uz}\nBilarmidingiz? 😉` });
    }
  }
  return out;
}

export function markSent(userId: string, now = Date.now()) {
  ensure();
  db().prepare('INSERT INTO retention (user_id, last_sent, sent) VALUES (?, ?, 1) ON CONFLICT(user_id) DO UPDATE SET last_sent = excluded.last_sent, sent = retention.sent + 1').run(userId, now);
}
export function markBlocked(userId: string) {
  ensure();
  db().prepare('INSERT INTO retention (user_id, optout) VALUES (?, 1) ON CONFLICT(user_id) DO UPDATE SET optout = 1').run(userId);
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
