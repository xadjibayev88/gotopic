import { beforeEach, describe, expect, it } from 'vitest';
process.env.SALUT_DB = ':memory:';
process.env.SESSION_SECRET = 'x'.repeat(40);
import { db, resetDbForTests } from './db.ts';
import { register } from './accounts.ts';
import { broadcastOpen, broadcastTargets, dueReminders, hikeBroadcasts, markBroadcast, markSent, setReminderOptOut } from './retention.ts';
import { priceUzs } from './billing.ts';

const H = 3600_000;
beforeEach(() => resetDbForTests());

function user(name: string, chat: string, updatedAt: number, streak: number) {
  const r = register(`${chat}@t.uz`, '12345678', name);
  if (!r.ok) throw new Error('reg');
  db().prepare("INSERT INTO identities (provider, subject, user_id) VALUES ('telegram', ?, ?)").run(chat, r.user.id);
  db().prepare('INSERT INTO progress (user_id, state, updated_at) VALUES (?, ?, ?)').run(r.user.id, JSON.stringify({ streak }), updatedAt);
  return r.user.id;
}

describe('retention reminders (after the price hike)', () => {
  const noon = Date.parse('2026-12-21T07:00:00Z'); // 12:00 Toshkent
  const eve = noon + 7 * H; // 19:00 Toshkent
  it('streak / comeback / lesson, twice a day, none at night or for those who studied today', () => {
    const a = user('Aziza Karimova', '111', noon - 25 * H, 4);
    user('Bek', '222', noon - 50 * H, 0);
    user('Fresh', '333', noon - 2 * H, 3); // bugun 10:00 da o'qigan
    user('Lola', '444', noon - 14 * H, 0); // kecha kechqurun o'qigan
    const r = dueReminders(noon);
    expect(r.map((x) => [x.chat, x.kind]).sort()).toEqual([['111', 'streak'], ['222', 'comeback'], ['444', 'lesson']]);
    const saver = r.find((x) => x.chat === '111')!.text; // matn har kuni boshqacha, lekin ism va seriya har doim bor
    expect(saver).toContain('Aziza');
    expect(saver).toContain('4 kunlik');
    expect(dueReminders(noon - 10 * H)).toEqual([]); // 02:00 Toshkent
    expect(dueReminders(noon + 3 * H)).toEqual([]); // 15:00 — oyna yo'q
    markSent(a, noon);
    expect(dueReminders(noon + H).map((x) => x.chat)).not.toContain('111'); // ertalabgi oynada bir marta
    expect(dueReminders(eve).map((x) => x.chat)).toContain('111'); // kechqurun yana
    expect(setReminderOptOut('222', true)).toBe(true);
    expect(dueReminders(eve).map((x) => x.chat)).not.toContain('222');
  });
});

describe('price hike', () => {
  it('doubles prices from 18 Dec (Tashkent)', () => {
    const before = Date.parse('2026-12-17T18:59:00Z');
    const after = Date.parse('2026-12-17T19:00:00Z'); // 18-dekabr 00:00 Toshkent
    expect(priceUzs('month', before)).toBe(69_000);
    expect(priceUzs('month', after)).toBe(138_000);
    expect(priceUzs('week', after)).toBe(78_000);
  });
  it('reminds non-Super users about the hike before 18 Dec, and broadcasts once per user', () => {
    const noon = Date.parse('2026-12-12T07:00:00Z');
    const u = user('Aziza', '111', noon - 25 * H, 4);
    const r = dueReminders(noon);
    expect(r.length).toBe(1);
    const kinds = new Set([r[0].kind, ...dueReminders(noon + 7 * H).map((x) => x.kind)]);
    expect(kinds.has('hike')).toBe(true);
    const [announce, last] = hikeBroadcasts();
    expect(broadcastOpen(announce, noon)).toBe(true);
    expect(broadcastOpen(last, noon)).toBe(false);
    expect(broadcastOpen(last, Date.parse('2026-12-17T07:00:00Z'))).toBe(true);
    expect(announce.text(noon)).toContain('69 000');
    expect(announce.text(noon)).toContain('138 000');
    expect(broadcastTargets(announce.id).map((t) => t.userId)).toEqual([u]);
    markBroadcast(announce.id, u, noon);
    expect(broadcastTargets(announce.id)).toEqual([]);
  });
});
