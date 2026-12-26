// Lug'at: 30 000 koreyscha so'z (Wiktionary/Kaikki.org, CC BY-SA 4.0). Qidiruv serverda, sahifalab —
// telefon hech qachon butun lug'atni yuklamaydi. So'zni «So'zlarim»ga saqlash mumkin (mashqlarda chiqadi).
import { Empty } from '../components/Empty';
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store';
import { speak, ttsSupported } from '../engine/audio';
import { Ic } from '../components/Icons';
import { Head } from '../components/gt';
import { SaveMark } from '../components/Micro';
import { FlipSheet } from '../components/FlipSheet';

interface Entry {
  id: string;
  word: string;
  pos: string;
  uz: string;
  en: string;
  status: string;
  url: string;
}

const POS: { id: string; label: string }[] = [
  { id: '', label: 'Hammasi' },
  { id: 'noun', label: 'Ot' },
  { id: 'verb', label: "Fe'l" },
  { id: 'adj', label: 'Sifat' },
  { id: 'adv', label: 'Ravish' },
  { id: 'pron', label: 'Olmosh' },
  { id: 'num', label: 'Son' },
  { id: 'intj', label: 'Undov' },
];
const POS_LABEL: Record<string, string> = { noun: 'Ot', verb: "Fe'l", adj: 'Sifat', adv: 'Ravish', pron: 'Olmosh', intj: 'Undov', det: 'Aniqlovchi', num: 'Son', counter: "Hisob so'zi" };
const fmt = (n: number) => n.toLocaleString('ru-RU').replace(/[, ]/g, ' ');

export function Dictionary() {
  const { state, update } = useStore();
  const [q, setQ] = useState('');
  const [pos, setPos] = useState('');
  const [items, setItems] = useState<Entry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const ac = useRef<AbortController | null>(null);

  const load = (query: string, p: number, part: string, append: boolean) => {
    ac.current?.abort();
    const c = new AbortController();
    ac.current = c;
    setBusy(true);
    setError(false);
    fetch(`./api/dict?q=${encodeURIComponent(query)}&page=${p}&pos=${part}`, { signal: c.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { items: Entry[]; total: number; page: number; pages: number }) => {
        setItems((old) => (append ? [...old, ...d.items] : d.items));
        setTotal(d.total);
        setPage(d.page);
        setPages(d.pages);
        setBusy(false);
      })
      .catch((e: Error) => {
        if (e.name === 'AbortError') return;
        setBusy(false);
        setError(true);
      });
  };

  // Yozish to'xtagach 250 ms — qidiruv.
  useEffect(() => {
    const t = window.setTimeout(() => load(q, 1, pos, false), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q, pos]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => ac.current?.abort(), []);

  const mine = new Set(state.customWords.map((w) => w.fr));
  const toggle = (e: Entry) => {
    const meaning = (e.uz || e.en).split(/[;]/)[0].trim().slice(0, 80);
    update((s) =>
      s.customWords.some((w) => w.fr === e.word)
        ? { ...s, customWords: s.customWords.filter((w) => w.fr !== e.word) }
        : { ...s, customWords: [...s.customWords, { fr: e.word, uz: meaning, addedAt: Date.now() }].slice(-300) },
    );
  };

  return (
    <div className="page gt-page gt-stagger">
      <Head art="token" title="Lug'at" sub={`${fmt(30000)} ta koreyscha so'z · o'zbekcha izohlar bilan`} />

      <div className="gt-dict-bar">
        <label className="gt-search">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Qidiring: 사랑, sevgi yoki love"
            aria-label="Lug'atdan qidirish"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {q && (
            <button type="button" className="gt-x" onClick={() => setQ('')} aria-label="Tozalash">
              <Ic name="close" size={16} />
            </button>
          )}
        </label>
        <div className="gt-chips" role="tablist" aria-label="So'z turkumi">
          {POS.map((p) => (
            <button key={p.id} type="button" role="tab" aria-selected={pos === p.id} className={pos === p.id ? 'on' : ''} onClick={() => setPos(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <p className="gt-note" aria-live="polite">
        {busy && !items.length ? 'Qidirilmoqda…' : error ? "Lug'at yuklanmadi — internetni tekshiring." : q ? `${fmt(total)} ta natija` : `${fmt(total)} ta so'z`}
      </p>
      {error && (
        <button type="button" className="gt-btn soft" onClick={() => load(q, 1, pos, false)}>
          <Ic name="refresh" size={18} /> Qayta urinish
        </button>
      )}
      {busy && !items.length && <div className="gt-words gt-skel" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} />)}</div>}

      {!busy && !items.length && (error || q) && <Empty mood={error ? 'confused' : 'detective'}>{!error && <p>Bunday so'z topilmadi. Boshqacha yozib ko'ring.</p>}</Empty>}

      {items.length > 0 && (
        <ul className={`gt-words gt-entries ${busy ? 'busy' : ''}`}>
          {items.map((e, i) => (
            <li key={e.id}>
              <button type="button" className="gt-entry" onClick={() => setOpen(i)}>
                <b lang="ko">{e.word}</b>
                <span className="gt-grow">
                  {e.uz || e.en.split(';')[0]}
                  {e.pos && <small>{POS_LABEL[e.pos] ?? e.pos}</small>}
                </span>
                {mine.has(e.word) && <span className="gt-saved" title="Saqlandi"><Ic name="check" size={14} /></span>}
              </button>
              {ttsSupported() && (
                <button type="button" className="gt-say" onClick={() => speak(e.word, state.settings.ttsRate)} aria-label={`${e.word} — tinglash`}>
                  <Ic name="speaker" size={20} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {open != null && items[open] && (
        <FlipSheet
          list={items.map((e) => ({ word: e.word, uz: (e.uz || e.en.split(';')[0]).trim(), sub: e.uz && e.en ? e.en.split(';')[0] : undefined, tag: e.pos ? POS_LABEL[e.pos] ?? e.pos : "Lug'at" }))}
          index={open}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
          say={(w) => { if (ttsSupported()) speak(w, state.settings.ttsRate); }}
          lang="ko"
          extra={() => {
            const e = items[open];
            return (
              <>
                <SaveMark saved={mine.has(e.word)} count={state.customWords.length} onToggle={() => toggle(e)} label="So'zlarimga" />
                {e.status !== 'source_only' && e.uz && <span className="ws-ai">AI tarjima</span>}
                {e.url && (
                  <a href={e.url} target="_blank" rel="noreferrer" className="dict-src">
                    Wiktionary ›
                  </a>
                )}
              </>
            );
          }}
        />
      )}

      {page < pages && !error && (
        <button type="button" className="gt-btn soft lg" disabled={busy} onClick={() => load(q, page + 1, pos, true)}>
          {busy ? 'Yuklanmoqda…' : "Ko'proq ko'rsatish"}
        </button>
      )}

      <p className="gt-note">
        Manba: Wiktionary (Kaikki.org), CC BY-SA 4.0. O'zbekcha izohlar — AI tarjima, mutaxassis tekshiruvidan o'tmagan.
      </p>
    </div>
  );
}
