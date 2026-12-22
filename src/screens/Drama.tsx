// K-Drama & Movie Clips: rasmiy treylerlar (YouTube, faqat embed — fayl saqlanmaydi) va mavzuga oid o'quv gaplari.
// Gaplar GoTopic tomonidan yozilgan; film subtitri emas — bu har lavhada ochiq aytiladi.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { clipPart, useClips, useParams } from '../engine/study';
import { libraryOf, patchClip, saveWord } from '../engine/game';
import { speak, stopSpeaking } from '../engine/audio';
import { uiMotionAllowed } from '../engine/motion';
import { haptic } from '../engine/haptic';
import { useStore } from '../state/store';
import { LEVELS, type Clip } from '../shared/study';
import { firstHangul, Head, Jamo, Ring } from '../components/gt';
import { FavButton, LevelTag, MiniQuiz, Skeleton, StudyLines } from '../components/study';
import { Ic } from '../components/Icons';

const open = (id: string) => { location.hash = `#/drama?id=${encodeURIComponent(id)}`; };
type Filter = 'all' | 'fav' | (typeof LEVELS)[number];

/** Dizayn muqovasi: film kadri yoki posteri ishlatilmaydi, faqat koreyscha nom. */
function Poster({ c, big }: { c: Clip; big?: boolean }) {
  return (
    <span className={`dr-poster ${big ? 'big' : ''} ${c.kind}`} aria-hidden="true">
      <i lang="ko">{firstHangul(c.titleKo)}</i>
      <b lang="ko" data-no-i18n>{c.titleKo}</b>
    </span>
  );
}

export function Drama() {
  const { state } = useStore();
  const id = useParams('drama').get('id');
  const { list, retry } = useClips();
  const [f, setF] = useState<Filter>('all');
  const [kind, setKind] = useState(0);
  const lib = libraryOf(state).clips;
  useEffect(() => { window.scrollTo(0, 0); }, [id]);

  if (!list) return <div className="gt-page"><Head title="K-Drama & kino" /><Skeleton grid /></div>;
  const clip = list.find((c) => c.id === id);
  if (clip) return <ClipPage key={clip.id} clip={clip} />;

  const shown = list.filter((c) => (f === 'all' || (f === 'fav' ? lib[c.id]?.fav : c.level === f)) && (kind === 0 || c.kind === (kind === 1 ? 'film' : 'serial')));
  const last = list.filter((c) => lib[c.id] && clipPart(c, lib[c.id]) < 1).sort((a, b) => lib[b.id].at - lib[a.id].at)[0];
  const hero = last ?? list.find((c) => !lib[c.id]) ?? list[0];
  const seen = list.filter((c) => lib[c.id]?.watched).length;
  return (
    <div className="gt-page gt-stagger">
      <Head title="K-Drama & kino" sub={`${seen} / ${list.length} lavha ko'rilgan`} />
      {hero && (
        <button type="button" className="gt-card gt-night dr-hero" onClick={() => open(hero.id)}>
          <Poster c={hero} big />
          <span className="dr-heroin">
            <small>{last ? 'Davom ettiring' : 'Bugungi tanlov'}</small>
            <b data-no-i18n>{hero.title}</b>
            <span className="dr-meta" data-no-i18n><LevelTag level={hero.level} /> {hero.year} · {hero.genre}</span>
          </span>
          <span className="dr-go"><Ic name="play" size={24} /></span>
        </button>
      )}
      <div className="gt-seg" style={{ '--n': 3, '--at': kind } as CSSProperties}>
        <i />
        {['Hammasi', 'Filmlar', 'Seriallar'].map((t, i) => <button key={t} type="button" className={kind === i ? 'on' : ''} onClick={() => setKind(i)}>{t}</button>)}
      </div>
      <div className="gt-chips">
        {(['all', 'fav', ...LEVELS.slice(0, 4)] as Filter[]).map((x) => <button key={x} type="button" className={f === x ? 'on' : ''} onClick={() => setF(x)}>{x === 'all' ? 'Barcha daraja' : x === 'fav' ? 'Sevimlilar' : x}</button>)}
      </div>
      {!list.length ? (
        <div className="gt-empty"><p>Lavhalar yuklanmadi.</p><button type="button" className="gt-btn soft" onClick={retry}>Qayta urinish</button></div>
      ) : !shown.length ? <p className="gt-empty">Bu filtrda lavha yo'q.</p> : (
        <div className="st-grid gt-swap" key={`${f}-${kind}`}>
          {shown.map((c) => {
            const v = clipPart(c, lib[c.id]);
            return (
              <button key={c.id} type="button" className="st-card" onClick={() => open(c.id)}>
                <Poster c={c} />
                {v > 0 && <span className="st-ring"><Ring value={v} size={38} stroke={4} label={`${Math.round(v * 100)}%`}>{v >= 1 && <Ic name="check" size={16} />}</Ring></span>}
                <b data-no-i18n>{c.title}</b>
                <small data-no-i18n><LevelTag level={c.level} /> {c.year}</small>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const TABS = ['Gaplar', "So'zlar", 'Grammatika', 'Test'];

function ClipPage({ clip: c }: { clip: Clip }) {
  const { state, update } = useStore();
  const p = libraryOf(state).clips[c.id];
  const [tab, setTab] = useState(0);
  const [play, setPlay] = useState(false);
  const tabs = useRef<HTMLDivElement>(null);
  const patch = (fn: Parameters<typeof patchClip>[2]) => update((s) => patchClip(s, c.id, fn));
  const saved = useMemo(() => new Set(state.customWords.map((w) => w.fr)), [state.customWords]);
  const watch = `https://www.youtube.com/watch?v=${c.video.yt}`;
  return (
    <div className="gt-page dr-page">
      <div className="dr-video">
        {play ? (
          <iframe src={`https://www.youtube-nocookie.com/embed/${c.video.yt}?autoplay=1&playsinline=1&rel=0`} title={c.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <button type="button" onClick={() => { stopSpeaking(); haptic(); setPlay(true); }} aria-label="Treylerni ko'rish">
            <Poster c={c} big />
            <span className="dr-go"><Ic name="play" size={30} /></span>
          </button>
        )}
      </div>
      <header className="dr-title">
        <div className="gt-grow" data-no-i18n>
          <h1>{c.title}</h1>
          <span className="dr-meta"><LevelTag level={c.level} /> {c.year} · {c.genre}</span>
        </div>
        <FavButton on={!!p?.fav} onClick={() => patch((x) => ({ fav: !x.fav }))} />
      </header>
      <p className="gt-note" data-no-i18n>{c.about}</p>
      <div className="dr-src">
        <a href={watch} target="_blank" rel="noopener noreferrer" className="gt-btn soft sm"><Ic name="film" size={18} /> YouTube'da ochish</a>
        <button type="button" className={`gt-btn sm ${p?.watched ? 'soft' : 'main'}`} aria-pressed={!!p?.watched} onClick={() => { haptic('success'); patch((x) => ({ watched: !x.watched })); }}>{p?.watched && <Ic name="check" size={18} />} {p?.watched ? "Ko'rilgan" : "Ko'rdim"}</button>
      </div>
      <p className="gt-note">Video manbasi: <span data-no-i18n>{c.video.channel}</span> (YouTube). Quyidagi gaplar — GoTopic yozgan o'quv matni, film subtitri emas.</p>

      <div className="gt-seg dr-tabs" ref={tabs} style={{ '--n': 4, '--at': tab } as CSSProperties}>
        <i />
        {TABS.map((t, i) => <button key={t} type="button" className={tab === i ? 'on' : ''} onClick={() => { stopSpeaking(); setTab(i); tabs.current?.scrollIntoView({ block: 'start', behavior: uiMotionAllowed() ? 'smooth' : 'auto' }); }}>{t}</button>)}
      </div>
      <div className="gt-swap st-tab" key={tab}>
        {tab === 0 && <StudyLines lines={c.lines} about={c.title} heard={p?.lines} onHeard={(i) => { if (!p?.lines.includes(i)) patch((x) => ({ lines: x.lines.includes(i) ? x.lines : [...x.lines, i] })); }} />}
        {tab === 1 && (
          <div className="gt-words" data-no-i18n>
            {c.words.map((w, i) => (
              <div key={w.ko} className="gt-word" role="button" tabIndex={0} onClick={() => speak(w.ko, state.settings.ttsRate)}>
                <Jamo size={42} shape={i % 2 ? 'circle' : 'square'}>{firstHangul(w.ko)}</Jamo>
                <span className="gt-grow"><b lang="ko">{w.ko}</b><small>{w.uz}</small></span>
                <button type="button" className={`gt-ibtn ${saved.has(w.ko) ? 'on' : ''}`} disabled={saved.has(w.ko)} aria-label="Lug'atga saqlash" onClick={(e) => { e.stopPropagation(); haptic('success'); update((s) => saveWord(s, w.ko, w.uz)); }}><Ic name={saved.has(w.ko) ? 'check' : 'book'} size={20} /></button>
              </div>
            ))}
          </div>
        )}
        {tab === 2 && (c.grammar ? (
          <section className="gt-card st-gram" data-no-i18n>
            <h2>{c.grammar.title}</h2>
            <p>{c.grammar.text}</p>
            {c.grammar.examples.map((e) => (
              <button key={e.ko} type="button" onClick={() => speak(e.ko, state.settings.ttsRate)}><Ic name="speaker" size={20} /><span><b lang="ko">{e.ko}</b><small>{e.uz}</small></span></button>
            ))}
          </section>
        ) : <p className="gt-empty">Bu lavhada grammatika izohi yo'q.</p>)}
        {tab === 3 && <MiniQuiz lines={c.lines} words={c.words} rewardKey={`clip:${c.id}`} xp={15} gems={5} onPass={(score) => patch((x) => ({ quiz: Math.max(x.quiz ?? 0, score) }))} next={{ label: 'Katalogga qaytish', go: () => { location.hash = '#/drama'; } }} />}
      </div>
    </div>
  );
}
