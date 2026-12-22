// O'quv kontentini yuklash: ilova ichidagi katalog + admin qo'shganlari. Server javob bermasa, ichki katalog ishlayveradi.
import { useEffect, useState } from 'react';
import type { Book, Clip } from '../shared/study';
import type { ClipProgress, BookProgress } from './game';

const once = new Map<string, Promise<unknown>>();
function load<T>(url: string, empty: T): Promise<T> {
  let p = once.get(url) as Promise<T> | undefined;
  if (!p) {
    p = fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<T>; }).catch(() => { once.delete(url); return empty; });
    once.set(url, p);
  }
  return p;
}
const extra = () => load<{ clips: Clip[]; books: Book[] }>('./api/content', { clips: [], books: [] });
const loadClips = async () => [...(await load<Clip[]>('./content/drama.json', [])), ...((await extra()).clips ?? [])];
const loadBooks = async () => [...(await load<Book[]>('./content/library.json', [])), ...((await extra()).books ?? [])];

function useList<T>(get: () => Promise<T[]>): { list: T[] | null; retry: () => void } {
  const [list, setList] = useState<T[] | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let on = true;
    void get().then((l) => on && setList(l));
    return () => void (on = false);
  }, [get, n]);
  return { list, retry: () => (setList(null), setN((x) => x + 1)) };
}
export const useClips = () => useList(loadClips);
export const useBooks = () => useList(loadBooks);

/** Lavha: gaplar 50% (kamida 6 tasi tinglansa to'liq — gap qo'shilganda eski progress kamaymaydi), ko'rilgani 20%, test 30%. */
const HEARD = 6;
export const clipPart = (c: Clip, p?: ClipProgress): number =>
  p ? (Math.min(1, p.lines.length / Math.max(1, Math.min(HEARD, c.lines.length))) * 5 + (p.watched ? 2 : 0) + (p.quiz ? 3 : 0)) / 10 : 0;
export const bookPart = (b: Book, p?: BookProgress): number =>
  p && b.chapters.length ? b.chapters.filter((c) => p.done.includes(c.id)).length / b.chapters.length : 0;

/** `#/books?id=x&ch=1` — tafsilot sahifasi manzilda turadi: «orqaga» tugmasi ham ishlaydi. */
export function useParams(path: string): URLSearchParams {
  const read = () => (location.hash.startsWith(`#/${path}`) ? (location.hash.split('?')[1] ?? '') : null);
  const [q, setQ] = useState(() => read() ?? '');
  useEffect(() => {
    const on = () => { const v = read(); if (v !== null) setQ(v); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  return new URLSearchParams(q);
}
