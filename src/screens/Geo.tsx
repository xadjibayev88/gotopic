// Geo-sayohat: dunyo xaritasi o'yinlari. Xarita va bayroq o'yinlari (jonlar, taymer, kombo), kunlik sayohat,
// pin qo'yib masofa bo'yicha ochko va jonli geo-duel. Davlat nomlari koreyscha ham ko'rsatiladi.
import { mascot } from '../mascot/controller';
import { GotopicMascot } from '../mascot/GotopicMascot';
import { useEffect, useMemo, useRef, useState } from 'react';
import { playSfx, vibrate } from '../engine/audio';
import { applyGameXp, GAME_XP_MULT, gameXpFor } from '../engine/minigames';
import { useStore } from '../state/store';
import { Confetti } from '../components/Confetti';
import { CountryShape, WorldMap, type LatLon } from '../components/WorldMap';
import { Duel } from './Duel';
import COUNTRIES from '../shared/geo-countries.json';
import { askable, flagOf, geoQuestion, geoSet, km, pinPoints, seeded, shuffle, type Country, type GeoKind, type GeoQ, type Rng } from '../shared/geo';

const ALL = COUNTRIES as Country[];
const PIN_ROUNDS = 5;
const MAX = 1000;
const rnd: Rng = (n) => Math.floor(Math.random() * n);
const today = () => new Date().toISOString().slice(0, 10);
const byUz = new Map(ALL.map((c) => [c[2], c]));
const byNum = new Map(ALL.map((c) => [c[1], c]));

type QuizId = 'findmap' | 'flagmap' | 'country' | 'shape' | 'flag' | 'flagpick' | 'capital' | 'sprint';
type ModeId = 'daily' | 'world' | 'duel' | QuizId;
type Mode = { id: ModeId; name: string; sub: string; icon: string; c: string; c2: string; big?: boolean; tag?: string };
const SECTIONS: { title: string; modes: Mode[] }[] = [
  {
    title: '🗺️ Xarita o\'yinlari',
    modes: [
      { id: 'findmap', name: 'Xaritadan top', sub: 'Davlat nomi beriladi — uni xaritadan bosib toping. 3 jon, taymer!', icon: '🎯', c: '#4B36B0', c2: '#7B5CF0', big: true, tag: 'QIYIN' },
      { id: 'daily', name: 'Kunlik sayohat', sub: "Bugungi 5 poytaxt, hamma uchun bir xil — pin qo'ying", icon: '📅', c: '#B23A8E', c2: '#E0479E' },
      { id: 'world', name: "Dunyo bo'ylab", sub: 'Poytaxtga pin: yaqinroq — ko\'proq ochko', icon: '📌', c: '#7B5CF0', c2: '#E0479E' },
      { id: 'country', name: 'Bu qaysi davlat?', sub: 'Xaritada yonib turgan davlatni toping', icon: '📍', c: '#7B5CF0', c2: '#4B36B0' },
      { id: 'shape', name: 'Kontur', sub: 'Faqat chegarasi — davlatni shaklidan taniy olasizmi?', icon: '✂️', c: '#4B36B0', c2: '#7B5CF0' },
    ],
  },
  {
    title: '🏳️ Bayroq o\'yinlari',
    modes: [
      { id: 'flagmap', name: 'Bayroqni xaritadan top', sub: 'Bayroq ko\'rsatiladi — shu davlatni xaritadan bosing', icon: '🧭', c: '#B23A8E', c2: '#E0479E', big: true, tag: 'QIYIN' },
      { id: 'sprint', name: 'Bayroq sprinti', sub: '60 soniya: iloji boricha ko\'p bayroq. Xato — −3 soniya', icon: '⏱️', c: '#7B5CF0', c2: '#E0479E' },
      { id: 'flagpick', name: 'Qaysi bayroq?', sub: 'Davlat nomi — 4 ta o\'xshash bayroqdan to\'g\'risini tanlang', icon: '🎌', c: '#7B5CF0', c2: '#4B36B0' },
      { id: 'flag', name: 'Bayroq → davlat', sub: 'Bayroqqa qarab davlatni toping', icon: '🏳️', c: '#4B36B0', c2: '#7B5CF0' },
      { id: 'capital', name: 'Poytaxtlar', sub: 'Davlatning poytaxti qaysi?', icon: '🏛️', c: '#B23A8E', c2: '#E0479E' },
    ],
  },
];
const MODES: Mode[] = [
  ...SECTIONS.flatMap((s) => s.modes),
  { id: 'duel', name: 'Jonli geo-duel', sub: '1v1: bayroq, kontur, xarita va pin — kim kuchliroq geograf?', icon: '⚔️', c: '#7B5CF0', c2: '#E0479E', big: true },
];

const store = {
  get: (k: string) => { try { return JSON.parse(localStorage.getItem(`gt.geo.${k}`) ?? 'null'); } catch { return null; } },
  set: (k: string, v: unknown) => { try { localStorage.setItem(`gt.geo.${k}`, JSON.stringify(v)); } catch { /* yo'q */ } },
};
const fmtKm = (d: number) => (d < 10 ? `${d.toFixed(1)} km` : `${Math.round(d).toLocaleString('ru-RU')} km`);

export function Geo({ onExit }: { onExit: () => void }) {
  const { state } = useStore();
  const [mode, setMode] = useState<ModeId | null>(null);
  const daily = store.get('daily') as { day: string; score: number } | null;
  const doneToday = daily?.day === today() ? daily.score : null;
  const back = () => setMode(null);

  if (mode === 'duel') return <Duel mode="geo" onExit={back} />;
  if (mode === 'daily' || mode === 'world') return <PinGame key={mode} daily={mode === 'daily'} onExit={back} />;
  if (mode) return <Quiz key={mode} kind={mode} onExit={back} />;

  const card = (m: Mode) => {
    const best = m.id === 'daily' ? doneToday : m.id === 'world' || m.id === 'duel' ? null : (store.get(`best2.${m.id}`) as number | null);
    return (
      <button key={m.id} type="button" className={`geo-mode ${m.big ? 'big' : ''}`} style={{ ['--c' as string]: m.c, ['--c2' as string]: m.c2 }}
        onClick={() => { playSfx('tap', state.settings.sound); setMode(m.id); }}>
        <span className="geo-mode-ico" aria-hidden="true">{m.icon}</span>
        <b>{m.name}{m.id === 'duel' && <em className="duel-live">JONLI</em>}{m.tag && <em className="geo-tag">{m.tag}</em>}</b>
        <small>{m.sub}</small>
        {best !== null && best !== undefined && <span className="geo-best">{m.id === 'daily' ? `Bugun: ${best}` : `🏆 ${best}`}</span>}
      </button>
    );
  };
  return (
    <div className="gm gm-play geo" style={{ ['--c' as string]: '#7B5CF0', ['--c2' as string]: '#E0479E' }}>
      <div className="gm-top">
        <button type="button" className="gm-x" onClick={onExit} aria-label="Orqaga">✕</button>
        <b>🌍 Geo-sayohat</b>
        <span className="gm-prog">{ALL.length} davlat</span>
      </div>
      <div className="geo-hero" aria-hidden="true"><WorldMap /></div>
      <div className="geo-modes">{card(MODES[MODES.length - 1])}</div>
      {SECTIONS.map((s) => (
        <section key={s.title} className="geo-sec">
          <h3>{s.title}</h3>
          <div className="geo-modes">{s.modes.map(card)}</div>
        </section>
      ))}
      <small className="duel-note">Har o'yin {GAME_XP_MULT}x XP beradi. Davlat nomlari koreyscha ham yozilgan — o'rganib boring!</small>
    </div>
  );
}

// ---------- Pin o'yini: Kunlik sayohat va Dunyo bo'ylab ----------
function PinGame({ daily, onExit }: { daily: boolean; onExit: () => void }) {
  const { state, update } = useStore();
  const sound = state.settings.sound;
  const qs = useMemo(() => geoSet(ALL, Array(PIN_ROUNDS).fill('pin') as GeoKind[], daily ? seeded(`geo-${today()}`) : rnd) as Extract<GeoQ, { type: 'pin' }>[], [daily]);
  const [i, setI] = useState(0);
  const [guess, setGuess] = useState<LatLon | null>(null);
  const [res, setRes] = useState<{ d: number; pts: number }[]>([]);
  const [xp, setXp] = useState<number | null>(null);
  const q = qs[i];
  const shown = res.length > i;
  const total = res.reduce((a, r) => a + r.pts, 0);
  const meta = daily ? MODES[0] : MODES[1];

  const confirm = () => {
    if (!guess) return;
    const d = km(guess, q);
    const pts = pinPoints(d, MAX);
    setRes([...res, { d, pts }]);
    playSfx(pts >= 600 ? 'correct' : 'wrong', sound);
    mascot.emit(pts >= 600 ? 'correct' : 'wrong', { quiet: true });
    if (pts < 300) vibrate(40);
  };
  const next = () => {
    if (i + 1 < PIN_ROUNDS) { setI(i + 1); setGuess(null); return; }
    const want = gameXpFor(Math.round(total / MAX));
    setXp(applyGameXp(state, want).xp);
    update((s) => applyGameXp(s, want).state);
    if (daily) { const prev = store.get('daily'); if (prev?.day !== today() || prev.score < total) store.set('daily', { day: today(), score: total }); }
    playSfx('complete', sound);
  };

  if (xp !== null) {
    const great = total >= PIN_ROUNDS * MAX * 0.7;
    return (
      <div className="gm gm-play geo" style={{ ['--c' as string]: meta.c, ['--c2' as string]: meta.c2 }}>
        {great && <Confetti count={60} />}
        <div className="gm-end">
          <span className="gm-end-ico">{great ? '🏆' : '🧭'}</span>
          <h2>{great ? 'Haqiqiy geograf!' : total >= PIN_ROUNDS * MAX * 0.4 ? "Yaxshi sayohat!" : "Xaritani yana o'rganamiz"}</h2>
          <p className="gm-end-score">{total.toLocaleString('ru-RU')} / {(PIN_ROUNDS * MAX).toLocaleString('ru-RU')}</p>
          <ol className="geo-sum">
            {qs.map((x, k) => <li key={k}><span>{x.prompt}</span><span>{fmtKm(res[k].d)}</span><b>{res[k].pts}</b></li>)}
          </ol>
          <p className="gm-end-xp">{xp ? `+${xp} XP (${GAME_XP_MULT}x)` : "Bugungi o'yin XP chegarasi to'ldi — ertaga yana!"}</p>
          {daily && <small className="duel-note">Ertaga yangi 5 ta poytaxt!</small>}
          <div className="gm-end-btns">
            {!daily && <button type="button" className="gm-btn" onClick={() => { setI(0); setRes([]); setGuess(null); setXp(null); }}>Yana o'ynash</button>}
            <button type="button" className={`gm-btn ${daily ? '' : 'ghost'}`} onClick={onExit}>Geo-sayohat</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="gm gm-play geo" style={{ ['--c' as string]: meta.c, ['--c2' as string]: meta.c2 }}>
      <div className="gm-top">
        <button type="button" className="gm-x" onClick={onExit} aria-label="Chiqish">✕</button>
        <b>{meta.icon} {meta.name}</b>
        <span className="gm-prog">{i + 1}/{PIN_ROUNDS} · {total}</span>
      </div>
      <div className="gm-bar"><i style={{ width: `${(i / PIN_ROUNDS) * 100}%` }} /></div>
      <div className="geo-ask">
        <small>Xaritada toping:</small>
        <b>{q.prompt}</b>
        <span>{q.sub}</span>
      </div>
      <WorldMap
        className="geo-big"
        onPick={shown ? undefined : setGuess}
        pins={[...(guess ? [{ ...guess, kind: 'me' as const, label: '📍' }] : []), ...(shown ? [{ lat: q.lat, lon: q.lon, kind: 'target' as const }] : [])]}
        lines={shown && guess ? [[guess, q]] : []}
        fitPins={shown}
      />
      {shown ? (
        <div className="geo-res">
          <span>{fmtKm(res[i].d)} uzoqlikda</span>
          <b>+{res[i].pts}</b>
          <div className="geo-meter"><i style={{ width: `${(res[i].pts / MAX) * 100}%` }} /></div>
          <button type="button" className="gm-btn" onClick={next}>{i + 1 < PIN_ROUNDS ? 'Keyingi' : 'Natija'}</button>
        </div>
      ) : (
        <button type="button" className="gm-btn geo-go" disabled={!guess} onClick={confirm}>{guess ? 'Tasdiqlash' : "Xaritaga bosib pin qo'ying"}</button>
      )}
    </div>
  );
}

// ---------- Viktorina rejimlari: 3 jon, har savolga taymer, kombo; sprintda 60 soniya ----------
const LIVES = 3;
const SPRINT_MS = 60_000;
const MAP_KINDS = new Set<QuizId>(['findmap', 'flagmap']);
type MapQ = { type: 'map'; kind: 'findmap' | 'flagmap'; c: Country };
type QuizQ = Extract<GeoQ, { type: 'mc' }> | MapQ;

function makeQ(kind: QuizId, c: Country): QuizQ {
  if (kind === 'findmap' || kind === 'flagmap') return { type: 'map', kind, c };
  return geoQuestion(kind === 'sprint' ? 'flag' : kind, c, ALL, rnd) as Extract<GeoQ, { type: 'mc' }>;
}
const qLimit = (kind: QuizId) => (MAP_KINDS.has(kind) ? 15_000 : kind === 'shape' ? 12_000 : 9_000);

function Quiz({ kind, onExit }: { kind: QuizId; onExit: () => void }) {
  const { state, update } = useStore();
  const sound = state.settings.sound;
  const meta = MODES.find((m) => m.id === kind)!;
  const sprint = kind === 'sprint';
  const order = useMemo(() => shuffle(ALL.filter((c) => askable(MAP_KINDS.has(kind) ? 'country' : kind === 'sprint' ? 'flag' : (kind as GeoKind), c)), rnd), [kind]);
  const [n, setN] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [score, setScore] = useState(0);
  const [right, setRight] = useState(0);
  const [combo, setCombo] = useState(0);
  const [ans, setAns] = useState<{ ok: boolean; pick: number | string | null; pts: number } | null>(null);
  const [deadline, setDeadline] = useState(() => Date.now() + (sprint ? SPRINT_MS : qLimit(kind)));
  const [now, setNow] = useState(Date.now());
  const [over, setOver] = useState<{ xp: number; best: boolean; prev: number } | null>(null);
  const c = order[n % order.length];
  const q = useMemo(() => makeQ(kind, c), [c, kind]);
  const auto = useRef<ReturnType<typeof setTimeout>>();
  const limit = sprint ? SPRINT_MS : qLimit(kind);
  const left = Math.max(0, deadline - now);

  useEffect(() => {
    if (over) return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [over]);
  useEffect(() => () => clearTimeout(auto.current), []);

  const finish = (finalScore: number, finalRight: number) => {
    const prev = (store.get(`best2.${kind}`) as number | null) ?? 0;
    const want = gameXpFor(Math.min(8, Math.ceil(finalRight / 2)));
    const got = applyGameXp(state, want).xp;
    update((s) => applyGameXp(s, want).state);
    if (finalScore > prev) store.set(`best2.${kind}`, finalScore);
    playSfx(finalScore > prev && finalScore > 0 ? 'complete' : 'wrong', sound);
    setOver({ xp: got, best: finalScore > prev && finalScore > 0, prev });
  };
  const next = (livesLeft: number, s: number, r: number) => {
    clearTimeout(auto.current);
    if (!sprint && livesLeft <= 0) return finish(s, r);
    setN((x) => x + 1);
    setAns(null);
    if (!sprint) setDeadline(Date.now() + limit);
  };
  const answer = (ok: boolean, pick: number | string | null) => {
    if (ans) return;
    const pts = ok ? 100 + Math.round((50 * left) / limit) * (sprint ? 0 : 1) + Math.min(100, combo * 10) : 0;
    const s = score + pts, r = right + (ok ? 1 : 0), l = ok || sprint ? lives : lives - 1;
    setAns({ ok, pick, pts });
    setScore(s); setRight(r); setLives(l); setCombo(ok ? combo + 1 : 0);
    if (sprint && !ok) setDeadline((d) => d - 3000);
    playSfx(ok ? 'correct' : 'wrong', sound);
    mascot.emit(ok ? 'correct' : 'wrong', { quiet: true });
    if (!ok) vibrate(60);
    if (ok || sprint) auto.current = setTimeout(() => next(l, s, r), sprint ? 450 : 900);
  };

  // Vaqt tugadi
  useEffect(() => {
    if (over || left > 0) return;
    if (sprint) { clearTimeout(auto.current); finish(score, right); return; }
    if (!ans) answer(false, null);
  }, [left]); // eslint-disable-line react-hooks/exhaustive-deps

  if (over) {
    return (
      <div className="gm gm-play geo" style={{ ['--c' as string]: meta.c, ['--c2' as string]: meta.c2 }}>
        {over.best && <Confetti count={60} />}
        <div className="gm-end">
          <GotopicMascot className="gt-end-hori" size={168} emotion={over.best ? 'victory' : right >= 10 ? 'happy' : 'motivation'} />
          <h2>{over.best ? 'Yangi rekord!' : right >= 10 ? "Zo'r natija!" : 'Yana urinib ko\'ring'}</h2>
          <p className="gm-end-score">{score.toLocaleString('ru-RU')}</p>
          <p className="gm-end-xp">✅ {right} ta to'g'ri · 🏆 rekord {Math.max(score, over.prev).toLocaleString('ru-RU')}</p>
          <p className="gm-end-xp">{over.xp ? `+${over.xp} XP (${GAME_XP_MULT}x)` : right === 0 ? 'Keyingi safar albatta!' : "Bugungi o'yin XP chegarasi to'ldi — ertaga yana!"}</p>
          <div className="gm-end-btns">
            <button type="button" className="gm-btn" onClick={() => { setN((x) => x + 1); setLives(LIVES); setScore(0); setRight(0); setCombo(0); setAns(null); setOver(null); setDeadline(Date.now() + limit); }}>Yana o'ynash</button>
            <button type="button" className="gm-btn ghost" onClick={onExit}>Geo-sayohat</button>
          </div>
        </div>
      </div>
    );
  }

  const info = (
    <span>{flagOf(c[0])} <b>{c[2]}</b> · <span lang="ko">{c[3]}</span> · poytaxti {c[4]}</span>
  );
  return (
    <div className="gm gm-play geo" style={{ ['--c' as string]: meta.c, ['--c2' as string]: meta.c2 }}>
      <div className="gm-top">
        <button type="button" className="gm-x" onClick={onExit} aria-label="Chiqish">✕</button>
        <b>{meta.icon} {meta.name}</b>
        <span className="gm-prog">{sprint ? `⏱ ${Math.ceil(left / 1000)}` : '❤️'.repeat(lives) + '🖤'.repeat(LIVES - lives)}</span>
      </div>
      <div className="geo-hud">
        <span>⭐ {score.toLocaleString('ru-RU')}</span>
        {combo >= 2 && <span className="geo-combo" key={combo}>🔥 x{combo}</span>}
        <span>✅ {right}</span>
      </div>
      <div className={`duel-timer ${left < limit * 0.3 ? 'low' : ''}`}><i style={{ width: `${(left / limit) * 100}%` }} /></div>
      {q.type === 'map' ? (
        <>
          {q.kind === 'flagmap' ? (
            <div className="geo-ask"><span className="geo-flag sm" role="img" aria-label="Bayroq">{flagOf(q.c[0])}</span><small>Shu davlatni xaritadan bosing</small></div>
          ) : (
            <div className="geo-ask"><small>Xaritadan bosib toping:</small><b>{q.c[2]}</b><span lang="ko">{q.c[3]}</span></div>
          )}
          <WorldMap
            key={n}
            className="geo-big"
            onCountry={ans ? undefined : (id) => answer(id === q.c[1], id)}
            highlight={ans && !ans.ok ? q.c[1] : undefined}
            marks={ans ? { [String(ans.pick)]: ans.ok ? 'good' : 'bad' } : undefined}
          />
          {!ans && <small className="duel-note">Kattalashtirish uchun ikki barmoq yoki ＋ tugmasi</small>}
        </>
      ) : (
        <>
          <GeoPrompt q={q} />
          <div className={`gm-opts ${q.kind === 'flagpick' ? 'flag-opts' : ''}`}>
            {q.options.map((o, k) => {
              const cls = !ans ? '' : k === q.answer ? 'good' : ans.pick === k ? 'bad' : '';
              return <button key={k} type="button" className={`gm-opt ${cls}`} disabled={!!ans} onClick={() => answer(k === q.answer, k)}>{o}</button>;
            })}
          </div>
        </>
      )}
      {ans && (
        <div className={`gm-reveal ${ans.ok ? 'ok' : 'no'}`}>
          <b>{ans.ok ? `🎉 +${ans.pts}` : ans.pick === null ? '⏰ Vaqt tugadi' : typeof ans.pick === 'string' && byNum.get(ans.pick) ? `😅 Bu ${byNum.get(ans.pick)![2]}` : '😅 Noto\'g\'ri'}</b>
          {info}
          {!ans.ok && !sprint && <button type="button" className="gm-btn" onClick={() => next(lives, score, right)}>{lives > 0 ? 'Davom etish' : 'Natija'}</button>}
        </div>
      )}
    </div>
  );
}

/** Savol ko'rinishi (viktorina rejimlari va geo-duel uchun umumiy). */
export function GeoPrompt({ q }: { q: { kind: string; prompt: string; sub?: string; country?: string } }) {
  if (q.kind === 'country') return <><WorldMap highlight={q.country} className="geo-mid" /><p className="gm-q">Yonib turgan davlat qaysi?</p></>;
  if (q.kind === 'shape') return <><CountryShape id={q.country!} /><p className="gm-q">Bu kontur qaysi davlat?</p></>;
  if (q.kind === 'flag') return <><span className="geo-flag" role="img" aria-label="Bayroq">{q.prompt}</span><p className="gm-q">Bu qaysi davlat bayrog'i?</p></>;
  if (q.kind === 'flagpick') return <div className="geo-ask"><small>Qaysi bayroq?</small><b>{q.prompt}</b>{q.sub && <span lang="ko">{q.sub}</span>}</div>;
  if (q.kind === 'capital') {
    const c = byUz.get(q.prompt);
    return (
      <div className="geo-ask">
        <small>Poytaxti qaysi?</small>
        <b>{c ? `${flagOf(c[0])} ` : ''}{q.prompt}</b>
        {q.sub && <span lang="ko">{q.sub}</span>}
      </div>
    );
  }
  return null;
}
