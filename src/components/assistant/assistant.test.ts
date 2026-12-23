import { describe, expect, it } from 'vitest';
import { historyOf, parseAnswer, unanswered, type Turn } from './turns';

const u = (text: string): Turn => ({ role: 'user', text, ts: 1 });
const b = (text: string, error?: boolean): Turn => ({ role: 'bot', text, ts: 2, error });

describe('yordamchi suhbati', () => {
  it('teglarni tugmaga ajratadi, notanish va chala teglarni yashiradi', () => {
    expect(parseAnswer('Boshlaymiz! {{go:learn}} {{go:learn}}{{go:evil}}')).toEqual({ text: 'Boshlaymiz!', go: ['learn'] });
    expect(parseAnswer('Boshlaymiz! {{go:le').text).toBe('Boshlaymiz!');
    expect(parseAnswer('Boshlaymiz! {').text).toBe('Boshlaymiz!');
  });
  it('javobsiz qolgan savolni topadi', () => {
    expect(unanswered([u('a'), b('b')])).toBeNull();
    expect(unanswered([u('a'), b('b'), u('c')])).toBe('c');
    expect(unanswered([u('c'), b('xato', true)])).toBe('c');
    expect(unanswered([])).toBeNull();
  });
  it('tarixga faqat javob olgan savollar kiradi', () => {
    expect(historyOf([u('a'), b('b'), u('c'), b('xato', true), u('d')]).map((x) => x.text)).toEqual(['a', 'b']);
  });
});
