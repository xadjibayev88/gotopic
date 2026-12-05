import { beforeEach, describe, expect, it } from 'vitest';
process.env.SALUT_DB = ':memory:';
process.env.SESSION_SECRET = 'x'.repeat(40);
import { db, resetDbForTests } from './db.ts';
import { register } from './accounts.ts';
import { collectStats, dashOf, recordVisit, statsText, statsTokenOk } from './stats.ts';
import { createBot } from './bot.ts';

beforeEach(() => {
  resetDbForTests();
  delete process.env.PEER_STATS_URL;
  delete process.env.ADMIN_EMAILS;
  process.env.ADMIN_TELEGRAM_CHAT_ID = '900';
});

describe('admin statistics', () => {
  it('counts devices per day, online and by source; ignores bad ids', () => {
    const now = Date.parse('2026-12-02T07:00:00Z'); // Toshkentda 12:00 — kun chegarasidan uzoq
    expect(recordVisit('bad id', null, 'web', now)).toBe(false);
    recordVisit('deviceAAAAAAAAAA', null, 'web', now);
    recordVisit('deviceAAAAAAAAAA', null, 'web', now + 1000); // bir kunda bir marta sanaladi
    recordVisit('deviceBBBBBBBBBB', null, 'app', now - 10 * 60_000);
    recordVisit('deviceCCCCCCCCCC', null, 'tg', now - 86_400_000 * 2);
    register('a@b.uz', '12345678', 'Ali');
    const s = collectStats(now + 1000);
    expect(s.visitorsToday).toBe(2);
    expect(s.online).toBe(1);
    expect(s.bySrc).toEqual({ web: 1, app: 1, tg: 0 });
    expect(s.visitors7d).toBe(3);
    expect(s.users).toBe(1);
    expect(s.newToday).toBe(1);
    expect(statsText(s, null)).toContain('Bugun kirganlar');
  });

  it('adds time spent between pings, skips long gaps, shows per user', () => {
    const t = Date.parse('2026-12-02T06:00:00Z');
    recordVisit('deviceTTTTTTTTTT', null, 'app', t);
    recordVisit('deviceTTTTTTTTTT', null, 'app', t + 120_000); // +2 daq
    recordVisit('deviceTTTTTTTTTT', null, 'app', t + 240_000); // +2 daq
    recordVisit('deviceTTTTTTTTTT', null, 'app', t + 3_600_000); // 1 soat tanaffus — qo'shilmaydi
    recordVisit('deviceTTTTTTTTTT', null, 'app', t + 3_660_000); // +1 daq
    recordVisit('deviceUUUUUUUUUU', null, 'web', t); // bitta signal — 0 daq
    const s = collectStats(t + 3_700_000);
    expect(s.minutesToday).toBe(5);
    expect(s.avgMinutesToday).toBe(2.5);
    expect(s.minutes7d).toBe(5);
    expect(statsText(s, null)).toContain('Ilovada vaqt bugun');
  });

  it("guest time before sign-up is not credited to the user", () => {
    const t = Date.parse('2026-12-02T06:00:00Z'); // Toshkent bo'yicha kun o'rtasi — kun chegarasidan o'tmaydi
    const u = register('t@b.uz', '12345678', 'Tom');
    const uid = (u as { user?: { id: string } }).user?.id ?? (u as { id?: string }).id ?? null;
    db().prepare('UPDATE users SET created_at = ? WHERE id = ?').run(t - 1000, uid);
    recordVisit('deviceGGGGGGGGGG', null, 'web', t);
    recordVisit('deviceGGGGGGGGGG', null, 'web', t + 120_000); // mehmon: +2 daq (umumiy vaqtga)
    recordVisit('deviceGGGGGGGGGG', uid, 'web', t + 240_000);  // kirdi: bu oraliq hali mehmonniki
    recordVisit('deviceGGGGGGGGGG', uid, 'web', t + 360_000);  // +2 daq odamga
    const s = collectStats(t + 400_000);
    expect(s.minutesToday).toBe(6);
    expect(s.recent.find((r) => r.name === 'Tom')?.mins).toBe(2);
  });

  it('top users: ranked by 7-day time with today / 3-day / active days', () => {
    const t = Date.parse('2026-12-02T06:00:00Z');
    const mk = (email: string, name: string) => {
      const u = register(email, '12345678', name);
      const uid = (u as { user?: { id: string } }).user?.id ?? (u as { id?: string }).id ?? null;
      db().prepare('UPDATE users SET created_at = ? WHERE id = ?').run(t - 10 * 86_400_000, uid);
      return uid;
    };
    const a = mk('a1@b.uz', 'Akhrorovna'), k = mk('k1@b.uz', 'Kim');
    const sess = (dev: string, uid: string | null, at: number, n: number) => { for (let i = 0; i < n; i++) recordVisit(dev, uid, 'app', at + i * 60_000, { secs: 60 }); };
    sess('deviceAAAAAAAAAA', a, t - 2 * 86_400_000, 11); // 2 kun oldin ~10–11 daq
    sess('deviceAAAAAAAAAA', a, t, 6);                   // bugun ~5–6 daq
    sess('deviceKKKKKKKKKK', k, t - 5 * 86_400_000, 4);  // 5 kun oldin — 3 kunlikka kirmaydi
    const s = collectStats(t + 3_600_000);
    expect(s.topUsers.map((r) => r.name)).toEqual(['Akhrorovna', 'Kim']);
    const top = s.topUsers[0];
    expect(top.days).toBe(2);
    expect(top.mins7d).toBe(top.mins3d);
    expect(top.minsToday).toBeGreaterThan(0);
    expect(top.mins7d).toBeGreaterThan(top.minsToday);
    expect(s.topUsers[1].mins3d).toBe(0);
    expect(s.recent.find((r) => r.name === 'Akhrorovna')?.days).toBe(2);
  });

  it('exact client seconds: counted immediately for user, capped, online = used in the last 10 minutes', () => {
    const t = Date.parse('2026-12-02T06:00:00Z');
    const u = register('m@b.uz', '12345678', 'Maruf');
    const uid = (u as { user?: { id: string } }).user?.id ?? (u as { id?: string }).id ?? null;
    db().prepare('UPDATE users SET created_at = ? WHERE id = ?').run(t - 1000, uid);
    recordVisit('deviceMMMMMMMMMM', uid, 'tg', t, { secs: 45 });          // birinchi signaldayoq odamga yoziladi
    recordVisit('deviceMMMMMMMMMM', uid, 'tg', t + 60_000, { secs: 60 });
    recordVisit('deviceMMMMMMMMMM', uid, 'tg', t + 120_000, { secs: 99_999 }); // soxta katta qiymat — o'tgan vaqtdan (60 s + 15 s) oshmaydi
    recordVisit('deviceMMMMMMMMMM', uid, 'tg', t + 130_000, { secs: 15, live: false }); // yopildi
    const s = collectStats(t + 140_000);
    expect(s.minutesToday).toBe(Math.round((45 + 60 + 75 + 15) / 60));
    expect(s.recent.find((r) => r.name === 'Maruf')?.mins).toBe(2); // ro'yxatdan o'tganiga 2 daqiqa — undan oshmaydi
    expect(s.online).toBe(1); // yopib chiqdi, lekin so'nggi 10 daqiqada ishlatgan
    recordVisit('deviceMMMMMMMMMM', uid, 'tg', t + 150_000, { secs: 5 }); // qaytib keldi
    expect(collectStats(t + 160_000).online).toBe(1);
    expect(collectStats(t + 150_000 + 9 * 60_000).online).toBe(1);
    expect(collectStats(t + 150_000 + 11 * 60_000).online).toBe(0); // 10 daqiqadan beri signal yo'q
  });

  it('time never runs ahead of the clock (ilova ochiq qolib ketsa ham)', () => {
    const t = Date.parse('2026-12-02T08:00:00Z');
    recordVisit('deviceWWWWWWWWWW', null, 'app', t, { secs: 60 });
    // bir daqiqada 10 marta «60 soniya» kelsa ham — jami o'tgan vaqtdan oshmaydi
    for (let i = 1; i <= 10; i++) recordVisit('deviceWWWWWWWWWW', null, 'app', t + i * 6_000, { secs: 60 });
    const secs = (db().prepare("SELECT secs FROM visits WHERE device = 'deviceWWWWWWWWWW'").get() as { secs: number }).secs;
    expect(secs).toBeLessThanOrEqual(60 + 10 * (6 + 15));
    expect(secs).toBeGreaterThan(60);
  });

  it('old clients: time while app was in background is not counted', () => {
    const t = Date.parse('2026-12-02T06:00:00Z');
    recordVisit('deviceOOOOOOOOOO', null, 'web', t);
    recordVisit('deviceOOOOOOOOOO', null, 'web', t + 60_000);                      // +1 daq
    recordVisit('deviceOOOOOOOOOO', null, 'web', t + 120_000, { live: false });    // +1 daq, fonga o'tdi
    recordVisit('deviceOOOOOOOOOO', null, 'web', t + 360_000);                     // fondagi 4 daq sanalmaydi
    expect(collectStats(t + 400_000).minutesToday).toBe(2);
  });

  it('peer token must match exactly', () => {
    process.env.STATS_TOKEN = 'y'.repeat(32);
    expect(statsTokenOk(`Bearer ${'y'.repeat(32)}`)).toBe(true);
    expect(statsTokenOk('Bearer nope')).toBe(false);
    expect(statsTokenOk(undefined)).toBe(false);
  });

  it('dashboard: sends + pins once, then edits; /stats only for admin', async () => {
    const calls: { method: string; body: Record<string, any> }[] = [];
    let id = 10;
    const tg = async (method: string, body: Record<string, unknown>) => {
      calls.push({ method, body: body as Record<string, any> });
      return method === 'sendMessage' ? { message_id: ++id } : true;
    };
    const bot = createBot(tg, async () => null);
    const t = Date.parse('2026-11-27T07:00:00Z');
    await bot.refreshDashboard(t);
    expect(calls.filter((c) => c.method === 'sendMessage')).toHaveLength(1);
    expect(calls.some((c) => c.method === 'pinChatMessage' && c.body.chat_id === '900')).toBe(true);
    recordVisit('deviceDDDDDDDDDD', null, 'web', t + 60_000);
    await bot.refreshDashboard(t + 120_000);
    expect(calls.filter((c) => c.method === 'editMessageText')).toHaveLength(1);
    expect(dashOf('900')?.message_id).toBe(11);
    // Kun oxirida kunlik hisobot (bir marta)
    await bot.refreshDashboard(Date.parse('2026-11-27T18:55:00Z'));
    await bot.refreshDashboard(Date.parse('2026-11-27T18:58:00Z'));
    expect(calls.filter((c) => c.method === 'sendMessage' && String(c.body.text).includes('Kunlik hisobot'))).toHaveLength(1);
    const before = calls.length;
    await bot.handle({ message: { chat: { id: 5, type: 'private' }, from: { id: 5, first_name: 'X' }, text: '/stats' } });
    expect(calls.length).toBe(before); // admin emas — javob yo'q
    await bot.handle({ message: { chat: { id: 900, type: 'private' }, from: { id: 900, first_name: 'Boss' }, text: '/stats' } });
    expect(String(calls.at(-1)!.body.text)).toContain('Jonli statistika');
  });

  it('«📊 Statistika» button works only for the admin', async () => {
    const calls: { method: string; body: Record<string, any> }[] = [];
    const tg = async (method: string, body: Record<string, unknown>) => (calls.push({ method, body: body as Record<string, any> }), { message_id: 1 });
    const bot = createBot(tg, async () => null);
    await bot.handle({ message: { chat: { id: 7, type: 'private' }, from: { id: 7, first_name: 'X' }, text: '📊 Statistika' } });
    expect(calls.filter((c) => c.method === 'sendMessage')).toHaveLength(0);
    await bot.handle({ message: { chat: { id: 900, type: 'private' }, from: { id: 900, first_name: 'Boss' }, text: '📊 Statistika' } });
    const last = calls.filter((c) => c.method === 'sendMessage').at(-1)!;
    expect(String(last.body.text)).toContain('Jonli statistika');
    expect(JSON.stringify(last.body.reply_markup)).toContain('📈 Dashboard');
  });
});
