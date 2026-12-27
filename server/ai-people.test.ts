import { beforeEach, describe, expect, it } from 'vitest';

process.env.SALUT_DB = ':memory:';
const { db } = await import('./db.ts');
const { activeMs, aiPeople, recordLive } = await import('./ai-people.ts');

const NOW = Date.parse('2026-12-27T15:00:00Z');
const user = (id: string, name: string) => db().prepare('INSERT INTO users (id, email, name, password_hash, google_sub, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, `${id}@x.uz`, name, null, null, NOW);
const use = (day: string, id: string | null, requests: number, tokens = 0) => db().prepare('INSERT INTO ai_quota_usage (day, scope_key, scope_type, subject_id, requests, tokens) VALUES (?, ?, ?, ?, ?, ?)')
  .run(day, id ? `subject:${id}` : 'global', id ? 'subject' : 'global', id, requests, tokens);
const ask = (id: string, at: number) => db().prepare(`INSERT INTO ai_quota_reservations (request_id, user_id, day, reserved_requests, reserved_tokens, reserved_stt_audio_seconds, reserved_tts_characters, reserved_tts_audio_seconds, status, created_at)
  VALUES (?, ?, '2026-12-27', 1, 0, 0, 0, 0, 'settled', ?)`).run(`${id}-${at}`, id, at);

describe('activeMs', () => {
  it('counts time between close requests and skips long breaks', () => {
    expect(activeMs([])).toBe(0);
    expect(activeMs([0, 30_000, 60_000])).toBe(75_000);
    expect(activeMs([0, 30_000, 3_600_000])).toBe(60_000);
  });
});

describe('aiPeople', () => {
  beforeEach(() => {
    aiPeople(300, NOW); // jadvallar tayyor bo'lsin
    db().exec('DELETE FROM ai_live_use; DELETE FROM ai_quota_reservations; DELETE FROM ai_quota_usage; DELETE FROM users;');
    user('a', 'Ali Valiyev'); user('b', 'Bek'); user('c', 'Ziyoda');
  });
  it('shows who used how much, with people talking now first', () => {
    use('2026-12-27', null, 55, 9000); use('2026-12-27', 'a', 50, 8000); use('2026-12-27', 'b', 5, 1000);
    ask('a', NOW - 3_600_000); ask('a', NOW - 3_540_000); ask('b', NOW - 60_000);
    const r = aiPeople(300, NOW);
    expect(r.people.map((p) => [p.name, p.requests, p.now])).toEqual([['Bek', 5, true], ['Ali', 50, false]]);
    expect(r.people[1].mins).toBe(1);
    expect(r.total).toBe(2);
    expect(r.resetAt).toBe(Date.parse('2026-12-28T00:00:00Z'));
    expect(r.week.at(-1)).toEqual({ requests: 55, people: 2 });
  });
  it('adds live time even for a person with no ordinary requests and ignores broken numbers', () => {
    recordLive('c', 72_000, [6, 52_720, 10_461, 70], NOW - 600_000);
    recordLive('c', 8_000, 'x', NOW - 500_000);
    expect(aiPeople(300, NOW).people).toEqual([{ name: 'Ziyoda', requests: 0, tokens: 0, mins: 0, liveSecs: 80, liveTokens: 52_720, lastAt: NOW - 500_000, now: false }]);
  });
  it('sums live talks of the day', () => {
    recordLive('a', 60_000, [3, 1000, 1, 60], NOW); recordLive('c', 30_000, null, NOW);
    expect(aiPeople(300, NOW).liveToday).toEqual({ talks: 2, secs: 90, tokens: 1000 });
  });
  it('never exposes ids or emails', () => {
    use('2026-12-27', 'a', 1);
    expect(JSON.stringify(aiPeople(300, NOW))).not.toMatch(/@x\.uz|Valiyev/);
  });
});
