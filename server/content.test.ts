import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
process.env.SALUT_DB = ':memory:';
import { db } from './db.ts';
import { listContent, publishedContent, saveContent, setContent } from './content.ts';
import { clipPart } from '../src/engine/study.ts';
import { makeQuiz, youtubeId, type Book, type Clip, type ContentInput } from '../src/shared/study.ts';

const body = `> 물 주세요. | Suv bering. | suv; bering
> 집에 가요. | Uyga ketyapman. | uyga; ketaman
> 정말 좋아요. | Juda yaxshi. | juda; yaxshi
w 물 | suv
w 집 | uy
w 정말 | juda
w 좋다 | yaxshi`;
const clip: ContentInput = { kind: 'clip', title: 'Test Clip', titleKo: '테스트', genre: 'Drama', year: 2020, level: 'A1', about: 'Sinov', url: 'https://youtu.be/abcdefghijk', proof: 'Rasmiy kanal, embed ochiq', body };
const ok = async () => 'Rasmiy kanal';

describe('admin kontenti', () => {
  beforeEach(() => db().exec('DELETE FROM content_items'));

  it('yashirin saqlanadi, chop etilgach ko‘rinadi, qayta saqlash holatini o‘zgartirmaydi', async () => {
    expect(await saveContent('u1', clip, ok)).toEqual({ ok: true, id: 'x-test-clip' });
    expect(publishedContent().clips).toHaveLength(0);
    expect(setContent('x-test-clip', 'publish')).toBe(true);
    expect(publishedContent().clips[0].video).toEqual({ yt: 'abcdefghijk', channel: 'Rasmiy kanal' });
    await saveContent('u1', { ...clip, about: 'Yangi' }, ok);
    expect(publishedContent().clips[0].about).toBe('Yangi');
    expect(listContent()).toHaveLength(1);
    expect(setContent('x-test-clip', 'delete')).toBe(true);
    expect(setContent('x-test-clip', 'publish')).toBe(false);
  });

  it('huquq asosi, embed ruxsati va format bo‘lmasa rad etadi', async () => {
    expect((await saveContent('u1', { ...clip, proof: '' }, ok)).ok).toBe(false);
    expect((await saveContent('u1', clip, async () => null)).ok).toBe(false);
    expect((await saveContent('u1', { ...clip, year: 2005 }, ok)).ok).toBe(false);
    expect((await saveContent('u1', { ...clip, body: body.replace('suv; bering', 'suv') }, ok)).ok).toBe(false);
    expect((await saveContent('u1', { ...clip, kind: 'book', author: 'A', url: 'javascript:alert(1)', rights: 'public', body: `= Bob | 장\n${body}` }, ok)).ok).toBe(false);
    expect((await saveContent('u1', { ...clip, kind: 'book', author: 'A', url: '', rights: '', body: `= Bob | 장\n${body}` }, ok)).ok).toBe(false);
    expect(listContent()).toHaveLength(0);
  });

  it('YouTube havolalari', () => {
    expect(youtubeId('https://www.youtube.com/watch?v=hb1iOVvkykY&t=3')).toBe('hb1iOVvkykY');
    expect(youtubeId('https://example.com/video')).toBeNull();
  });
});

describe('tayyor katalog', () => {
  const load = <T,>(f: string) => JSON.parse(readFileSync(new URL(`../public/content/${f}.json`, import.meta.url), 'utf8')) as T;
  const clips = load<Clip[]>('drama');
  const books = load<Book[]>('library');
  it('lavhalar 2010-yildan keyingi, identifikatorlar takrorlanmaydi', () => {
    expect(clips).toHaveLength(30);
    expect(clips.every((c) => c.year >= 2010 && c.video.channel)).toBe(true);
    expect(new Set([...clips, ...books].map((x) => x.id)).size).toBe(clips.length + books.length);
  });
  it('huquqi yo‘q kitobda matn yo‘q, faqat havola', () => {
    for (const b of books) expect(b.rights === 'catalog' ? b.chapters.length === 0 && !!b.buy?.length : b.chapters.length > 0 && !!b.source).toBe(true);
  });
  it("har lavhada kamida 10 gap va 8 so'z, har bobda 8 gap (she'rda 6) va 6 so'z", () => {
    for (const c of clips) { expect(c.lines.length).toBeGreaterThanOrEqual(10); expect(c.words.length).toBeGreaterThanOrEqual(8); }
    for (const b of books) for (const c of b.chapters) { expect(c.lines.length).toBeGreaterThanOrEqual(b.rights === 'public' ? 6 : 8); expect(c.words?.length).toBeGreaterThanOrEqual(6); }
  });
  it('mini test: variantlar takrorlanmaydi, to‘g‘ri javob bor, har turdagi mashq chiqadi', () => {
    for (let i = 0; i < 20; i++) {
      const sets = [...clips.map((c) => makeQuiz(c.lines, c.words)), ...books.flatMap((b) => b.chapters.map((c) => makeQuiz(c.lines, c.words ?? [], c.ask)))];
      for (const qs of sets) {
        expect(qs.length).toBeGreaterThanOrEqual(9);
        expect(qs.some((q) => q.kind === 'listen') && qs.some((q) => q.kind === 'build')).toBe(true);
        for (const q of qs) {
          if (q.kind === 'build') {
            expect([...q.options].sort()).toEqual(q.answer.split(' ').sort());
            expect(q.options.join(' ')).not.toBe(q.answer);
          } else { expect(new Set(q.options).size).toBe(3); expect(q.options).toContain(q.answer); }
          if (q.ask === "Bo'sh joyni to'ldiring") expect(q.ko).toContain('____');
        }
      }
    }
  });
  it("gap qo'shilganda oldin tugatilgan lavha 100% ligicha qoladi", () => {
    expect(clipPart(clips[0], { lines: [0, 1, 2, 3, 4, 5], watched: true, quiz: 1, at: 1 })).toBe(1);
  });
});
