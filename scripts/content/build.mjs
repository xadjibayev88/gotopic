// O'quv kontentini yig'adi va tekshiradi: node scripts/content/build.mjs → public/content/{drama,library}.json
// Har gapda so'zlar soni izohlar soniga teng bo'lishi shart — aks holda yig'ish to'xtaydi (src/shared/study.ts).
import { readFileSync, writeFileSync } from 'node:fs';
import { parseBody, youtubeId } from '../../src/shared/study.ts';

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8').split('\n');
const out = (n, d) => writeFileSync(new URL(`../../public/content/${n}.json`, import.meta.url), `${JSON.stringify(d)}\n`);
const cut = (s) => s.slice(2).split('|').map((x) => x.trim());
/** Fayl → [sarlavha qatori, tanasi] bloklari. */
const blocks = (f) => {
  const list = [];
  for (const l of read(f)) if (/^[@$] /.test(l)) list.push([l, []]); else if (l && !l.startsWith('#')) list.at(-1)[1].push(l);
  return list.map(([h, b]) => [h, b.join('\n')]);
};

const clips = blocks('drama.txt').map(([h, body]) => {
  const [id, title, titleKo, year, kind, genre, level, yt, channel, about] = cut(h);
  const { lines, words, grammar } = parseBody(id, body);
  if (!youtubeId(yt) || lines.length < 5 || words.length < 4 || !grammar) throw new Error(`${id}: to'liq emas`);
  return { id, title, titleKo, year: +year, kind, genre, level, about, video: { yt, channel }, lines, words, grammar };
});
const books = blocks('books.txt').map(([h, body]) => {
  if (h[0] === '@') {
    const [id, title, titleKo, author, authorKo, year, category, level, rights, source, sourceUrl, about] = cut(h);
    return { id, title, titleKo, author, authorKo, year: +year, category, level, rights, source, sourceUrl, about, chapters: parseBody(id, body).chapters };
  }
  const [id, title, titleKo, author, authorKo, year, category, level, about] = cut(h);
  const q = encodeURIComponent(`${titleKo} ${authorKo}`);
  return { id, title, titleKo, author, authorKo, year: +year, category, level, rights: 'catalog', about, chapters: [], buy: [{ name: 'Kyobo', url: `https://search.kyobobook.co.kr/search?keyword=${q}` }, { name: 'YES24', url: `https://www.yes24.com/Product/Search?query=${q}` }] };
});
out('drama', clips);
out('library', books);
console.log(`lavha: ${clips.length}, kitob: ${books.length} (o'qiladigan: ${books.filter((b) => b.chapters.length).length})`);
