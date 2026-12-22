// Admin qo'shgan o'quv kontenti. Video fayl saqlanmaydi: faqat YouTube'dagi rasmiy video identifikatori,
// va u joylashtirishga (embed) ruxsat berilganini YouTube oEmbed orqali tekshirib qabul qilamiz.
import { db } from './db.ts';
import { buildItem, youtubeId, type Book, type Clip, type ContentInput } from '../src/shared/study.ts';

type Row = { id: string; kind: 'clip' | 'book'; data: string; proof: string; published: number; updated_at: number };

/** Foydalanuvchilarga ko'rinadigan (chop etilgan) kontent. */
export function publishedContent(): { clips: Clip[]; books: Book[] } {
  const rows = db().prepare('SELECT kind, data FROM content_items WHERE published = 1 ORDER BY created_at').all() as unknown as Row[];
  const of = <T,>(k: string) => rows.filter((r) => r.kind === k).map((r) => JSON.parse(r.data) as T);
  return { clips: of<Clip>('clip'), books: of<Book>('book') };
}

export function listContent() {
  const rows = db().prepare('SELECT id, kind, data, proof, published, updated_at FROM content_items ORDER BY updated_at DESC').all() as unknown as Row[];
  return rows.map((r) => ({ id: r.id, kind: r.kind, title: (JSON.parse(r.data) as { title: string }).title, proof: r.proof, published: !!r.published, updatedAt: r.updated_at }));
}

export type EmbedCheck = (id: string) => Promise<string | null>;
/** Kanal nomi yoki null (video yo'q, yopiq yoki embed taqiqlangan). */
export const youtubeEmbed: EmbedCheck = async (id) => {
  try {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`;
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    return String(((await r.json()) as { author_name?: unknown }).author_name ?? '').slice(0, 80) || null;
  } catch {
    return null;
  }
};

export async function saveContent(uid: string, input: ContentInput, check: EmbedCheck = youtubeEmbed, now = Date.now()): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  try {
    buildItem(input); // avval shakl, keyin tarmoq
    let channel = '';
    if (input.kind === 'clip') {
      const found = await check(youtubeId(input.url ?? '')!);
      if (!found) return { ok: false, message: "YouTube bu videoni topmadi yoki joylashtirishga ruxsat bermagan" };
      channel = found;
    }
    const { kind, proof, item } = buildItem(input, channel);
    // Yangi kontent yashirin saqlanadi; ko'rsatish — alohida tugma. Mavjudini yangilash holatini o'zgartirmaydi.
    const old = db().prepare('SELECT kind FROM content_items WHERE id = ?').get(item.id) as { kind: string } | undefined;
    if (old && old.kind !== kind) return { ok: false, message: 'Bu nom boshqa turdagi kontentda band' };
    db().prepare(`INSERT INTO content_items (id, kind, data, proof, published, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET data = excluded.data, proof = excluded.proof, updated_at = excluded.updated_at`).run(item.id, kind, JSON.stringify(item), proof, uid, now, now);
    return { ok: true, id: item.id };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Xato' };
  }
}

export function setContent(id: string, action: 'publish' | 'hide' | 'delete', now = Date.now()): boolean {
  const q = action === 'delete'
    ? db().prepare('DELETE FROM content_items WHERE id = ?').run(id)
    : db().prepare('UPDATE content_items SET published = ?, updated_at = ? WHERE id = ?').run(action === 'publish' ? 1 : 0, now, id);
  return Number(q.changes) > 0;
}
