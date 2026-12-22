import { describe, expect, it } from 'vitest';
import { perfTier } from './perf';

describe('qurilma darajasi', () => {
  it("Telegram Android WebView'da o'tishlar o'chmaydi (lite, weak emas)", () => {
    expect(perfTier({ memory: 4, cores: 8, webview: true, saved: null })).toBe('lite');
  });
  it('juda kuchsiz qurilma — weak', () => {
    expect(perfTier({ memory: 2, cores: 8, webview: true, saved: null })).toBe('weak');
    expect(perfTier({ memory: 4, cores: 2, webview: false, saved: null })).toBe('weak');
  });
  it('oddiy brauzer — full; foydalanuvchi tanlovi hurmat qilinadi', () => {
    expect(perfTier({ memory: 8, cores: 8, webview: false, saved: null })).toBe('full');
    expect(perfTier({ memory: 8, cores: 8, webview: false, saved: '1' })).toBe('lite');
    expect(perfTier({ memory: 2, cores: 2, webview: false, saved: '0' })).toBe('full');
  });
});
