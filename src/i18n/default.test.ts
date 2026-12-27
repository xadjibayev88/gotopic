// Ilovada faqat o'zbekcha va koreyscha (egasi 2026-12-27).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readLang, settleLang } from './index';

const box = new Map<string, string>();
beforeEach(() => {
  box.clear();
  vi.stubGlobal('localStorage', {
    get length() { return box.size; },
    key: (i: number) => [...box.keys()][i] ?? null,
    getItem: (k: string) => box.get(k) ?? null,
    setItem: (k: string, v: string) => void box.set(k, v),
  });
  vi.stubGlobal('navigator', { languages: ['uz-UZ'], language: 'uz-UZ' });
});
afterEach(() => vi.unstubAllGlobals());

describe('standart til', () => {
  it("yangi qurilmada o'zbekcha, telefon tili boshqa bo'lsa ham", () => {
    vi.stubGlobal('navigator', { languages: ['en-US'], language: 'en-US' });
    expect(settleLang()).toBe('uz');
    expect(box.get('voila.lang')).toBe('uz');
  });
  it("olib tashlangan til saqlangan bo'lsa o'zbekchaga o'tadi", () => {
    for (const l of ['en', 'ru', 'tr', 'kk']) {
      box.set('voila.lang', l);
      expect(settleLang()).toBe('uz');
      expect(readLang()).toBe('uz');
    }
  });
  it('koreyscha interfeys tanlovi saqlanadi', () => {
    box.set('voila.lang', 'ko');
    expect(settleLang()).toBe('ko');
  });
});
