import { describe, expect, it } from 'vitest';
import { CHO, charData, JUNG, strokesOf } from './hangul';

const count = (ch: string) => strokesOf(ch)!.strokes.length;

describe('Hangul chiziqlari', () => {
  it("har harfda darslikdagi chiziqlar soni", () => {
    const N: Record<string, number> = {
      ㄱ: 1, ㄴ: 1, ㄷ: 2, ㄹ: 3, ㅁ: 3, ㅂ: 4, ㅅ: 2, ㅇ: 1, ㅈ: 2, ㅊ: 3, ㅋ: 2, ㅌ: 3, ㅍ: 4, ㅎ: 3, ㄲ: 2, ㄸ: 4, ㅃ: 8, ㅆ: 4, ㅉ: 4,
      ㅏ: 2, ㅑ: 3, ㅓ: 2, ㅕ: 3, ㅗ: 2, ㅛ: 3, ㅜ: 2, ㅠ: 3, ㅡ: 1, ㅣ: 1, ㅐ: 3, ㅒ: 4, ㅔ: 3, ㅖ: 4, ㅘ: 4, ㅙ: 5, ㅚ: 3, ㅝ: 4, ㅞ: 5, ㅟ: 3, ㅢ: 2,
    };
    expect(Object.keys(N)).toHaveLength(CHO.length + JUNG.length);
    for (const [ch, n] of Object.entries(N)) expect(count(ch), ch).toBe(n);
  });
  it("bo'g'in = harflari yig'indisi, tartibi: bosh undosh, unli, oxirgi undosh", () => {
    expect(count('가')).toBe(3);
    expect(count('한')).toBe(3 + 2 + 1);
    expect(count('닭')).toBe(2 + 2 + 3 + 1);
    expect(count('왜')).toBe(1 + 5);
    expect(count('빵')).toBe(8 + 2 + 1);
    const [head, up, side, tail] = strokesOf('강')!.strokes;
    expect(head[0][0]).toBeLessThan(up[0][0]);
    expect(side[0][1]).toBeLessThan(tail[0][1]);
  });
  it("11 172 bo'g'inning hammasi katak ichida, to'g'ri yo'l bilan", () => {
    for (let i = 0; i < 11172; i += 7) {
      const ch = String.fromCharCode(0xac00 + i), d = charData(ch)!;
      expect(d.strokes.length).toBe(d.medians.length);
      for (const p of d.medians.flat()) {
        expect(p[0], ch).toBeGreaterThanOrEqual(20); expect(p[0], ch).toBeLessThanOrEqual(1004);
        expect(p[1], ch).toBeGreaterThanOrEqual(-104); expect(p[1], ch).toBeLessThanOrEqual(880);
      }
      expect(d.strokes.every((s) => /^M [-\d. L]+Z( M [-\d. L]+Z)?$/.test(s)), ch).toBe(true);
    }
  });
  it('ㅇ soat miliga teskari, tepadan boshlanadi va yopiladi', () => {
    const [o] = strokesOf('ㅇ')!.strokes;
    expect(o[0][1]).toBeLessThan(o[8][1]);
    expect(o[8][0]).toBeLessThan(o[0][0]);
    expect(o.at(-1)![0]).toBeCloseTo(o[0][0], 5);
  });
  it('Hangul bo\'lmagan belgi — null', () => {
    for (const ch of ['a', '1', '日', ' ', '']) expect(strokesOf(ch)).toBeNull();
  });
});
