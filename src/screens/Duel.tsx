// Tezkor duel 1v1 — jonli raqib (yoki ochiq «bot» belgisi bilan Hori bot) bilan 10 ta so'z poygasi.
// Server: server/duel.ts (POST /api/duel/join → GET /api/duel/events [SSE] → POST /api/duel/answer).
import { mascot } from '../mascot/controller';
import { GotopicMascot } from '../mascot/GotopicMascot';
import { useEffect, useRef, useState } from 'react';
import { playSfx, speak, vibrate } from '../engine/audio';
import { applyGameXp, GAME_XP_MULT } from '../engine/minigames';
import { useStore } from '../state/store';
import { Confetti } from '../components/Confetti';
import { WorldMap, type LatLon, type Pin } from '../components/WorldMap';
import { GeoPrompt } from './Geo';
import { km } from '../shared/geo';

interface Side { name: string; av: string; bot: boolean; score: number; answered: boolean; choice: number | null; guess: LatLon | null }
interface PubQ { type: 'mc' | 'pin'; kind: 'word' | 'flag' | 'capital' | 'country' | 'pin' | 'flagpick' | 'shape'; prompt: string; sub?: string; country?: string; options?: string[] }
interface Snap {
  phase: 'waiting' | 'countdown' | 'question' | 'reveal' | 'done';
  q: number; total: number; code: string | null; now: number; endsAt: number;
  question: PubQ | null;
  answer: number | null;
  target: LatLon | null;
  me: Side; opp: Side | null;
  result: { outcome: 'win' | 'loss' | 'draw'; forfeit: boolean } | null;
}
type Session = { pid: string; token: string; code: string | null };
const AVATARS = ['🐯', '🦊', '🐰', '🐻', '🐼', '🐨', '🐸', '🐧'];
/** G'alaba / durang / mag'lubiyat XP (2x aksiyaga qo'shiladi, kunlik o'yin chegarasi amal qiladi). */
export const DUEL_XP = { win: 10, draw: 6, loss: 3 } as const;

const post = (path: string, body: unknown) =>
  fetch(path, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

const META = {
  words: { title: '⚔️ Tezkor duel', intro: "10 ta so'z. Kim tez va to'g'ri topsa — ko'proq ochko!", c: '#7B5CF0', c2: '#E0479E' },
  geo: { title: '🌍 Geo-duel', intro: "10 savol: bayroq, xaritadagi davlat, poytaxt va xaritaga pin. Yaqinroq va tezroq — ko'proq ochko!", c: '#0EA5A4', c2: '#7B5CF0' },
} as const;

export function Duel({ onExit, mode: kind = 'words' }: { onExit: () => void; mode?: 'words' | 'geo' }) {
  const meta = META[kind];
  const theme = { ['--c' as string]: meta.c, ['--c2' as string]: meta.c2 };
  const [guess, setGuess] = useState<LatLon | null>(null);
  const { state, update } = useStore();
  const sound = state.settings.sound;
  const [av, setAv] = useState(() => AVATARS[Math.floor(Math.random() * AVATARS.length)]);
  const [mode, setMode] = useState<'menu' | 'code'>('menu');
  const [codeIn, setCodeIn] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [sess, setSess] = useState<Session | null>(null);
  const [snap, setSnap] = useState<Snap | null>(null);
  const [now, setNow] = useState(Date.now());
  const [xp, setXp] = useState<number | null>(null);
  const offset = useRef(0);
  const es = useRef<EventSource | null>(null);
  const prev = useRef<Snap | null>(null);

  // Jonli oqim
  useEffect(() => {
    if (!sess) return;
    const src = new EventSource(`./api/duel/events?pid=${encodeURIComponent(sess.pid)}&token=${encodeURIComponent(sess.token)}`);
    es.current = src;
    src.onmessage = (e) => {
      const s = JSON.parse(e.data) as Snap;
      offset.current = s.now - Date.now();
      setSnap(s);
    };
    return () => src.close();
  }, [sess]);

  // Taymer
  useEffect(() => {
    if (!snap || snap.phase === 'done' || snap.phase === 'waiting') return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [snap]);

  // Ovozlar va XP
  useEffect(() => {
    const p = prev.current;
    prev.current = snap;
    if (!snap) return;
    if (snap.phase === 'question' && (p?.phase !== 'question' || p.q !== snap.q)) {
      playSfx('tap', sound);
      if (snap.question?.kind === 'word') speak(snap.question.prompt, state.settings.ttsRate);
      setGuess(null);
    }
    if (snap.phase === 'countdown' && p?.phase === 'waiting') { playSfx('tap', sound); vibrate(40); }
    if (snap.phase === 'reveal' && p?.phase === 'question' && (snap.me.choice !== null || snap.me.guess)) {
      const ok = snap.target && snap.me.guess ? km(snap.me.guess, snap.target) < 1000 : snap.me.choice === snap.answer;
      playSfx(ok ? 'correct' : 'wrong', sound);
      mascot.emit(ok ? 'correct' : 'wrong', { quiet: true });
      if (!ok) vibrate(60);
    }
    if (snap.phase === 'done' && snap.result && xp === null) {
      es.current?.close();
      const want = DUEL_XP[snap.result.outcome] * GAME_XP_MULT;
      setXp(applyGameXp(state, want).xp);
      update((s) => applyGameXp(s, want).state);
      playSfx(snap.result.outcome === 'win' ? 'complete' : 'wrong', sound);
    }
  }, [snap]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async (code?: string) => {
    setErr(null);
    try {
      const r = await post('./api/duel/join', { name: state.name ?? '', av, code, mode: kind });
      const d = await r.json();
      if (!r.ok) return setErr(d.message || "Ulanib bo'lmadi");
      setXp(null);
      setSnap(null);
      setSess(d);
    } catch {
      setErr("Internet yo'q — qayta urinib ko'ring");
    }
  };
  const quit = () => {
    if (sess && snap?.phase !== 'done') void post('./api/duel/leave', sess).catch(() => undefined);
    es.current?.close();
    onExit();
  };
  const pick = (i: number) => {
    if (!sess || !snap || snap.phase !== 'question' || snap.me.choice !== null) return;
    setSnap({ ...snap, me: { ...snap.me, choice: i, answered: true } });
    void post('./api/duel/answer', { pid: sess.pid, token: sess.token, q: snap.q, choice: i }).catch(() => undefined);
  };
  const sendPin = () => {
    if (!sess || !snap || snap.phase !== 'question' || !guess || snap.me.guess) return;
    setSnap({ ...snap, me: { ...snap.me, guess, answered: true } });
    void post('./api/duel/answer', { pid: sess.pid, token: sess.token, q: snap.q, guess }).catch(() => undefined);
  };

  const left = snap ? Math.max(0, snap.endsAt - (now + offset.current)) : 0;

  // ---------- menyu ----------
  if (!sess) {
    return (
      <div className="gm gm-play duel" style={theme}>
        <div className="gm-top">
          <button type="button" className="gm-x" onClick={onExit} aria-label="Chiqish">✕</button>
          <b>{meta.title}</b>
          <span className="gm-prog">1v1 · jonli</span>
        </div>
        <div className="duel-menu">
          <p className="gm-q">{meta.intro}</p>
          <div className="duel-avs" role="radiogroup" aria-label="Avatar">
            {AVATARS.map((a) => (
              <button key={a} type="button" role="radio" aria-checked={a === av} className={`duel-av ${a === av ? 'on' : ''}`} onClick={() => setAv(a)}>{a}</button>
            ))}
          </div>
          {mode === 'menu' ? (
            <>
              <button type="button" className="gm-btn" onClick={() => void start()}>🎲 Tasodifiy raqib</button>
              <button type="button" className="gm-btn ghost" onClick={() => void start('new')}>👫 Do'stni chaqirish (kod)</button>
              <button type="button" className="gm-btn ghost" onClick={() => setMode('code')}>🔢 Kod bilan kirish</button>
            </>
          ) : (
            <form className="duel-code" onSubmit={(e) => { e.preventDefault(); void start(codeIn); }}>
              <input inputMode="numeric" pattern="\d{4}" maxLength={4} placeholder="0000" value={codeIn} onChange={(e) => setCodeIn(e.target.value.replace(/\D/g, ''))} aria-label="O'yin kodi" />
              <button type="submit" className="gm-btn" disabled={codeIn.length !== 4}>Kirish</button>
              <button type="button" className="gm-btn ghost" onClick={() => setMode('menu')}>Orqaga</button>
            </form>
          )}
          {err && <p className="duel-err" role="alert">{err}</p>}
          <small className="duel-note">Raqib topilmasa, «bot» belgili Hori bot bilan o'ynaysiz.</small>
        </div>
      </div>
    );
  }

  // ---------- natija ----------
  if (snap?.phase === 'done' && snap.result) {
    const o = snap.result.outcome;
    return (
      <div className="gm gm-play duel" style={theme}>
        {o === 'win' && <Confetti count={60} />}
        <div className="gm-end">
          <GotopicMascot className="gt-end-hori" size={168} emotion={o === 'win' ? 'victory' : o === 'draw' ? 'happy' : 'motivation'} />
          <h2>{o === 'win' ? 'Siz yutdingiz!' : o === 'draw' ? 'Durang!' : 'Bu safar raqib kuchli chiqdi'}</h2>
          {snap.result.forfeit && <p className="gm-end-xp">{o === 'win' ? 'Raqib o\'yinni tark etdi.' : "Siz o'yinni tark etdingiz."}</p>}
          <div className="duel-final">
            <span>{snap.me.av} <b>{snap.me.score}</b></span>
            <i>:</i>
            <span><b>{snap.opp?.score ?? 0}</b> {snap.opp?.av}</span>
          </div>
          <p className="gm-end-xp">{xp ? `+${xp} XP (${GAME_XP_MULT}x)` : "Bugungi o'yin XP chegarasi to'ldi — ertaga yana!"}</p>
          <div className="gm-end-btns">
            <button type="button" className="gm-btn" onClick={() => { setSess(null); void start(); }}>Yana duel</button>
            <button type="button" className="gm-btn ghost" onClick={onExit}>O'yinlar</button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- kutish / o'yin ----------
  const s = snap;
  return (
    <div className="gm gm-play duel" style={theme}>
      <div className="gm-top">
        <button type="button" className="gm-x" onClick={quit} aria-label="Chiqish">✕</button>
        <b>{meta.title}</b>
        <span className="gm-prog">{s && s.phase !== 'waiting' && s.phase !== 'countdown' ? `${s.q + 1}/${s.total}` : ''}</span>
      </div>
      <div className="duel-score">
        <Card side={s?.me ?? null} fallback={av} you />
        <span className="duel-vs">VS</span>
        <Card side={s?.opp ?? null} />
      </div>

      {(!s || s.phase === 'waiting') && (
        <div className="duel-wait">
          <span className="duel-radar" aria-hidden="true" />
          {sess.code ? (
            <>
              <p className="gm-q">Do'stingizga shu kodni yuboring:</p>
              <b className="duel-bigcode">{sess.code}</b>
              <small className="duel-note">{kind === 'geo' ? "U O'yinlar → Geo-sayohat → Jonli geo-duel → «Kod bilan kirish» ni bosadi." : "U O'yinlar → Tezkor duel → «Kod bilan kirish» ni bosadi."}</small>
            </>
          ) : (
            <p className="gm-q">Raqib qidirilmoqda…</p>
          )}
        </div>
      )}

      {s?.phase === 'countdown' && <div className="duel-count" key={Math.ceil(left / 1000)}>{Math.max(1, Math.ceil(left / 1000))}</div>}

      {(s?.phase === 'question' || s?.phase === 'reveal') && s.question && (
        <div className="duel-q">
          <div className="duel-timer"><i style={{ width: `${s.phase === 'question' ? Math.min(100, (left / (s.question.type === 'pin' ? 12000 : 7000)) * 100) : 0}%` }} /></div>
          {s.question.type === 'pin' ? (
            <PinQ s={s} guess={guess} setGuess={setGuess} send={sendPin} />
          ) : (
            <>
              {s.question.kind === 'word' ? (
                <>
                  <button type="button" className="duel-ko" onClick={() => speak(s.question!.prompt, state.settings.ttsRate)}>{s.question.prompt}</button>
                  <p className="gm-q">Bu nima degani?</p>
                </>
              ) : (
                <GeoPrompt key={s.q} q={s.question} />
              )}
              <div className={`gm-opts ${s.question.kind === 'flagpick' ? 'flag-opts' : ''}`}>
                {(s.question.options ?? []).map((o, i) => {
                  const rev = s.phase === 'reveal';
                  const cls = rev ? (i === s.answer ? 'good' : s.me.choice === i ? 'bad' : '') : s.me.choice === i ? 'picked' : '';
                  return (
                    <button key={i} type="button" className={`gm-opt ${cls}`} disabled={s.phase !== 'question' || s.me.choice !== null} onClick={() => pick(i)}>
                      {o}
                      {rev && s.opp?.choice === i && <span className="duel-opp-pick" aria-label="Raqib tanlovi">{s.opp.av}</span>}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {s.phase === 'question' && s.me.answered && !s.opp?.answered && <small className="duel-note">Raqib o'ylayapti…</small>}
        </div>
      )}
    </div>
  );
}

function Card({ side, fallback, you }: { side: Side | null; fallback?: string; you?: boolean }) {
  return (
    <div className={`duel-card ${side?.answered ? 'ans' : ''}`}>
      <span className="duel-card-av">{side?.av ?? fallback ?? '❔'}</span>
      <span className="duel-card-name">{side ? side.name : you ? 'Siz' : '…'}{side?.bot && <em className="duel-bot">bot</em>}</span>
      <b className="duel-card-score">{side?.score ?? 0}</b>
    </div>
  );
}

const fmtKm = (d: number) => `${Math.round(d).toLocaleString('ru-RU')} km`;
function PinQ({ s, guess, setGuess, send }: { s: Snap; guess: LatLon | null; setGuess: (g: LatLon) => void; send: () => void }) {
  const rev = s.phase === 'reveal' && s.target;
  const mine = s.me.guess ?? guess;
  const pins: Pin[] = [];
  const lines: [LatLon, LatLon][] = [];
  if (mine) pins.push({ ...mine, kind: 'me', label: s.me.av });
  if (rev && s.opp?.guess) pins.push({ ...s.opp.guess, kind: 'opp', label: s.opp.av });
  if (rev) {
    pins.push({ ...s.target!, kind: 'target' });
    if (mine) lines.push([mine, s.target!]);
    if (s.opp?.guess) lines.push([s.opp.guess, s.target!]);
  }
  return (
    <>
      <div className="geo-ask">
        <small>Xaritada toping:</small>
        <b>{s.question!.prompt}</b>
        {s.question!.sub && <span>{s.question!.sub}</span>}
      </div>
      <WorldMap key={s.q} className="geo-big duel-map" onPick={s.phase === 'question' && !s.me.guess ? setGuess : undefined} pins={pins} lines={lines} fitPins={!!rev} />
      {rev ? (
        <div className="duel-km">
          <span>{s.me.av} {s.me.guess ? fmtKm(km(s.me.guess, s.target!)) : '—'}</span>
          <span>{s.opp?.av} {s.opp?.guess ? fmtKm(km(s.opp.guess, s.target!)) : '—'}</span>
        </div>
      ) : (
        <button type="button" className="gm-btn geo-go" disabled={!guess || !!s.me.guess} onClick={send}>
          {s.me.guess ? 'Yuborildi ✓' : guess ? 'Tasdiqlash' : "Xaritaga pin qo'ying"}
        </button>
      )}
    </>
  );
}
