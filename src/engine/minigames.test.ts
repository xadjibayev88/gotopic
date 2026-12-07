import { describe, expect, it } from 'vitest';
import { initialState } from './game';
import { gameXpFor, applyGameXp, bottleQuestion, bottleTarget, catRound, CATS, GAME_XP_DAILY_CAP, liarRound, spyRound, wordPool } from './minigames';

const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe("o'yinlar", () => {
  it("so'z bazasi faqat koreyscha so'zlar va ma'lum mavzulardan", () => {
    const p = wordPool();
    expect(p.length).toBeGreaterThan(100);
    for (const w of p) { expect(w.ko).toMatch(/^[가-힣 ]+$/); expect(CATS[w.cat]).toBeTruthy(); }
  });
  it('josus: aynan bitta begona mavzu', () => {
    for (let i = 1; i < 50; i++) {
      const r = spyRound(seeded(i));
      expect(r.words).toHaveLength(5);
      expect(r.words.filter((w) => w.cat === r.cat)).toHaveLength(4);
      expect(r.words[r.spy].cat).not.toBe(r.cat);
    }
  });
  it("yolg'onchi: faqat bittasi noto'g'ri tarjima aytadi", () => {
    for (let i = 1; i < 50; i++) {
      const r = liarRound(seeded(i));
      expect(r.claims.filter((c) => c.said !== c.truth)).toHaveLength(1);
      expect(r.claims[r.liar].said).not.toBe(r.claims[r.liar].truth);
    }
  });
  it("mavzu poygasi: 9 katak, to'g'rilar soni hits ga teng", () => {
    for (let i = 1; i < 50; i++) {
      const r = catRound(seeded(i));
      expect(r.cells).toHaveLength(9);
      expect(r.cells.filter((w) => w.cat === r.cat)).toHaveLength(r.hits);
    }
  });
  it("butilka: savolda to'g'ri javob bitta, burchak o'yinchiga to'g'ri tushadi", () => {
    const q = bottleQuestion(seeded(7));
    expect(new Set(q.options).size).toBe(4);
    expect(q.options[q.answer]).toBe(q.word.uz);
    expect(bottleTarget(0, 6)).toBe(0);
    expect(bottleTarget(60, 6)).toBe(1);
    expect(bottleTarget(720 + 300, 6)).toBe(5);
  });
  it('2x: har to\'g\'ri javob 4 XP', () => { expect(gameXpFor(8)).toBe(32); });
  it("XP kunlik chegaradan oshmaydi va turnir XP'siga qo'shiladi", () => {
    const now = new Date('2026-12-05T10:00:00+05:00');
    let s = initialState(now.getTime());
    const a = applyGameXp(s, 50, now); s = a.state;
    expect(a.xp).toBe(50);
    const b = applyGameXp(s, 50, now); s = b.state;
    expect(b.xp).toBe(GAME_XP_DAILY_CAP - 50);
    expect(applyGameXp(s, 10, now).xp).toBe(0);
    expect(s.xp).toBe(GAME_XP_DAILY_CAP);
    expect(s.league.weeklyXp).toBe(GAME_XP_DAILY_CAP);
    expect(applyGameXp(s, 10, new Date('2026-12-06T10:00:00+05:00')).xp).toBe(10);
  });
});
