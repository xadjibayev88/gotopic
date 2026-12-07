import { beforeEach, describe, expect, it } from 'vitest';
process.env.SALUT_DB = ':memory:';
process.env.SESSION_SECRET = 'x'.repeat(40);
import { db, resetDbForTests } from './db.ts';
import { register } from './accounts.ts';
import { dueReminders, markSent, setReminderOptOut } from './retention.ts';

const H = 3600_000;
beforeEach(() => resetDbForTests());

function user(name: string, chat: string, updatedAt: number, streak: number) {
  const r = register(`${chat}@t.uz`, '12345678', name);
  if (!r.ok) throw new Error('reg');
  db().prepare("INSERT INTO identities (provider, subject, user_id) VALUES ('telegram', ?, ?)").run(chat, r.user.id);
  db().prepare('INSERT INTO progress (user_id, state, updated_at) VALUES (?, ?, ?)').run(r.user.id, JSON.stringify({ streak }), updatedAt);
  return r.user.id;
}

describe('retention reminders', () => {
  const noon = Date.parse('2026-12-03T07:00:00Z'); // 12:00 Toshkent
  it('streak reminder for 20–44h inactive, comeback at 2 days, none at night or twice a day', () => {
    const a = user('Aziza Karimova', '111', noon - 25 * H, 4);
    user('Bek', '222', noon - 50 * H, 0);
    user('Fresh', '333', noon - 2 * H, 3);
    const r = dueReminders(noon);
    expect(r.map((x) => [x.chat, x.kind])).toEqual([['111', 'streak'], ['222', 'comeback']]);
    expect(r[0].text).toContain('Aziza, 4 kunlik');
    expect(dueReminders(Date.parse('2026-12-02T18:00:00Z'))).toEqual([]); // 23:00 Toshkent
    markSent(a, noon);
    expect(dueReminders(noon + H).map((x) => x.chat)).toEqual(['222']);
    expect(setReminderOptOut('222', true)).toBe(true);
    expect(dueReminders(noon + H)).toEqual([]);
  });
});
