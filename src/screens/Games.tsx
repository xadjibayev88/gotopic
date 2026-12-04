// O'yinlar: Josus kim?, Yolg'onchini top, Shahar-daryo (mavzu poygasi), Butilka.
// Botlar bilan, qurilmaning o'zida: server so'rovi va og'ir grafika yo'q. Har g'alaba XP beradi (kuniga ko'pi 40).
import { useEffect, useMemo, useRef, useState } from 'react';
import { playSfx, speak, stopSpeaking, vibrate } from '../engine/audio';
import {
  applyGameXp, botAnswer, bottleQuestion, bottleTarget, catRound, CATS, gameXpLeft, GAME_XP_DAILY_CAP, GAME_XP_MULT, gameXpFor, liarRound, spyRound,
  type BottleQ, type CatRound, type LiarRound, type SpyRound,
} from '../engine/minigames';
import { useStore } from '../state/store';
import { Confetti } from '../components/Confetti';
import { Duel } from './Duel';

type GameId = 'spy' | 'liar' | 'cat' | 'bottle';
const ROUNDS = 8;
const BOTS = [
  { name: 'Aziz', av: '🦊' }, { name: 'Malika', av: '🐰' }, { name: 'Jasur', av: '🐻' },
  { name: 'Nilu', av: '🐼' }, { name: 'Timur', av: '🐯' }, { name: 'Sevara', av: '🐨' },
];
const GAMES: { id: GameId; name: string; sub: string; icon: string; c: string; c2: string }[] = [
  { id: 'spy', name: 'Josus kim?', sub: "4 kishi bir mavzuda gapiryapti, biri begona. Uni toping!", icon: '🕵️', c: '#5B6CFF', c2: '#9B5CFF' },
  { id: 'liar', name: "Yolg'onchini top", sub: "Uch do'stdan biri tarjimani noto'g'ri aytyapti", icon: '🤥', c: '#FF6B9A', c2: '#FFB23F' },
  { id: 'cat', name: 'Shahar-daryo', sub: "Mavzu e'lon qilinadi — shu mavzudagi so'zlarni tez toping", icon: '⏱️', c: '#22C55E', c2: '#7FE3FF' },
  { id: 'bottle', name: 'Butilka', sub: 'Butilka sizga tushsa — javob bering, botga tushsa — hakam bo\'ling', icon: '🍾', c: '#9B5CFF', c2: '#FF8FD0' },
];

const rnd = Math.random;

export function Games() {
  const [game, setGame] = useState<GameId | null>(null);
  const [duel, setDuel] = useState(false);
  const { state } = useStore();
  const left = gameXpLeft(state);
  useEffect(() => () => stopSpeaking(), []);
  if (duel) return <Duel onExit={() => setDuel(false)} />;
  if (game) return <Play key={game} id={game} onExit={() => setGame(null)} />;
  return (
    <div className="gm">
      <header className="gm-head">
        <h1>O'yinlar <span className="gm-2x">{GAME_XP_MULT}x XP</span></h1>
        <p>Do'stona botlar bilan o'ynang, koreyscha so'zlarni o'yin orqali eslab qoling. Har to'g'ri javob — {GAME_XP_MULT}x ball, turnirga ham qo'shiladi!</p>
        <span className="gm-cap">Bugungi o'yin XP'si: {GAME_XP_DAILY_CAP - left}/{GAME_XP_DAILY_CAP}</span>
      </header>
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
          <span className="gm-end-ico">{meta.icon}</span>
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
      {id === 'cat' && <Cat key={round} sound={sound} onDone={next} />}
      {id === 'bottle' && <Bottle key={round} sound={sound} rate={rate} onDone={next} />}
    </div>
  );
}

type RoundProps = { sound: boolean; rate?: number; onDone: (gained: number) => void };
/** Faqat dev rejimda: promo yozuvlari uchun to'g'ri javob belgisi (production buildda yo'q). */
const demo = (v: unknown) => (import.meta.env.DEV ? { 'data-demo': JSON.stringify(v) } : {});

function feedback(ok: boolean, sound: boolean) {
  playSfx(ok ? 'correct' : 'wrong', sound);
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

const CAT_SECONDS = 15;
function Cat({ sound, onDone }: RoundProps) {
  const r = useMemo<CatRound>(() => catRound(rnd), []);
  const [tapped, setTapped] = useState<Record<number, boolean>>({});
  const [left, setLeft] = useState(CAT_SECONDS);
  const [over, setOver] = useState(false);
  const bot = useMemo(() => Math.max(1, r.hits - (rnd() < 0.5 ? 1 : 0)), [r]);
  const found = Object.keys(tapped).filter((k) => tapped[+k]).length;
  const misses = Object.keys(tapped).filter((k) => !tapped[+k]).length;
  useEffect(() => {
    if (over) return;
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [over]);
  useEffect(() => { if (left <= 0 || found === r.hits) setOver(true); }, [left, found, r.hits]);
  const mine = Math.max(0, found - misses);
  const ok = mine >= bot;
  return (
    <div className="gm-round">
      <span hidden {...demo(r.cells.map((w, i) => (w.cat === r.cat ? i : -1)).filter((i) => i >= 0))} />
      <div className="gm-cat-head">
        <span className="gm-cat">{CATS[r.cat].icon} {CATS[r.cat].name}</span>
        <span className={`gm-timer ${left <= 5 ? 'hot' : ''}`}>⏱ {Math.max(0, left)}</span>
      </div>
      <p className="gm-q">Shu mavzudagi {r.hits} ta so'zni toping. Xato bosish ochkoni kamaytiradi.</p>
      <div className="gm-grid">
        {r.cells.map((w, i) => {
          const st = tapped[i];
          return (
            <button key={i} type="button" disabled={over || st !== undefined}
              className={`gm-cell ${st === true ? 'good' : st === false ? 'bad' : ''} ${over && w.cat === r.cat && st === undefined ? 'missed' : ''}`}
              onClick={() => { const good = w.cat === r.cat; setTapped((t) => ({ ...t, [i]: good })); feedback(good, sound); }}>
              <b>{w.ko}</b>{(over || st !== undefined) && <small>{w.uz}</small>}
            </button>
          );
        })}
      </div>
      {over && <Reveal ok={ok} text={`Siz: ${mine} · ${BOTS[2].av} ${BOTS[2].name}: ${bot}`} onNext={() => onDone(ok ? 1 : 0)} />}
    </div>
  );
}

const SEATS = 6;
function Bottle({ sound, rate = 0.9, onDone }: RoundProps) {
  const q = useMemo<BottleQ>(() => bottleQuestion(rnd), []);
  const [angle, setAngle] = useState(0);
  const [target, setTarget] = useState<number | null>(null);
  const [answer, setAnswer] = useState<number | null>(null);
  const [judge, setJudge] = useState<boolean | null>(null);
  const botPick = useMemo(() => botAnswer(q, rnd), [q]);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const spin = () => {
    const a = 720 + Math.floor(rnd() * 360);
    setAngle(a);
    playSfx('tap', sound);
    timer.current = setTimeout(() => { const t = bottleTarget(a, SEATS); setTarget(t); speak(q.word.ko, rate); }, 2300);
  };
  const you = target === 0;
  const botRight = botPick === q.answer;
  const ok = you ? answer === q.answer : judge === botRight;
  const finished = you ? answer !== null : judge !== null;
  return (
    <div className="gm-round">
      <span hidden {...demo({ a: q.answer, bot: botPick === q.answer })} />
      <div className="gm-ring">
        {Array.from({ length: SEATS }, (_, i) => {
          const a = (i * 360) / SEATS;
          return (
            <span key={i} className={`gm-seat ${target === i ? 'hit' : ''}`} style={{ transform: `rotate(${a}deg) translateY(-118px) rotate(${-a}deg)` }}>
              {i === 0 ? '🙋' : BOTS[i - 1].av}<small>{i === 0 ? 'Siz' : BOTS[i - 1].name}</small>
            </span>
          );
        })}
        <button type="button" className="gm-bottle" disabled={angle !== 0} onClick={spin} style={{ transform: `rotate(${angle}deg)` }} aria-label="Butilkani aylantirish">🍾</button>
      </div>
      {angle === 0 && <p className="gm-q">Butilkani bosing — aylanadi!</p>}
      {target !== null && (
        <div className="gm-bq">
          <p className="gm-q"><b className="gm-ko" onClick={() => speak(q.word.ko, rate)}>{q.word.ko}</b> — bu nima degani?</p>
          {you ? (
            <div className="gm-opts">
              {q.options.map((o, i) => (
                <button key={i} type="button" disabled={answer !== null}
                  className={`gm-opt ${answer !== null && i === q.answer ? 'good' : ''} ${answer === i && i !== q.answer ? 'bad' : ''}`}
                  onClick={() => { setAnswer(i); feedback(i === q.answer, sound); }}>{o}</button>
              ))}
            </div>
          ) : (
            <>
              <p className="gm-botsays">{BOTS[target - 1].av} {BOTS[target - 1].name}: «{q.options[botPick]}»</p>
              <div className="gm-opts two">
                {[true, false].map((v) => (
                  <button key={String(v)} type="button" disabled={judge !== null} className={`gm-opt ${judge !== null && v === botRight ? 'good' : ''}`}
                    onClick={() => { setJudge(v); feedback(v === botRight, sound); }}>{v ? "✅ To'g'ri" : '❌ Xato'}</button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
      {finished && <Reveal ok={ok} text={`«${q.word.ko}» — ${q.word.uz}`} onNext={() => onDone(ok ? 1 : 0)} />}
    </div>
  );
}

function Reveal({ ok, text, onNext }: { ok: boolean; text: string; onNext: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, []);
  return (
    <div ref={ref} className={`gm-reveal ${ok ? 'ok' : 'no'}`}>
      <b>{ok ? '🎉 Topdingiz!' : '😅 Bu safar emas'}</b>
      <span>{text}</span>
      <button type="button" className="gm-btn" onClick={onNext}>Davom etish</button>
    </div>
  );
}
