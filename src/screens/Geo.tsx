// Geo-sayohat: dunyo xaritasi o'yinlari. Pin qo'yib masofa bo'yicha ochko, kunlik sayohat,
// davlat/bayroq/poytaxt seriyalari va jonli geo-duel. Davlat nomlari koreyscha ham ko'rsatiladi.
import { useMemo, useState } from 'react';
import { playSfx, vibrate } from '../engine/audio';
import { applyGameXp, GAME_XP_MULT, gameXpFor } from '../engine/minigames';
import { useStore } from '../state/store';
import { Confetti } from '../components/Confetti';
import { WorldMap, type LatLon } from '../components/WorldMap';
import { Duel } from './Duel';
import COUNTRIES from '../shared/geo-countries.json';
import { askable, flagOf, geoQuestion, geoSet, km, pinPoints, seeded, shuffle, type Country, type GeoKind, type GeoQ, type Rng } from '../shared/geo';

const ALL = COUNTRIES as Country[];
const PIN_ROUNDS = 5;
const MAX = 1000;
const rnd: Rng = (n) => Math.floor(Math.random() * n);
const today = () => new Date().toISOString().slice(0, 10);
const byUz = new Map(ALL.map((c) => [c[2], c]));

type ModeId = 'daily' | 'world' | 'country' | 'flag' | 'capital' | 'duel';
const MODES: { id: ModeId; name: string; sub: string; icon: string; c: string; c2: string; big?: boolean }[] = [
  { id: 'daily', name: 'Kunlik sayohat', sub: "Bugungi 5 ta poytaxt — hamma uchun bir xil. Xaritaga pin qo'ying!", icon: '📅', c: '#F59E0B', c2: '#EF4444', big: true },
  { id: 'world', name: "Dunyo bo'ylab", sub: '5 raund: poytaxtni xaritadan toping, yaqinroq — ko\'proq ochko', icon: '🗺️', c: '#0EA5A4', c2: '#3B82F6', big: true },
  { id: 'duel', name: 'Jonli geo-duel', sub: "1v1: bayroq, xarita, poytaxt va pin — kim kuchliroq geograf?", icon: '⚔️', c: '#7B5CF0', c2: '#E0479E', big: true },
  { id: 'country', name: 'Davlat rejimi', sub: "Xaritada yonib turgan davlatni toping. Xato qilguncha seriya!", icon: '📍', c: '#22C55E', c2: '#0EA5A4' },
  { id: 'flag', name: 'Bayroqlar', sub: "Bayroqqa qarab davlatni toping — seriya rekordi", icon: '🏳️', c: '#EC4899', c2: '#F97316' },
  { id: 'capital', name: 'Poytaxtlar', sub: "Davlatning poytaxtini toping — seriya rekordi", icon: '🏛️', c: '#6366F1', c2: '#06B6D4' },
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

  if (mode === 'duel') return <Duel mode="geo" onExit={() => setMode(null)} />;
  if (mode === 'daily' || mode === 'world') return <PinGame key={mode} daily={mode === 'daily'} onExit={() => setMode(null)} />;
  if (mode) return <Streak key={mode} kind={mode} onExit={() => setMode(null)} />;

  return (
    <div className="gm gm-play geo" style={{ ['--c' as string]: '#0EA5A4', ['--c2' as string]: '#3B82F6' }}>
      <div className="gm-top">
        <button type="button" className="gm-x" onClick={onExit} aria-label="Orqaga">✕</button>
        <b>🌍 Geo-sayohat</b>
        <span className="gm-prog">{ALL.length} davlat</span>
      </div>
      <div className="geo-hero" aria-hidden="true"><WorldMap /></div>
      <div className="geo-modes">
        {MODES.map((m) => {
          const best = m.id === 'daily' ? doneToday : m.id === 'world' || m.id === 'duel' ? null : (store.get(`best.${m.id}`) as number | null);
          return (
            <button key={m.id} type="button" className={`geo-mode ${m.big ? 'big' : ''}`} style={{ ['--c' as string]: m.c, ['--c2' as string]: m.c2 }}
              onClick={() => { playSfx('tap', state.settings.sound); setMode(m.id); }}>
              <span className="geo-mode-ico" aria-hidden="true">{m.icon}</span>
              <b>{m.name}{m.id === 'duel' && <em className="duel-live">JONLI</em>}</b>
              <small>{m.sub}</small>
              {best !== null && best !== undefined && <span className="geo-best">{m.id === 'daily' ? `Bugun: ${best}` : `Rekord: ${best}`}</span>}
            </button>
          );
        })}
      </div>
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

// ---------- Seriya rejimlari: davlat (xarita), bayroq, poytaxt ----------
function Streak({ kind, onExit }: { kind: 'country' | 'flag' | 'capital'; onExit: () => void }) {
  const { state, update } = useStore();
  const sound = state.settings.sound;
  const meta = MODES.find((m) => m.id === kind)!;
  const order = useMemo(() => shuffle(ALL.filter((c) => askable(kind, c)), rnd), [kind]);
  const [n, setN] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [over, setOver] = useState<{ xp: number; best: boolean } | null>(null);
  const c = order[n % order.length];
  const q = useMemo(() => geoQuestion(kind, c, ALL, rnd) as Extract<GeoQ, { type: 'mc' }>, [c, kind]);
  const prevBest = (store.get(`best.${kind}`) as number | null) ?? 0;

  const pick = (k: number) => {
    if (picked !== null) return;
    setPicked(k);
    const ok = k === q.answer;
    playSfx(ok ? 'correct' : 'wrong', sound);
    if (!ok) vibrate(60);
  };
  const next = () => {
    if (picked === q.answer) { setN(n + 1); setPicked(null); return; }
    const want = gameXpFor(Math.min(8, n));
    const got = applyGameXp(state, want).xp;
    update((s) => applyGameXp(s, want).state);
    if (n > prevBest) store.set(`best.${kind}`, n);
    setOver({ xp: got, best: n > prevBest });
  };

  if (over) {
    return (
      <div className="gm gm-play geo" style={{ ['--c' as string]: meta.c, ['--c2' as string]: meta.c2 }}>
        {over.best && n > 0 && <Confetti count={50} />}
        <div className="gm-end">
          <span className="gm-end-ico">{over.best && n > 0 ? '🏆' : meta.icon}</span>
          <h2>{over.best && n > 0 ? 'Yangi rekord!' : `Seriya: ${n}`}</h2>
          <p className="gm-end-score">⚡ {n}</p>
          <p className="gm-end-xp">Rekord: {Math.max(n, prevBest)}</p>
          <p className="gm-end-xp">{over.xp ? `+${over.xp} XP (${GAME_XP_MULT}x)` : n === 0 ? 'Keyingi safar albatta!' : "Bugungi o'yin XP chegarasi to'ldi — ertaga yana!"}</p>
          <div className="gm-end-btns">
            <button type="button" className="gm-btn" onClick={() => { setN(0); setPicked(null); setOver(null); }}>Yana o'ynash</button>
            <button type="button" className="gm-btn ghost" onClick={onExit}>Geo-sayohat</button>
          </div>
        </div>
      </div>
    );
  }

  const right = order[n % order.length];
  return (
    <div className="gm gm-play geo" style={{ ['--c' as string]: meta.c, ['--c2' as string]: meta.c2 }}>
      <div className="gm-top">
        <button type="button" className="gm-x" onClick={onExit} aria-label="Chiqish">✕</button>
        <b>{meta.icon} {meta.name}</b>
        <span className="gm-prog">⚡ {n} · 🏆 {prevBest}</span>
      </div>
      <GeoPrompt q={q} />
      <div className="gm-opts">
        {q.options.map((o, k) => {
          const cls = picked === null ? '' : k === q.answer ? 'good' : picked === k ? 'bad' : '';
          return <button key={k} type="button" className={`gm-opt ${cls}`} disabled={picked !== null} onClick={() => pick(k)}>{o}</button>;
        })}
      </div>
      {picked !== null && (
        <div className={`gm-reveal ${picked === q.answer ? 'ok' : 'no'}`}>
          <b>{picked === q.answer ? '🎉 To\'g\'ri!' : '😅 Seriya tugadi'}</b>
          <span>{flagOf(right[0])} {right[2]} · <span lang="ko">{right[3]}</span> — poytaxti {right[4]}</span>
          <button type="button" className="gm-btn" onClick={next}>{picked === q.answer ? 'Davom etish' : 'Natija'}</button>
        </div>
      )}
    </div>
  );
}

/** Savol ko'rinishi (seriya rejimlari va geo-duel uchun umumiy). */
export function GeoPrompt({ q }: { q: { kind: string; prompt: string; sub?: string; country?: string } }) {
  if (q.kind === 'country') return <><WorldMap highlight={q.country} className="geo-mid" /><p className="gm-q">Yonib turgan davlat qaysi?</p></>;
  if (q.kind === 'flag') return <><span className="geo-flag" role="img" aria-label="Bayroq">{q.prompt}</span><p className="gm-q">Bu qaysi davlat bayrog'i?</p></>;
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
