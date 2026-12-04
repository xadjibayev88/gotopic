// Turnir konkursi (egasi buyrug'i, 2026-12-03/04): 4–24-dekabr (Toshkent) davomida eng ko'p XP yig'gan 50 kishiga 1 oylik Hori AI Super.
// Konkurs XP = umumiy XP (progress.state.xp) − konkurs boshidagi XP. Konkurs tugagach natija muzlatiladi (contest_final).
// Adminlarga har kuni 09:00 da Top 10 statistikasi alohida xabar bo'lib boradi (bot.ts), /turnir buyrug'i bilan istalgan payt.
import { db } from './db.ts';
// Liga nomlari src/engine/game.ts LEAGUES bilan bir xil (server butun kursni import qilmasligi uchun nusxa; contest.test tekshiradi).
export const LEAGUE_NAMES = ['Kurtak', 'Bronza', 'Kumush', 'Oltin', 'Platina', 'Zumrad', 'Sapfir', 'Yoqut', 'Olmos', 'Afsona'];

const TZ_MS = 5 * 3600_000;
export const CONTEST = {
  start: Date.parse('2026-12-04T00:00:00+05:00'),
  end: Date.parse('2026-12-25T00:00:00+05:00'), // 24-dekabr oxiri
  winners: 50,
};

let ready: unknown = null;
function ensure() {
  if (ready === db()) return;
  db().exec(`CREATE TABLE IF NOT EXISTS contest_base (user_id TEXT PRIMARY KEY, xp0 INTEGER NOT NULL, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS contest_final (user_id TEXT PRIMARY KEY, score INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS contest_sent (day TEXT PRIMARY KEY, at INTEGER NOT NULL);`);
  ready = db();
}

/** Har bir foydalanuvchi uchun boshlang'ich XP: konkursdan oldin ro'yxatdan o'tganlar — hozirgi XP, keyin kelganlar — 0. */
function baseline(now: number) {
  db().prepare(`INSERT OR IGNORE INTO contest_base (user_id, xp0, at)
    SELECT p.user_id, CASE WHEN u.created_at >= ? THEN 0 ELSE COALESCE(CAST(json_extract(p.state, '$.xp') AS INTEGER), 0) END, ?
    FROM progress p JOIN users u ON u.id = p.user_id`).run(CONTEST.start, now);
}

export interface ContestRow {
  rank: number; name: string; email: string; score: number; weekXp: number; totalXp: number; streak: number; league: string; lastSeenH: number;
}

export function contestStandings(now = Date.now(), limit = 10): { rows: ContestRow[]; players: number; frozen: boolean } {
  ensure();
  const frozen = now >= CONTEST.end;
  if (now < CONTEST.end) baseline(now);
  if (frozen && !(db().prepare('SELECT 1 FROM contest_final LIMIT 1').get())) {
    baseline(now);
    db().prepare(`INSERT OR IGNORE INTO contest_final (user_id, score)
      SELECT b.user_id, MAX(0, COALESCE(CAST(json_extract(p.state, '$.xp') AS INTEGER), 0) - b.xp0) FROM contest_base b JOIN progress p ON p.user_id = b.user_id`).run();
  }
  const scoreSql = frozen ? 'f.score' : "MAX(0, COALESCE(CAST(json_extract(p.state, '$.xp') AS INTEGER), 0) - b.xp0)";
  const from = frozen ? 'contest_final f JOIN progress p ON p.user_id = f.user_id' : 'contest_base b JOIN progress p ON p.user_id = b.user_id';
  const all = db().prepare(`SELECT u.name AS name, COALESCE(u.email, '') AS email, ${scoreSql} AS score, p.updated_at AS upd,
      COALESCE(CAST(json_extract(p.state, '$.xp') AS INTEGER), 0) AS total, COALESCE(CAST(json_extract(p.state, '$.streak') AS INTEGER), 0) AS streak,
      COALESCE(CAST(json_extract(p.state, '$.league.weeklyXp') AS INTEGER), 0) AS week, COALESCE(CAST(json_extract(p.state, '$.league.tier') AS INTEGER), 0) AS tier
    FROM ${from} JOIN users u ON u.id = p.user_id
    WHERE ${scoreSql} > 0 ORDER BY score DESC, p.updated_at ASC`).all() as { name: string; email: string; score: number; upd: number; total: number; streak: number; week: number; tier: number }[];
  return {
    players: all.length,
    frozen,
    rows: all.slice(0, limit).map((r, i) => ({
      rank: i + 1, name: (r.name || 'Foydalanuvchi').slice(0, 32), email: r.email, score: r.score, weekXp: r.week, totalXp: r.total, streak: r.streak,
      league: LEAGUE_NAMES[Math.max(0, Math.min(LEAGUE_NAMES.length - 1, r.tier))] ?? '—', lastSeenH: Math.max(0, Math.round((now - r.upd) / 3600_000)),
    })),
  };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const maskEmail = (e: string) => (e.includes('@') ? `${e.slice(0, 2)}***@${e.split('@')[1]}` : e ? 'telegram' : '');

export function contestText(now = Date.now(), limit = 10): string {
  const s = contestStandings(now, limit);
  const day = Math.min(21, Math.max(1, Math.floor((now - CONTEST.start) / 86400_000) + 1));
  const head = s.frozen ? `🏁 <b>Turnir konkursi yakunlandi</b> · Top ${limit}` : `🏆 <b>Turnir konkursi · Top ${limit}</b> · ${day}/21-kun`;
  const lines = limit > 10 ? s.rows.map((r) => `${r.rank}. ${esc(r.name)} — ${r.score} XP${r.email ? ` · ${esc(maskEmail(r.email))}` : ''}`) : s.rows.map((r) => `${r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : `${r.rank}.`} <b>${esc(r.name)}</b> — <b>${r.score} XP</b>\n` +
    `    hafta ${r.weekXp} · jami ${r.totalXp} · 🔥${r.streak} · ${esc(r.league)} · ${r.lastSeenH < 1 ? 'hozir' : `${r.lastSeenH} soat oldin`}${r.email ? ` · ${esc(maskEmail(r.email))}` : ''}`);
  const tail = s.frozen ? `\n\nG'oliblar: birinchi ${Math.min(CONTEST.winners, s.players)} kishi (jami ${s.players} ishtirokchi). To'liq ro'yxat: /turnir50` :
    `\n\nIshtirokchilar: ${s.players} · konkurs 24-dekabr 23:59 da tugaydi. To'liq ro'yxat: /turnir50`;
  return `${head}\n\n${lines.join('\n') || "Hali hech kim XP yig'magan."}${tail}`;
}

/** Bugun (Toshkent) 09:00 dan keyin hali yuborilmagan bo'lsa — kun kaliti, aks holda null. Konkurs davomida va tugagan kuni. */
export function contestReportDue(now = Date.now()): string | null {
  ensure();
  if (now < CONTEST.start || now >= CONTEST.end + 86400_000) return null;
  const t = new Date(now + TZ_MS);
  if (t.getUTCHours() < 9) return null;
  const day = t.toISOString().slice(0, 10);
  return db().prepare('SELECT 1 FROM contest_sent WHERE day = ?').get(day) ? null : day;
}
export function markContestSent(day: string, now = Date.now()) {
  ensure();
  db().prepare('INSERT OR IGNORE INTO contest_sent (day, at) VALUES (?, ?)').run(day, now);
}
