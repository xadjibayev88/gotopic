import { describe, expect, it } from 'vitest';
import { claimLoginGift, initialState, LOGIN_GIFTS, loginGiftStatus } from './game';

const d = (day: number) => new Date(2026, 11, day, 10);

describe("kunlik kirish sovg'asi", () => {
  it('ketma-ket kunlar zinapoyadan ko\'tariladi, bir kunda bir marta', () => {
    let s = initialState(d(1).getTime());
    const g0 = s.gems;
    s = claimLoginGift(s, d(1)).state;
    expect(s.gems).toBe(g0 + LOGIN_GIFTS[0].gems);
    expect(claimLoginGift(s, d(1)).gift).toBeNull();
    s = claimLoginGift(s, d(2)).state;
    expect(s.login).toEqual({ day: '2026-12-02', idx: 1 });
    const r = claimLoginGift(s, d(3));
    expect(r.gift?.freeze).toBe(1);
    expect(r.state.streakFreezes).toBe(s.streakFreezes + 1);
  });

  it("kun o'tkazib yuborilsa 1-kunga qaytadi va buni bildiradi", () => {
    let s = initialState(d(1).getTime());
    s = claimLoginGift(claimLoginGift(s, d(1)).state, d(2)).state;
    const st = loginGiftStatus(s, d(5));
    expect(st.idx).toBe(0);
    expect(st.broken).toBe(true);
  });

  it('7-kundan keyin zinapoya qaytadan boshlanadi, boost qo\'shiladi', () => {
    let s = initialState(d(1).getTime());
    for (let k = 1; k <= 7; k++) s = claimLoginGift(s, d(k)).state;
    expect(s.login?.idx).toBe(6);
    expect(s.xpBoostUntil).toBeGreaterThan(d(5).getTime());
    expect(loginGiftStatus(s, d(8)).idx).toBe(0);
  });
});
