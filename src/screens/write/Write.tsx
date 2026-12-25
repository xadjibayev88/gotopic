// Qo'lda yozish mashqi: harf chizib ko'rsatiladi → ustidan yoziladi → konturisiz, xotiradan yoziladi.
// Chizish va tekshirish — hanzi-writer (github.com/chanind/hanzi-writer, MIT). Ilovaga xos hamma narsa host.tsx da.
import HanziWriter from 'hanzi-writer';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Ic } from '../../components/Icons';
import { charData, CREDIT, LANG, Page, Seg, useWriteHost, type Item } from './host';

type Step = 0 | 1 | 2;
const NEXT_AFTER = 620;
/** Xotiradan yozishda bitta belgiga ruxsat etilgan xato chiziqlar. */
const MISS_LIMIT = 2;

interface PadEvents { watched: () => void; stroke: (n: number) => void; miss: () => void; written: (misses: number) => void }

/** Yozish maydoni. hanzi-writer bir marta yaratiladi, belgi va bosqich almashganda qayta ishlatiladi. */
function Pad({ char, step, run, theme, on }: { char: string; step: Step; run: number; theme: string; on: PadEvents }) {
  const box = useRef<HTMLDivElement>(null);
  const pen = useRef<HanziWriter | null>(null);
  const [size, setSize] = useState(0);
  const ev = useRef(on);
  ev.current = on;
  useLayoutEffect(() => {
    const el = box.current!;
    const fit = () => { const w = Math.round(el.clientWidth); if (w) setSize(w); };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = box.current!;
    if (!size) return;
    const css = getComputedStyle(el), color = (k: string) => css.getPropertyValue(k).trim();
    pen.current = HanziWriter.create(el, char, {
      width: size, height: size, padding: Math.round(size * 0.05), showCharacter: false, showOutline: false,
      strokeColor: color('--hw-ink'), outlineColor: color('--hw-ghost'), drawingColor: color('--hw-ink'), highlightColor: color('--hw-hint'), highlightCompleteColor: color('--hw-hint'),
      drawingWidth: 34, drawingFadeDuration: 240, strokeFadeDuration: 280, strokeAnimationSpeed: 1.1, delayBetweenStrokes: 180, strokeHighlightSpeed: 1.6,
      charDataLoader: (c, ok, fail) => { const d = charData(c); if (d) ok(d); else fail?.(new Error(c)); },
    });
    return () => { pen.current?.cancelQuiz(); pen.current = null; el.querySelector('svg')?.remove(); };
  }, [size, theme]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const w = pen.current;
    if (!w) return;
    let live = true;
    void (async () => {
      await w.setCharacter(char);
      if (!live) return;
      if (step === 2) await w.hideOutline({ duration: 0 }); else await w.showOutline({ duration: 200 });
      if (!live) return;
      if (step === 0) {
        const r = await w.animateCharacter();
        if (live && !r?.canceled) ev.current.watched();
        return;
      }
      await w.quiz({
        leniency: step === 1 ? 1.35 : 1.25, showHintAfterMisses: step === 1 ? 1 : 3, highlightOnComplete: true,
        onCorrectStroke: (s) => ev.current.stroke(s.strokeNum + 1),
        onMistake: () => ev.current.miss(),
        onComplete: (s) => { if (live) ev.current.written(s.totalMistakes); },
      });
    })();
    return () => { live = false; w.cancelQuiz(); };
  }, [char, step, run, size, theme]);
  return <div ref={box} className="hw-ink" data-no-ptr data-no-drag data-no-press lang={LANG} role="img" aria-label="Yozish maydoni" />;
}

export function Write() {
  const h = useWriteHost();
  const [gi, setGi] = useState(0);
  const group = h.groups[gi] ?? h.groups[0];
  const fresh = (items: Item[]) => (items.find((x) => h.level(x.id) < 2) ?? items[0]).id;
  const [id, setId] = useState(() => fresh(group.items));
  const item = group.items.find((x) => x.id === id) ?? group.items[0];
  const first = (x: Item): Step => (x.chars.length > 1 ? (h.level(x.id) ? 2 : 1) : 0);
  const [step, setStep] = useState<Step>(() => first(item));
  const [at, setAt] = useState(0);
  const [run, setRun] = useState(0);
  const [drawn, setDrawn] = useState(0);
  const [state, setState] = useState<'' | 'ok' | 'won' | 'again'>('');
  const misses = useRef(0);
  const timer = useRef(0);
  const card = useRef<HTMLElement>(null);
  const char = item.chars[at] ?? item.chars[0];
  const total = charData(char)?.strokes.length ?? 0;
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const begin = useCallback((s: Step, keep: '' | 'again' = '') => {
    window.clearTimeout(timer.current);
    misses.current = 0;
    setStep(s); setAt(0); setDrawn(0); setState(keep); setRun((n) => n + 1);
  }, []);
  /** Tugmalar pastki menyu ostida qolsa — karta tepaga suriladi (jadvaldan harf tanlanganda ham). */
  const reveal = () => {
    const el = card.current, r = el?.getBoundingClientRect();
    if (el && r && (r.top < 60 || r.bottom > window.innerHeight - 84)) el.scrollIntoView({ block: 'start', behavior: h.calm() ? 'auto' : 'smooth' });
  };
  const open = (x: Item) => { setId(x.id); begin(first(x)); h.say(x.say); reveal(); };
  const choose = (i: number) => { if (i === gi) return; setGi(i); const x = h.groups[i].items; const n = x.find((y) => y.id === fresh(x))!; setId(n.id); begin(first(n)); reveal(); };
  const next = () => {
    const list = group.items, i = list.indexOf(item), rest = [...list.slice(i + 1), ...list.slice(0, i)];
    open(rest.find((x) => h.level(x.id) < 2) ?? rest[0] ?? item);
  };

  const written = (wrong: number) => {
    misses.current += wrong;
    if (at < item.chars.length - 1) {
      setState('ok');
      timer.current = window.setTimeout(() => { setState(''); setDrawn(0); setAt(at + 1); }, NEXT_AFTER);
      return;
    }
    if (step === 1) {
      h.save(item.id, 1);
      setState('ok');
      timer.current = window.setTimeout(() => begin(2), NEXT_AFTER);
      return;
    }
    if (misses.current > MISS_LIMIT * item.chars.length) { h.miss(); timer.current = window.setTimeout(() => begin(2, 'again'), NEXT_AFTER); return; }
    h.save(item.id, 2);
    h.win();
    setState('won');
    h.say(item.say);
  };

  const line = state === 'won' ? "Zo'r! Yodda qoldi" : state === 'again' ? 'Deyarli! Yana bir marta yozing'
    : step === 0 ? 'Chiziqlar tartibini kuzating' : step === 1 ? 'Barmoq bilan ustidan yozing' : 'Endi konturisiz, xotiradan yozing';
  const learned = h.groups.slice(0, 2).flatMap((g) => g.items);
  const count = learned.filter((x) => h.level(x.id) === 2).length;
  return (
    <Page title="Qo'lda yozish">
      <Seg at={gi} className="hw-seg" role="tablist" aria-label="Qo'lda yozish">
        {h.groups.map((g, i) => <button key={g.id} type="button" role="tab" aria-selected={i === gi} className={i === gi ? 'on' : ''} onClick={() => choose(i)}>{g.label}</button>)}
      </Seg>

      <section ref={card} className={`hw-card ${state}`}>
        <header className="hw-top">
          <button type="button" className="hw-say" onClick={() => h.say(item.say)} aria-label="Tinglash"><Ic name="speaker" size={22} /></button>
          <span className="hw-name">
            <span className="hw-word" lang={LANG}>{item.chars.map((c, i) => <b key={i} className={i === at ? 'now' : i < at || state === 'won' ? 'done' : ''}>{c}</b>)}</span>
            <span className="hw-hint">{item.hint}</span>
          </span>
        </header>
        <div className="hw-pad">
          <Pad char={char} step={step} run={run} theme={h.theme} on={{
            watched: () => { timer.current = window.setTimeout(() => begin(1), 420); },
            stroke: (n) => { setDrawn(n); setState((s) => (s === 'again' ? '' : s)); h.tick(); },
            miss: h.miss,
            written,
          }} />
        </div>
        <p className="hw-line" aria-live="polite">{line}</p>
        <div className="hw-dots" aria-hidden="true">{Array.from({ length: total }, (_, i) => <i key={i} className={i < drawn || state === 'won' ? 'on' : ''} />)}</div>
        <div className="hw-acts">
          <button type="button" className="hw-ghostbtn" onClick={() => begin(0)}><Ic name="play" size={18} /><span>Ko'rsatish</span></button>
          <button type="button" className={`hw-next ${state === 'won' ? 'go' : ''}`} onClick={next}><span>Keyingisi</span></button>
        </div>
      </section>

      <p className="hw-count">{`${learned.length} ta harfdan ${count} tasi yodlandi`}</p>
      <div className={`hw-grid ${item.chars.length > 1 || group.items.some((x) => x.chars.length > 1) ? 'words' : ''}`}>
        {group.items.map((x) => (
          <button key={x.id} type="button" className={`${x.id === item.id ? 'on' : ''} l${h.level(x.id)}`} onClick={() => open(x)}>
            <b lang={LANG}>{x.id}</b>
            <small>{x.hint}</small>
            {h.level(x.id) === 2 && <Ic name="check" size={14} />}
          </button>
        ))}
      </div>
      {CREDIT && <p className="hw-credit">{CREDIT}</p>}
    </Page>
  );
}
