import { describe, expect, it } from 'vitest';
import { firstHangul } from './gt';
import { resist } from './PullToRefresh';
import { blobAmount } from './SwipeRow';

describe('Hangul belgisi', () => {
  it('matndagi birinchi koreyscha harfni oladi, bo\'lmasa — zaxira', () => {
    expect(firstHangul('저는 학생입니다')).toBe('저');
    expect(firstHangul('ㅏ (a)')).toBe('ㅏ');
    expect(firstHangul('TOPIK')).toBe('한');
  });
});

describe('pull to refresh resistance', () => {
  it('ignores upward drags and slows down near the maximum', () => {
    expect(resist(-20)).toBe(0);
    expect(resist(60)).toBeGreaterThan(0);
    expect(resist(1000)).toBeLessThanOrEqual(120);
    expect(resist(200) - resist(100)).toBeLessThan(resist(100));
  });
});

describe('liquid delete blob', () => {
  it('grows with a left swipe and arms at 22% of the row width', () => {
    expect(blobAmount(10, 300)).toBe(0);
    expect(blobAmount(-33, 300)).toBeCloseTo(0.5, 1);
    expect(blobAmount(-66, 300)).toBe(1);
    expect(blobAmount(-400, 300)).toBe(1);
  });
});
