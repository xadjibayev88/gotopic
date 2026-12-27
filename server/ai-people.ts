// Boshqaruv panelining «AI: kim va qancha» bo'limi: bugun AI'dan kim foydalandi, qancha so'rov, token va daqiqa ketdi.
// Kun — AI kvotasining kuni (UTC, Toshkentda 05:00 da yangilanadi). Suhbat matni bu yerga tushmaydi, faqat sonlar.
import { db } from './db.ts';
import { aiUsageTotal, type AiUsage } from './ai-quota.ts';

const DAY_MS = 86_400_000;
/** So'rovlar orasi shundan oshsa — yangi suhbat: oradagi vaqt hisobga kirmaydi. */
const GAP_MS = 2 * 60_000;
/** Bitta so'rovning o'zi uchun qo'shiladigan vaqt (javobni eshitish). */
const TAIL_MS = 15_000;
/** Shu vaqt ichida so'rov yuborgan odam «hozir gaplashyapti». */
const NOW_MS = 3 * 60_000;
const TOP = 30;

export interface AiPerson {
  name: string;
  requests: number;
  tokens: number;
  /** Taxminiy faol daqiqa: ketma-ket so'rovlar orasidagi vaqt. */
  mins: number;
  /** Jonli rejim: server o'lchagan soniya va ilova bildirgan token (kunlik so'rov chegarasiga kirmaydi). */
  liveSecs: number;
  liveTokens: number;
  lastAt: number;
  now: boolean;
}
export interface AiPeople {
  used: number;
  limit: number;
  tokens: number;
  tokenLimit: number;
  /** Eng ko'p to'lgan chegara, foizda (so'rov, token yoki nutq). */
  percent: number;
  perPerson: number;
  resetAt: number;
  total: number;
  people: AiPerson[];
  /** Bugungi jonli suhbatlar jami. */
  liveToday: { talks: number; secs: number; tokens: number };
  /** Oxirgi 7 kun, bugun oxirida. */
  week: { requests: number; people: number }[];
}

let readyFor: unknown = null;
function ensure() {
  if (readyFor === db()) return;
  db().exec(`CREATE TABLE IF NOT EXISTS ai_live_use (
    day TEXT NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    secs INTEGER NOT NULL DEFAULT 0,
    tokens INTEGER NOT NULL DEFAULT 0,
    talks INTEGER NOT NULL DEFAULT 0,
    last_at INTEGER NOT NULL,
    PRIMARY KEY (day, user_id)
  )`);
  readyFor = db();
}
const dayKey = (at: number) => new Date(at).toISOString().slice(0, 10);

/** Jonli suhbat tugadi. `use` — ilovadan: [javoblar, jami token, eng kattasi, soniya]. */
export function recordLive(userId: string, ms: number, use: unknown, now = Date.now()): void {
  ensure();
  const sum = Array.isArray(use) ? Number(use[1]) : 0;
  const tokens = Number.isFinite(sum) && sum > 0 && sum < 1e8 ? Math.round(sum) : 0;
  db().prepare(`INSERT INTO ai_live_use (day, user_id, secs, tokens, talks, last_at) VALUES (?, ?, ?, ?, 1, ?)
    ON CONFLICT(day, user_id) DO UPDATE SET secs = secs + excluded.secs, tokens = tokens + excluded.tokens, talks = talks + 1, last_at = excluded.last_at`)
    .run(dayKey(now), userId, Math.max(0, Math.round(ms / 1000)), tokens, now);
}

/** Vaqt bo'yicha tartiblangan so'rovlardan faol vaqt: uzoq tanaffuslar hisoblanmaydi. */
export function activeMs(times: readonly number[]): number {
  let sum = times.length ? TAIL_MS : 0;
  for (let i = 1; i < times.length; i++) {
    const gap = times[i] - times[i - 1];
    sum += gap <= GAP_MS ? gap : TAIL_MS;
  }
  return sum;
}

const firstName = (name: string) => (name || 'Foydalanuvchi').split(/\s+/)[0].slice(0, 24);

export function aiPeople(perPerson: number, now = Date.now()): AiPeople {
  ensure();
  const day = dayKey(now);
  const total = aiUsageTotal(now);
  const usage = db().prepare(`SELECT q.subject_id AS id, u.name AS name, q.requests AS requests, q.tokens AS tokens
    FROM ai_quota_usage q JOIN users u ON u.id = q.subject_id WHERE q.day = ? AND q.scope_type = 'subject'`)
    .all(day) as { id: string; name: string; requests: number; tokens: number }[];
  const live = db().prepare(`SELECT l.user_id AS id, u.name AS name, l.secs AS secs, l.tokens AS tokens, l.last_at AS at
    FROM ai_live_use l JOIN users u ON u.id = l.user_id WHERE l.day = ?`)
    .all(day) as { id: string; name: string; secs: number; tokens: number; at: number }[];
  const times = new Map<string, number[]>();
  for (const r of db().prepare('SELECT user_id AS id, created_at AS at FROM ai_quota_reservations WHERE day = ? ORDER BY created_at').all(day) as { id: string; at: number }[]) {
    const list = times.get(r.id);
    if (list) list.push(r.at); else times.set(r.id, [r.at]);
  }
  const rows = new Map<string, AiPerson>();
  for (const r of usage) {
    const at = times.get(r.id) ?? [];
    rows.set(r.id, { name: firstName(r.name), requests: Number(r.requests), tokens: Number(r.tokens), mins: Math.round(activeMs(at) / 60_000), liveSecs: 0, liveTokens: 0, lastAt: at.at(-1) ?? 0, now: false });
  }
  for (const r of live) {
    const base = rows.get(r.id) ?? { name: firstName(r.name), requests: 0, tokens: 0, mins: 0, liveSecs: 0, liveTokens: 0, lastAt: 0, now: false };
    rows.set(r.id, { ...base, liveSecs: Number(r.secs), liveTokens: Number(r.tokens), lastAt: Math.max(base.lastAt, Number(r.at)) });
  }
  const people = [...rows.values()]
    .map((p) => ({ ...p, now: now - p.lastAt < NOW_MS }))
    .sort((a, b) => Number(b.now) - Number(a.now) || b.requests - a.requests || b.liveSecs - a.liveSecs);
  const percent = total ? Math.max(...(Object.keys(total.limit) as (keyof AiUsage)[]).map((k) => (total.limit[k] > 0 ? (total.used[k] / total.limit[k]) * 100 : 0))) : 0;
  const week = Array.from({ length: 7 }, (_, i) => {
    const r = db().prepare(`SELECT COALESCE(SUM(CASE WHEN scope_type = 'global' THEN requests END), 0) AS requests,
      COUNT(CASE WHEN scope_type = 'subject' THEN 1 END) AS people FROM ai_quota_usage WHERE day = ?`)
      .get(dayKey(now - (6 - i) * DAY_MS)) as { requests: number; people: number };
    return { requests: Number(r.requests), people: Number(r.people) };
  });
  const lt = db().prepare('SELECT COALESCE(SUM(talks), 0) AS talks, COALESCE(SUM(secs), 0) AS secs, COALESCE(SUM(tokens), 0) AS tokens FROM ai_live_use WHERE day = ?')
    .get(day) as { talks: number; secs: number; tokens: number };
  return {
    liveToday: { talks: Number(lt.talks), secs: Number(lt.secs), tokens: Number(lt.tokens) },
    used: total?.used.requests ?? 0,
    limit: total?.limit.requests ?? 0,
    tokens: total?.used.tokens ?? 0,
    tokenLimit: total?.limit.tokens ?? 0,
    percent: Math.min(100, Math.round(percent * 10) / 10),
    perPerson,
    resetAt: Date.parse(`${day}T00:00:00Z`) + DAY_MS,
    total: people.length,
    people: people.slice(0, TOP),
    week,
  };
}
