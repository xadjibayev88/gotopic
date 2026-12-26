import { Item3D } from '../components/Item3D';
import { ALL_LESSONS } from '../data/course';
import { Ic } from '../components/Icons';
import { wordRecall } from '../engine/game';
import { dueToday } from '../engine/memory';
import { MemoryPlan } from '../components/MemoryPlan';
import { speak, ttsSupported } from '../engine/audio';
import { useStore } from '../state/store';
import { Mascot } from '../components/Mascot';
import { FishIcon } from '../components/TopBarIcons';
import { Chevron, firstHangul, Head, Jamo, Ring } from '../components/gt';
import type { SessionConfig } from './Session';
import { SwipeRow, UndoStrip } from '../components/SwipeRow';
import { useCallback, useState, type ReactNode } from 'react';

export function Practice({ onStart }: { onStart: (c: SessionConfig) => void }) {
  const { state, update } = useStore();
  const learned = [
    ...ALL_LESSONS.filter((l) => state.lessonsDone[l.id]).flatMap((l) => l.words),
    ...state.customWords.map((w) => ({ fr: w.fr, uz: w.uz, emoji: '📝' as string | undefined })),
  ];
  const mistakes = Object.keys(state.mistakes).length;
  const now = Date.now();
  const rows = learned
    .map((w) => ({ w, r: state.words[w.fr] ? wordRecall(state.words[w.fr], now) : 0 }))
    .sort((a, b) => a.r - b.r);
  const disabled = learned.length === 0;
  const avg = rows.length ? rows.reduce((a, x) => a + x.r, 0) / rows.length : 0;
  const weak = rows.filter((x) => x.r < 0.7).length;
  const stats = rows.map(({ w }) => state.words[w.fr]);
  const due = stats.some((x) => dueToday(x, now));

  // O'chirilgan so'z «Qaytarish» uchun asl joyi bilan eslab qolinadi (Inline Undo).
  type Custom = (typeof state.customWords)[number];
  const [removed, setRemoved] = useState<{ word: Custom; index: number; pos: number } | null>(null);
  const clearRemoved = useCallback(() => setRemoved(null), []);
  const removeWord = (fr: string, pos: number) => {
    const index = state.customWords.findIndex((x) => x.fr.toLowerCase() === fr.toLowerCase());
    if (index < 0) return;
    setRemoved({ word: state.customWords[index], index, pos });
    update((s) => ({ ...s, customWords: s.customWords.filter((x) => x.fr.toLowerCase() !== fr.toLowerCase()) }));
  };
  const undoRemove = () => {
    if (!removed) return;
    const { word, index } = removed;
    update((s) => {
      if (s.customWords.some((x) => x.fr.toLowerCase() === word.fr.toLowerCase())) return s;
      const next = [...s.customWords];
      next.splice(Math.min(index, next.length), 0, word);
      return { ...s, customWords: next };
    });
    setRemoved(null);
  };
  const firstRemovable = rows.findIndex(({ w }) => w.emoji === '📝');
  const undo = removed ? <UndoStrip key={removed.word.fr} label={removed.word.fr} onUndo={undoRemove} onExpire={clearRemoved} /> : null;

  return (
    <div className="page gt-page gt-stagger">
      <Head art="gears" title="Mashqlar" sub={rows.length ? `${rows.length} ta so'z xotirangizda` : 'Takrorlash — eng yaxshi xotira mashqi.'} />

      {/* Asosiy amal: so'zlar kuchi halqasi va aqlli takrorlash bitta kartada */}
      <section className="gt-night gt-smart">
        {disabled ? (
          <div className="gt-smart-empty">
            <Mascot emotion="reading" size={110} />
            <p>Mashq qilish uchun avval kamida bitta darsni tugating.</p>
          </div>
        ) : (
          <div className="gt-smart-top">
            <Ring value={avg} size={92} stroke={9} label={`O'rtacha kuch ${Math.round(avg * 100)}%`}>
              <b>{Math.round(avg * 100)}%</b>
            </Ring>
            <div>
              <small>So'zlar kuchi</small>
              <h2>{!due ? "Zo'r holat!" : avg >= 0.6 ? 'Takrorlash vaqti' : "So'zlar unutilyapti"}</h2>
              <p>
                <span className={weak ? 'warn' : ''}>{`${weak} ta zaif`}</span>
                <span className={mistakes ? 'bad' : ''}>{`${mistakes} ta xato`}</span>
              </p>
            </div>
          </div>
        )}
        {!disabled && <MemoryPlan stats={stats} now={now} />}
        <button type="button" className="gt-btn main lg" disabled={disabled} onClick={() => onStart({ kind: 'practice', mode: 'smart' })}>
          <Ic name="brain" size={22} /> Aqlli takrorlash <em>+1 <FishIcon /></em>
        </button>
      </section>

      <div className="gt-duo">
        <button type="button" className="gt-card gt-tile" disabled={disabled || mistakes === 0} onClick={() => onStart({ kind: 'practice', mode: 'mistakes' })}>
          <span className="gt-ico pink"><Item3D name="target" size={52} /></span>
          {mistakes > 0 && <span className="gt-badge">{mistakes}</span>}
          <b>Xatolar ustida ishlash</b>
          <small>{mistakes ? `${mistakes} ta xato kutmoqda` : "Hozircha xato yo'q"}</small>
        </button>
        <button type="button" className="gt-card gt-tile" disabled={disabled || !ttsSupported()} onClick={() => onStart({ kind: 'practice', mode: 'listening' })}>
          <span className="gt-ico"><Item3D name="headphones" size={52} /></span>
          <b>Tinglash mashqi</b>
          <small>{ttsSupported() ? "Quloqni koreys nutqiga o'rgating" : "Brauzeringiz ovozni qo'llamaydi"}</small>
        </button>
      </div>

      <a className="gt-card gt-dictlink" href="#/dict">
        <Jamo tone="grad" size={56}>한</Jamo>
        <span className="gt-grow">
          <b>Lug'at · 30 000 so'z</b>
          <small>Istalgan koreyscha so'zni toping, tinglang va saqlang</small>
        </span>
        <Chevron />
      </a>

      <a className="gt-card gt-dictlink" href="#/write">
        <Jamo tone="soft" shape="circle" size={56}>ㄱ</Jamo>
        <span className="gt-grow">
          <b>Qo'lda yozish</b>
          <small>Hangul harflari va so'zlarni chiziq tartibi bilan yozing</small>
        </span>
        <Chevron />
      </a>

      <section className="gt-card gt-topiklink">
        <a href="#/topik" className="gt-topiklink-h">
          <b>TOPIK mashqlari</b>
          <Chevron />
        </a>
        <div>
          {([['gram', 'letters', 'Grammatika', '186 ta savol'], ['read', 'book', "O'qish", 'TOPIK matnlari'], ['listen', 'headphones', 'Tinglash', 'Dialoglar']] as const).map(([id, icon, name, note]) => (
            <a key={id} href={`#/topik?tab=${id}`}>
              <span className="gt-ico"><Item3D name={icon} size={46} /></span>
              <b>{name}</b>
              <small>{note}</small>
            </a>
          ))}
        </div>
      </section>

      <a className="gt-card gt-games" href="#/games">
        <span className="gt-games-shapes" lang="ko" aria-hidden="true"><i>ㅇ</i><i>ㅁ</i><i>ㅅ</i></span>
        <span className="gt-grow">
          <b>O'yinlar</b>
          <small>Yo'lak poygasi, So'z yomg'iri, Mavzu charxi va yana 7 ta o'yin</small>
        </span>
        <em className="gt-gold">2x XP</em>
      </a>

      <div className="gt-duo">
        <a href="#/books" className="gt-card gt-tile">
          <span className="gt-ico"><Item3D name="book" size={52} /></span>
          <b>Kutubxona</b>
          <small>Kitoblar va hikoyalar</small>
        </a>
        <a href="#/drama" className="gt-card gt-tile">
          <span className="gt-ico pink"><Item3D name="film" size={52} /></span>
          <b>K-Drama & kino</b>
          <small>Mashhur lavhalar bilan</small>
        </a>
      </div>

      {rows.length > 0 && (
        <>
          <h2 className="gt-h2">
            So'zlarim <span>{rows.length}</span>
          </h2>
          <div className="gt-words">
            {rows.map(({ w, r }, i) => {
              const removable = w.emoji === '📝';
              const content = (
                <div role="button" tabIndex={0} className="gt-word" onClick={() => speak(w.fr, state.settings.ttsRate)}>
                  <Jamo size={42} shape={i % 2 ? 'circle' : 'square'}>{firstHangul(w.fr)}</Jamo>
                  <span className="gt-grow">
                    <b>{w.fr}</b>
                    <small>{w.uz}</small>
                  </span>
                  <span className={`gt-power ${r < 0.35 ? 's-weak' : r < 0.7 ? 's-mid' : 's-strong'}`} title={`${Math.round(r * 100)}%`}>
                    {[0, 1, 2, 3].map((k) => (
                      <i key={k} className={r > k * 0.25 + 0.05 ? 'on' : ''} />
                    ))}
                  </span>
                  {removable && (
                    <button
                      type="button"
                      className="gt-x"
                      aria-label={`${w.fr} — lug'atdan chiqarish`}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeWord(w.fr, i);
                      }}
                    >
                      <Ic name="close" size={14} />
                    </button>
                  )}
                </div>
              );
              const node: ReactNode = removable ? (
                <SwipeRow key={w.fr + w.uz} hint={i === firstRemovable} onDelete={() => removeWord(w.fr, i)}>
                  {content}
                </SwipeRow>
              ) : (
                <div key={w.fr + w.uz}>{content}</div>
              );
              return removed && removed.pos === i ? [undo, node] : node;
            })}
            {removed && removed.pos >= rows.length && undo}
          </div>
        </>
      )}
    </div>
  );
}
