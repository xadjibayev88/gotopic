// Admin: qonuniy lavha va kitob qo'shish. Video fayl yuklanmaydi — faqat embed ochiq YouTube havolasi; huquq asosi majburiy.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { accountApi } from '../state/account';
import { LEVELS, parseBody, type ContentInput } from '../shared/study';

type Row = { id: string; kind: 'clip' | 'book'; title: string; proof: string; published: boolean; updatedAt: number };
const SAMPLE = {
  clip: "> 물 주세요. | Suv bering. | suv; bering\nw 물 | suv\ng N + 주세요 | Biror narsani so'rash | 빵 주세요. = Non bering.",
  book: "= Birinchi bob | 첫 장\n> 가을이 왔어요. | Kuz keldi. | kuz; keldi\n? Qaysi fasl keldi? | Kuz | Bahor | Yoz",
};
const EMPTY: ContentInput = { kind: 'clip', title: '', titleKo: '', author: '', genre: '', year: '', level: 'A1', about: '', url: '', format: 'serial', rights: 'public', proof: '', body: '' };

export function AdminContent() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [f, setF] = useState<ContentInput>(EMPTY);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await accountApi<{ items?: Row[] }>('admin/content');
    if (r.ok) setRows(r.body.items ?? []);
  }, []);
  useEffect(() => void load(), [load]);
  const bodyError = useMemo(() => {
    if (!f.body.trim()) return null;
    try { parseBody('x', f.body); return null; } catch (e) { return (e as Error).message; }
  }, [f.body]);

  const set = (k: keyof ContentInput) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = async () => {
    setBusy(true);
    const r = await accountApi<{ ok?: boolean; message?: string }>('admin/content', { method: 'POST', body: JSON.stringify(f) });
    setBusy(false);
    setMsg({ ok: r.ok, text: r.ok ? "Saqlandi. Ko'rsatish uchun ro'yxatdagi «Chop etish» tugmasini bosing." : r.body.message ?? 'Xato' });
    if (r.ok) { setF({ ...EMPTY, kind: f.kind }); void load(); }
  };
  const act = async (id: string, action: 'publish' | 'hide' | 'delete') => {
    if (action === 'delete' && !window.confirm("Kontent butunlay o'chirilsinmi?")) return;
    await accountApi('admin/content/state', { method: 'POST', body: JSON.stringify({ id, action }) });
    void load();
  };
  const input = (k: keyof ContentInput, label: string, more: { type?: string; placeholder?: string } = {}) => (
    <label><span>{label}</span><input value={String(f[k] ?? '')} onChange={set(k)} {...more} /></label>
  );
  return (
    <section className="admin-reviews ac">
      <h2 className="section-title">Lavha va kitoblar</h2>
      {rows?.length === 0 && <p className="muted">Qo'shilgan kontent yo'q.</p>}
      {rows?.map((r) => (
        <div key={r.id} className="admin-order"><div className="admin-info">
          <b data-no-i18n>{r.title}</b>
          <small>{r.kind === 'clip' ? 'Lavha' : 'Kitob'} · {r.published ? 'Chop etilgan' : 'Yashirin'}</small>
          <small className="muted" data-no-i18n>{r.proof}</small>
          <div className="admin-actions">
            <button type="button" className="btn btn-primary" onClick={() => act(r.id, r.published ? 'hide' : 'publish')}>{r.published ? 'Yashirish' : 'Chop etish'}</button>
            <button type="button" className="btn btn-text danger" onClick={() => act(r.id, 'delete')}>O'chirish</button>
          </div>
        </div></div>
      ))}
      <form className="gt-card ac-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <label><span>Turi</span><select value={f.kind} onChange={set('kind')}><option value="clip">Lavha</option><option value="book">Kitob</option></select></label>
        {input('title', 'Nomi')}
        {input('titleKo', 'Koreyscha nomi')}
        {f.kind === 'book' && input('author', 'Muallif')}
        {input('genre', f.kind === 'clip' ? 'Janr' : 'Turkum')}
        {input('year', 'Yil', { type: 'number' })}
        <label><span>Daraja</span><select value={f.level} onChange={set('level')}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></label>
        {input('about', 'Qisqa izoh')}
        {f.kind === 'clip' ? (
          <>
            {input('url', 'YouTube havolasi (rasmiy kanal)')}
            <label><span>Format</span><select value={f.format} onChange={set('format')}><option value="film">Film</option><option value="serial">Serial</option></select></label>
          </>
        ) : (
          <>
            {input('url', 'Manba havolasi')}
            <label><span>Huquq turi</span><select value={f.rights} onChange={set('rights')}><option value="public">Jamoat mulki</option><option value="licensed">Ruxsat yoki litsenziya</option><option value="original">Original asar</option><option value="adapted">Jamoat mulki asosida</option></select></label>
          </>
        )}
        {input('proof', 'Huquq asosi: kim, qanday ruxsat bergan')}
        <label><span>Matn</span><textarea rows={10} lang="ko" spellCheck={false} value={f.body} onChange={set('body')} placeholder={SAMPLE[f.kind]} data-no-i18n /></label>
        <p className="gt-note">Har qator: &gt; gap | tarjima | har so'zning ma'nosi nuqtali vergul bilan.</p>
        {(bodyError || msg) && <p className={bodyError || !msg?.ok ? 'auth-error' : 'gt-note'} role="status">{bodyError ?? msg?.text}</p>}
        <button type="submit" className="gt-btn main lg" disabled={busy || !!bodyError}>Saqlash</button>
      </form>
    </section>
  );
}
