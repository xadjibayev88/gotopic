import { describe, expect, it } from 'vitest';
import { buildReminders } from './reminders';
import { initialState } from './game';

describe('mahalliy eslatmalar jadvali', () => {
  it("bugun dars qilinmagan bo'lsa 20:00 da seriya eslatmasi, keyin qaytarish xabarlari", () => {
    const now = new Date(2026, 11, 3, 10);
    const s = { ...initialState(now.getTime()), onboarded: true, streak: 4, lastActiveDay: '2026-12-02' };
    const r = buildReminders(s, now);
    expect(r[0].id).toBe(1);
    expect(r[0].title).toContain('4 kunlik');
    expect(new Date(r[0].at).getHours()).toBe(20);
    expect(r.map((i) => i.id)).toEqual([1, 2, 12, 13, 15, 17, 24]);
  });

  it("bugun dars qilingan bo'lsa bugungi eslatma yo'q; har kuni ko'pi bilan bitta", () => {
    const now = new Date(2026, 11, 3, 10);
    const s = { ...initialState(now.getTime()), onboarded: true, streak: 5, lastActiveDay: '2026-12-03' };
    const r = buildReminders(s, now);
    expect(r.some((i) => i.id === 1)).toBe(false);
    const days = r.map((i) => new Date(i.at).toDateString());
    expect(new Set(days).size).toBe(days.length);
  });
});
