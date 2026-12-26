// Kutubxona: katalog (qidiruv, turkum, daraja, saralash), kitob sahifasi va o'qish. To'liq matn faqat huquqi aniq asarlarda;
// zamonaviy mashhur kitoblar — katalog ma'lumoti va rasmiy do'kon havolasi.
import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { bookPart, useBooks, useParams } from '../engine/study';
import { libraryOf, patchBook } from '../engine/game';
import { stopSpeaking } from '../engine/audio';
import { freeScroll, openAtTop } from '../engine/scrollTop';
import { useStore } from '../state/store';
import type { Book, Rights } from '../shared/study';
import { Bar, Chevron, firstHangul, Head } from '../components/gt';
import { Empty } from '../components/Empty';
import { FavButton, LevelTag, MiniQuiz, Skeleton, StudyLines, WordList } from '../components/study';
import { ChapterFilm, FilmBg, YouTubeBox } from '../components/film';
import { Ic } from '../components/Icons';

const go = (id: string, ch?: number) => { location.hash = `#/books?id=${encodeURIComponent(id)}${ch === undefined ? '' : `&ch=${ch}`}`; };
const RIGHTS: Record<Rights, string> = { original: 'GoTopic original asari', adapted: 'Jamoat mulki asosida qayta hikoya', public: 'Jamoat mulki — asl matn', licensed: 'Ruxsat bilan joylangan', catalog: 'Faqat katalog — matni himoyalangan' };
const SORTS = { level: 'Daraja', author: 'Muallif', title: 'Nomi', year: 'Yangi' } as const;
type Sort = keyof typeof SORTS;

// Eski kitoblar progressi (gotopic.books.v1) o'chirilmaydi; ehtiyot nusxasi ham saqlanadi.
function backupOld() {
  try {
    const old = localStorage.getItem('gotopic.books.v1');
    if (old && !localStorage.getItem('gotopic.books.v1.backup')) localStorage.setItem('gotopic.books.v1.backup', old);
  } catch { /* xotira yopiq */ }
}

function Cover({ b, big }: { b: Book; big?: boolean }) {
  const film = b.video || b.chapters.some((c) => c.film);
  return (
    <span className={`lb-cover r-${b.rights} ${big ? 'big' : ''} ${b.cover ? 'art' : ''}`} aria-hidden="true">
      {b.cover ? <img className="fm-cov" src={b.cover} alt="" loading="lazy" decoding="async" /> : <i lang="ko">{firstHangul(b.titleKo)}</i>}
      <b lang="ko" data-no-i18n>{b.titleKo}</b>
      <small lang="ko" data-no-i18n>{b.authorKo}</small>
      {film && !big && <span className="lb-film"><Ic name="play" size={18} /></span>}
    </span>
  );
}

export function LibraryScreen() {
  const { state } = useStore();
  const params = useParams('books');
  const id = params.get('id');
  const ch = params.get('ch');
  const { list, retry } = useBooks();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [sort, setSort] = useState<Sort>('level');
  const lib = libraryOf(state).books;
  useEffect(backupOld, []);
  useLayoutEffect(openAtTop, [id, ch]);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (list ?? [])
      .filter((b) => (cat === 'all' || (cat === 'fav' ? lib[b.id]?.fav : b.category === cat)) && (!s || [b.title, b.titleKo, b.author, b.authorKo].some((x) => x.toLowerCase().includes(s))))
      .sort((a, b) => (sort === 'year' ? b.year - a.year : String(a[sort]).localeCompare(String(b[sort]))) || a.title.localeCompare(b.title));
  }, [list, q, cat, sort, lib]);

  if (!list) return <div className="gt-page"><Head art="stack" title="Kutubxona" /><Skeleton grid /></div>;
  const book = list.find((b) => b.id === id);
  if (book && ch !== null && book.chapters[Number(ch)]) return <Reader key={`${id}-${ch}`} book={book} at={Number(ch)} />;
  if (book) return <BookPage book={book} />;

  const last = list.filter((b) => b.chapters.length && lib[b.id]?.at && bookPart(b, lib[b.id]) < 1).sort((a, b) => lib[b.id].at - lib[a.id].at)[0];
  const group = (t: string, items: Book[]) => items.length > 0 && (
    <section className="lb-sec">
      <h2 className="gt-h2">{t} <span>{items.length}</span></h2>
      <div className="st-grid">
        {items.map((b) => {
          const v = bookPart(b, lib[b.id]);
          return (
            <button key={b.id} type="button" className="st-card" onClick={() => go(b.id)}>
              <Cover b={b} />
              <b data-no-i18n>{b.title}</b>
              <small data-no-i18n><LevelTag level={b.level} /> {b.author}</small>
              {v > 0 && <Bar value={v} label={`${Math.round(v * 100)}%`} />}
            </button>
          );
        })}
      </div>
    </section>
  );
  return (
    <div className="gt-page gt-stagger">
      <Head art="stack" title="Kutubxona" sub="Koreyscha o'qing, tinglang va so'z yig'ing" />
      {last && (
        <button type="button" className="gt-card gt-night lb-last" onClick={() => go(last.id, Math.min(lib[last.id].chapter, last.chapters.length - 1))}>
          <Cover b={last} />
          <span className="gt-grow"><small>O'qishni davom ettiring</small><b data-no-i18n>{last.title}</b><Bar value={bookPart(last, lib[last.id])} tone="light" /></span>
          <Chevron />
        </button>
      )}
      <label className="gt-search"><Ic name="book" size={20} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Kitob yoki muallif" aria-label="Kitob yoki muallif" /></label>
      <div className="gt-chips">
        {['all', 'fav', ...new Set(list.map((b) => b.category))].map((c) => <button key={c} type="button" className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c === 'all' ? 'Hammasi' : c === 'fav' ? 'Sevimlilar' : c}</button>)}
      </div>
      <label className="lb-sort"><span>Saralash</span>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>{Object.entries(SORTS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
      </label>
      {!list.length ? <Empty mood="confused"><p>Kutubxona yuklanmadi.</p><button type="button" className="gt-btn soft" onClick={retry}>Qayta urinish</button></Empty>
        : !shown.length ? <Empty mood="detective"><p>Mos kitob topilmadi.</p></Empty>
          : <>{group("To'liq o'qish mumkin", shown.filter((b) => b.chapters.length))}{group('Mashhur kitoblar', shown.filter((b) => !b.chapters.length))}</>}
    </div>
  );
}

function BookPage({ book: b }: { book: Book }) {
  const { state, update } = useStore();
  const p = libraryOf(state).books[b.id];
  const v = bookPart(b, p);
  const at = p?.mark?.chapter ?? Math.min(p?.chapter ?? 0, Math.max(0, b.chapters.length - 1));
  return (
    <div className="gt-page gt-stagger">
      <section className={`gt-card gt-night lb-hero ${b.film ? 'live' : ''}`}>
        {b.film && <FilmBg src={b.film} />}
        {!b.film && <Cover b={b} big />}
        <div data-no-i18n>
          <h1>{b.title}</h1>
          <p>{b.author} · {b.year}</p>
          <span className="dr-meta"><LevelTag level={b.level} /> {b.category}</span>
        </div>
      </section>
      <div className="lb-row">
        <p className="gt-grow" data-no-i18n>{b.about}</p>
        <FavButton on={!!p?.fav} onClick={() => update((s) => patchBook(s, b.id, (x) => ({ fav: !x.fav })))} />
      </div>
      <p className="gt-note lb-rights"><Ic name="shield" size={18} /> <span>{RIGHTS[b.rights]}{b.sourceUrl && <> · <a href={b.sourceUrl} target="_blank" rel="noopener noreferrer">Manba</a></>}</span></p>
      {b.chapters.length > 0 ? (
        <>
          <button type="button" className="gt-btn main lg" onClick={() => go(b.id, at)}>{p?.mark ? "Xatcho'pdan davom etish" : v > 0 ? 'Davom etish' : "O'qishni boshlash"}</button>
          <div className="gt-words">
            {b.chapters.map((c, i) => {
              const done = p?.done.includes(c.id);
              return (
                <button key={c.id} type="button" className="gt-word lb-ch" onClick={() => go(b.id, i)}>
                  {c.film ? <span className="lb-shot"><img src={`${c.film}.jpg`} alt="" loading="lazy" /><span className={done ? 'ok' : ''}><Ic name={done ? 'check' : 'play'} size={16} /></span></span>
                    : <span className={`gt-ico ${done ? '' : 'pink'}`}>{done ? <Ic name="check" size={22} /> : <b data-no-i18n>{i + 1}</b>}</span>}
                  <span className="gt-grow" data-no-i18n><b>{i + 1}. {c.title}</b><small lang="ko">{c.titleKo}</small></span>
                  <Chevron />
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          {b.video && (
            <>
              <YouTubeBox yt={b.video.yt} title={b.video.title} />
              <p className="gt-note" data-no-i18n>{b.video.title} · {b.video.channel} (YouTube)</p>
            </>
          )}
          <p className="gt-note">Bu kitob mualliflik huquqi bilan himoyalangan, shuning uchun matni GoTopic'da yo'q. Uni rasmiy do'kondan olishingiz mumkin.</p>
          <div className="gt-duo">{b.buy?.map((s) => <a key={s.name} className="gt-btn soft lg" href={s.url} target="_blank" rel="noopener noreferrer" data-no-i18n>{s.name}</a>)}</div>
        </>
      )}
    </div>
  );
}

const NONE: never[] = [];
function Reader({ book: b, at }: { book: Book; at: number }) {
  const { state, update } = useStore();
  const p = libraryOf(state).books[b.id];
  const c = b.chapters[at];
  const [quiz, setQuiz] = useState(false);
  const mark = p?.mark?.chapter === at ? p.mark.line : undefined;
  useEffect(() => {
    update((s) => patchBook(s, b.id, () => ({ chapter: at })));
    if (mark === undefined) return;
    const t = window.setTimeout(() => { freeScroll(); document.getElementById(`line-${mark}`)?.scrollIntoView({ block: 'center' }); }, 350);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const more = at + 1 < b.chapters.length;
  return (
    <div className="gt-page">
      <header className="lb-rhead">
        <small data-no-i18n>{b.title} · {at + 1}/{b.chapters.length}</small>
        <h1 data-no-i18n>{c.title}</h1>
        <p lang="ko" data-no-i18n>{c.titleKo}</p>
        <Bar value={bookPart(b, p)} label="O'qish progressi" />
      </header>
      {quiz ? (
        <MiniQuiz lines={c.lines} words={c.words ?? NONE} ask={c.ask} rewardKey={`book:${c.id}`} xp={12} gems={4}
          onPass={() => update((s) => patchBook(s, b.id, (x) => ({ done: x.done.includes(c.id) ? x.done : [...x.done, c.id], chapter: more ? at + 1 : at, mark: x.mark?.chapter === at ? undefined : x.mark })))}
          next={more ? { label: 'Keyingi bob', go: () => go(b.id, at + 1) } : { label: 'Kitobga qaytish', go: () => go(b.id) }} />
      ) : (
        <>
          {c.film && <ChapterFilm src={c.film} lines={c.lines} title={c.title} />}
          <StudyLines lines={c.lines} about={`${b.titleKo}, ${b.authorKo}`} mark={mark} onMark={(line) => update((s) => patchBook(s, b.id, () => ({ mark: mark === line ? undefined : { chapter: at, line } })))} />
          {!!c.words?.length && <section className="lb-sec"><h2 className="gt-h2">Bobdagi so'zlar</h2><WordList words={c.words} /></section>}
          <button type="button" className="gt-btn main lg" onClick={() => { stopSpeaking(); setQuiz(true); window.scrollTo(0, 0); }}>Bob bo'yicha mini test</button>
        </>
      )}
    </div>
  );
}
