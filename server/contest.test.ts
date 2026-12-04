import { beforeEach, describe, expect, it } from 'vitest';
process.env.SALUT_DB = ':memory:';
process.env.SESSION_SECRET = 'x'.repeat(40);
import { db, resetDbForTests } from './db.ts';
import { register } from './accounts.ts';
import { LEAGUES } from '../src/engine/game.ts';
import { LEAGUE_NAMES, CONTEST, contestReportDue, contestStandings, contestText, markContestSent } from './contest.ts';

beforeEach(() => resetDbForTests());
const D = 86400_000;

function user(name: string, xp: number, createdAt: number) {
  const r = register(`${name}@t.uz`, '12345678', name);
  if (!r.ok) throw new Error('reg');
  db().prepare('UPDATE users SET created_at = ? WHERE id = ?').run(createdAt, r.user.id);
  db().prepare('INSERT INTO progress (user_id, state, updated_at) VALUES (?, ?, ?)').run(r.user.id, JSON.stringify({ xp, streak: 3, league: { tier: 1, weeklyXp: 40 } }), CONTEST.start);
  return r.user.id;
}
const setXp = (id: string, xp: number) => db().prepare('UPDATE progress SET state = json_set(state, \'$.xp\', ?) WHERE user_id = ?').run(xp, id);

describe('turnir konkursi', () => {
  it('counts only XP earned during the contest, newcomers from zero, and freezes at the end', () => {
    const old = user('Aziza', 1000, CONTEST.start - 30 * D);
    const fresh = user('Bek', 30, CONTEST.start + D);
    contestStandings(CONTEST.start + 2 * D);              // baseline snapshot
    setXp(old, 1120);
    setXp(fresh, 90);
    const s = contestStandings(CONTEST.start + 3 * D);
    expect(s.rows.map((r) => [r.name, r.score])).toEqual([['Aziza', 120], ['Bek', 90]]);
    expect(s.rows[0].league).toBe(LEAGUES[1].name);
    const fin = contestStandings(CONTEST.end + 1000);
    setXp(fresh, 5000);                                    // after the end: no longer counts
    expect(contestStandings(CONTEST.end + 2 * D).rows.map((r) => r.score)).toEqual(fin.rows.map((r) => r.score));
    expect(contestText(CONTEST.end + 2 * D)).toContain('yakunlandi');
  });

  it('daily report is due once a day after 09:00 Tashkent, only during the contest', () => {
    const nine = CONTEST.start + 2 * D + 9 * 3600_000 + 60_000;
    expect(contestReportDue(nine - 2 * 3600_000)).toBeNull();
    const day = contestReportDue(nine);
    expect(day).toBe('2026-12-06');
    markContestSent(day!, nine);
    expect(contestReportDue(nine + 3600_000)).toBeNull();
    expect(contestReportDue(CONTEST.start - D)).toBeNull();
    expect(contestReportDue(CONTEST.end + 3 * D)).toBeNull();
  });
});

it('liga nomlari engine bilan bir xil', () => { expect(LEAGUE_NAMES).toEqual(LEAGUES.map((l) => l.name)); });
