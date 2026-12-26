import { describe, expect, it } from 'vitest';
import { saidWords, sizeOf } from './Said';

describe('Horining gapi', () => {
  it('koreyscha so\'zlar belgilanadi, texnik belgilar ko\'rinmaydi', () => {
    const w = saidWords('Salom! [fr]안녕하세요[/fr] deb ayting [[ans:fr]]');
    expect(w.map((x) => x.w).join(' ')).toBe('Salom! 안녕하세요 deb ayting');
    expect(w.filter((x) => x.ko).map((x) => x.w)).toEqual(['안녕하세요']);
  });
  it('jonli rejimda belgisiz kelgan koreyscha ham topiladi', () => { expect(saidWords('Bu 물 degani').map((x) => x.ko)).toEqual([false, true, false]); });
  it('uzun javob kichrayadi', () => { expect([sizeOf(40), sizeOf(160), sizeOf(400)]).toEqual(['', 'mid', 'long']); });
});
