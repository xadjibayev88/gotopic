// O'yinlar: Geo-sayohat (dunyo xaritasi), Tezkor duel, Josus kim?, Yolg'onchini top.
// Botlar bilan, qurilmaning o'zida: server so'rovi va og'ir grafika yo'q. Har g'alaba XP beradi (kuniga ko'pi 40).
import { mascot } from '../mascot/controller';
import { GotopicMascot } from '../mascot/GotopicMascot';
import { useEffect, useMemo, useRef, useState } from 'react';
import { freeScroll, useScrollTopOn } from '../engine/scrollTop';
import { playSfx, speak, stopSpeaking, vibrate } from '../engine/audio';
import {
  applyGameXp, CATS, gameXpLeft, GAME_XP_DAILY_CAP, GAME_XP_MULT, gameXpFor, liarRound, spyRound,
  type LiarRound, type SpyRound,
} from '../engine/minigames';
import { useStore } from '../state/store';
import { Confetti } from '../components/Confetti';
import { Duel } from './Duel';
import { Geo } from './Geo';
import { Ludo } from './Ludo';

type GameId = 'spy' | 'liar';
const ROUNDS = 8;
const BOTS = [
  { name: 'Aziz', av: '🦊' }, { name: 'Malika', av: '🐰' }, { name: 'Jasur', av: '🐻' },
  { name: 'Nilu', av: '🐼' }, { name: 'Timur', av: '🐯' }, { name: 'Sevara', av: '🐨' },
];
const GAMES: { id: GameId; name: string; sub: string; icon: string; c: string; c2: string }[] = [
  { id: 'spy', name: 'Josus kim?', sub: "4 kishi bir mavzuda gapiryapti, biri begona. Uni toping!", icon: '🕵️', c: '#4B36B0', c2: '#7B5CF0' },
  { id: 'liar', name: "Yolg'onchini top", sub: "Uch do'stdan biri tarjimani noto'g'ri aytyapti", icon: '🤥', c: '#B23A8E', c2: '#E0479E' },
];

const rnd = Math.random;

export function Games() {
  const [game, setGame] = useState<GameId | null>(null);
  const [duel, setDuel] = useState(false);
  const [geo, setGeo] = useState(false);
  const [ludo, setLudo] = useState(false);
  useScrollTopOn(game, duel, geo, ludo);
  const { state } = useStore();
  const left = gameXpLeft(state);
  useEffect(() => () => stopSpeaking(), []);
  // Sahifadan chiqilganda o'yin yopiladi: qaytib kirganda o'yinlar ro'yxati ochiladi.
  useEffect(() => {
    const on = () => {
      if (location.hash.startsWith('#/games')) return;
      setGame(null); setDuel(false); setGeo(false); setLudo(false);
    };
    window.addEventListener('hashchange', on);
    window.addEventListener('tab:change', on);
    return () => { window.removeEventListener('hashchange', on); window.removeEventListener('tab:change', on); };
  }, []);
  if (duel) return <Duel onExit={() => setDuel(false)} />;
  if (geo) return <Geo onExit={() => setGeo(false)} />;
  if (ludo) return <Ludo onExit={() => setLudo(false)} api="./api/ludo" name={state.name ?? ''} sound={state.settings.sound} appName="Go Topic" colors={['#7B5CF0', '#E0479E', '#E0A100', '#14B8A6']} bg="#0B0D24" />;
  if (game) return <Play key={game} id={game} onExit={() => setGame(null)} />;
  return (
    <div className="gm">
      <header className="gm-head">
        <h1>O'yinlar <span className="gm-2x">{GAME_XP_MULT}x XP</span></h1>
        <p>Do'stona botlar bilan o'ynang, koreyscha so'zlarni o'yin orqali eslab qoling. Har to'g'ri javob — {GAME_XP_MULT}x ball, turnirga ham qo'shiladi!</p>
        <span className="gm-cap">Bugungi o'yin XP'si: {GAME_XP_DAILY_CAP - left}/{GAME_XP_DAILY_CAP}</span>
      </header>
      <button type="button" className="gm-card duel-feature" style={{ ['--c' as string]: '#E0479E', ['--c2' as string]: '#7B5CF0' }} onClick={() => { playSfx('tap', state.settings.sound); setLudo(true); }}>
        <span className="gm-card-ico" aria-hidden="true">🎲</span>
        <span className="gm-card-txt"><b>Ludo <em className="duel-live">4 KISHI</em></b><small>Do'stlaringiz bilan jonli o'yin: xona kodi, tezkor o'yin yoki botlar</small></span>
        <span className="gm-card-go" aria-hidden="true">▶</span>
      </button>
      <button type="button" className="gm-card duel-feature geo-feature" style={{ ['--c' as string]: '#7B5CF0', ['--c2' as string]: '#4B36B0' }} onClick={() => { playSfx('tap', state.settings.sound); setGeo(true); }}>
        <span className="gm-card-ico" aria-hidden="true">🌍</span>
        <span className="gm-card-txt"><b>Geo-sayohat <em className="duel-live">YANGI</em></b><small>Dunyo xaritasi: davlatlar, poytaxtlar, bayroqlar va jonli geo-duel</small></span>
        <span className="gm-card-go" aria-hidden="true">▶</span>
      </button>
      <button type="button" className="gm-card duel-feature" style={{ ['--c' as string]: '#7B5CF0', ['--c2' as string]: '#E0479E' }} onClick={() => { playSfx('tap', state.settings.sound); setDuel(true); }}>
        <span className="gm-card-ico" aria-hidden="true">⚔️</span>
        <span className="gm-card-txt"><b>Tezkor duel <em className="duel-live">JONLI</em></b><small>Haqiqiy raqib yoki do'stingiz bilan 1v1: 10 so'z, kim tezroq?</small></span>
        <span className="gm-card-go" aria-hidden="true">▶</span>
      </button>
      <div className="gm-list">
        {GAMES.map((g) => (
          <button key={g.id} type="button" className="gm-card" style={{ ['--c' as string]: g.c, ['--c2' as string]: g.c2 }} onClick={() => { playSfx('tap', state.settings.sound); setGame(g.id); }}>
            <span className="gm-card-ico" aria-hidden="true">{g.icon}</span>
            <span className="gm-card-txt"><b>{g.name}</b><small>{g.sub}</small></span>
            <span className="gm-card-2x">{GAME_XP_MULT}x</span>
            <span className="gm-card-go" aria-hidden="true">▶</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Play({ id, onExit }: { id: GameId; onExit: () => void }) {
  const { state, update } = useStore();
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState<{ xp: number } | null>(null);
  const meta = GAMES.find((g) => g.id === id)!;
  const sound = state.settings.sound;
  const rate = state.settings.ttsRate;

  const next = (gained: number) => {
    const total = score + gained;
    setScore(total);
    if (round + 1 >= ROUNDS) {
      const got = applyGameXp(state, gameXpFor(total)).xp;
      update((s) => applyGameXp(s, gameXpFor(total)).state);
      playSfx('complete', sound);
      setDone({ xp: got });
    } else setRound(round + 1);
  };

  if (done) {
    return (
      <div className="gm gm-play" style={{ ['--c' as string]: meta.c, ['--c2' as string]: meta.c2 }}>
        {score >= ROUNDS * 0.75 && <Confetti count={50} />}
        <div className="gm-end">
          <GotopicMascot className="gt-end-hori" size={168} emotion={score >= ROUNDS * 0.75 ? 'victory' : score >= ROUNDS / 2 ? 'happy' : 'motivation'} />
          <h2>{score >= ROUNDS * 0.75 ? "Zo'r o'yin!" : score >= ROUNDS / 2 ? 'Yaxshi!' : 'Yana urinib ko\'ring'}</h2>
          <p className="gm-end-score">{score} / {ROUNDS}</p>
          <p className="gm-end-xp">{done.xp > 0 ? `+${done.xp} XP (${GAME_XP_MULT}x)` : "Bugungi o'yin XP chegarasi to'ldi — ertaga yana!"}</p>
          <div className="gm-end-btns">
            <button type="button" className="gm-btn" onClick={() => { setRound(0); setScore(0); setDone(null); }}>Yana o'ynash</button>
            <button type="button" className="gm-btn ghost" onClick={onExit}>O'yinlar</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="gm gm-play" style={{ ['--c' as string]: meta.c, ['--c2' as string]: meta.c2 }}>
      <div className="gm-top">
        <button type="button" className="gm-x" onClick={onExit} aria-label="Chiqish">✕</button>
        <b>{meta.icon} {meta.name}</b>
        <span className="gm-prog">{round + 1}/{ROUNDS} · ⭐ {score}</span>
      </div>
      <div className="gm-bar"><i style={{ width: `${(round / ROUNDS) * 100}%` }} /></div>
      {id === 'spy' && <Spy key={round} sound={sound} rate={rate} onDone={next} />}
      {id === 'liar' && <Liar key={round} sound={sound} rate={rate} onDone={next} />}
    </div>
  );
}

type RoundProps = { sound: boolean; rate?: number; onDone: (gained: number) => void };
/** Faqat dev rejimda: promo yozuvlari uchun to'g'ri javob belgisi (production buildda yo'q). */
const demo = (v: unknown) => (import.meta.env.DEV ? { 'data-demo': JSON.stringify(v) } : {});

function feedback(ok: boolean, sound: boolean) {
  playSfx(ok ? 'correct' : 'wrong', sound);
  mascot.emit(ok ? 'correct' : 'wrong', { quiet: true });
  if (!ok) vibrate(60);
}

function Spy({ sound, rate = 0.9, onDone }: RoundProps) {
  const r = useMemo<SpyRound>(() => spyRound(rnd), []);
  const [chosen, setChosen] = useState<number | null>(null);
  const ok = chosen === r.spy;
  return (
    <div className="gm-round">
      <span hidden {...demo(r.spy)} />
      <p className="gm-q">Kim boshqa mavzuda gapiryapti? So'zni bosib eshiting.</p>
      <div className="gm-players">
        {r.words.map((w, i) => (
          <div key={i} className={`gm-pl ${chosen !== null && i === r.spy ? 'spy' : ''} ${chosen === i && !ok ? 'bad' : ''}`}>
            <span className="gm-av">{BOTS[i].av}</span>
            <button type="button" className="gm-bubble" onClick={() => speak(w.ko, rate)}>
              {w.ko}
              {chosen !== null && <small>{w.uz}</small>}
            </button>
            <button type="button" className="gm-vote" disabled={chosen !== null} onClick={() => { setChosen(i); feedback(i === r.spy, sound); }}>
              {chosen !== null && i === r.spy ? '🕵️ Josus' : 'Josus!'}
            </button>
          </div>
        ))}
      </div>
      {chosen !== null && (
        <Reveal ok={ok} text={`Mavzu: ${CATS[r.cat].icon} ${CATS[r.cat].name}. Josus — ${BOTS[r.spy].name} («${r.words[r.spy].ko}» — ${r.words[r.spy].uz}).`} onNext={() => onDone(ok ? 1 : 0)} />
      )}
    </div>
  );
}

function Liar({ sound, rate = 0.9, onDone }: RoundProps) {
  const r = useMemo<LiarRound>(() => liarRound(rnd), []);
  const [chosen, setChosen] = useState<number | null>(null);
  const ok = chosen === r.liar;
  return (
    <div className="gm-round">
      <span hidden {...demo(r.liar)} />
      <p className="gm-q">Uchala do'st so'z tarjimasini aytdi. Kim yolg'on gapiryapti?</p>
      <div className="gm-claims">
        {r.claims.map((c, i) => (
          <button key={i} type="button" disabled={chosen !== null}
            className={`gm-claim ${chosen !== null && i === r.liar ? 'spy' : ''} ${chosen === i && !ok ? 'bad' : ''}`}
            onClick={() => { speak(c.ko, rate); setChosen(i); feedback(i === r.liar, sound); }}>
            <span className="gm-av">{BOTS[i + 1].av}</span>
            <span className="gm-claim-txt"><b>{c.ko}</b> = «{c.said}»
              {chosen !== null && i === r.liar && <small>Aslida: {c.truth}</small>}
            </span>
          </button>
        ))}
      </div>
      {chosen !== null && <Reveal ok={ok} text={`Yolg'onchi — ${BOTS[r.liar + 1].name}.`} onNext={() => onDone(ok ? 1 : 0)} />}
    </div>
  );
}

function Reveal({ ok, text, onNext }: { ok: boolean; text: string; onNext: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { freeScroll(); ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, []);
  return (
    <div ref={ref} className={`gm-reveal ${ok ? 'ok' : 'no'}`}>
      <b>{ok ? '🎉 Topdingiz!' : '😅 Bu safar emas'}</b>
      <span>{text}</span>
      <button type="button" className="gm-btn" onClick={onNext}>Davom etish</button>
    </div>
  );
}
