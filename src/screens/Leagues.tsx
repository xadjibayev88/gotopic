import { createPortal } from 'react-dom';
import { Ic } from '../components/Icons';
import { Celebrate } from '../components/Celebrate';
import { AdSlot } from '../components/AdSlot';
import { RewardedButton } from '../components/RewardedButton';
import { maybeInterstitial } from '../engine/ads';
import { Avatar } from '../components/Avatar';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GroupBubbles } from '../components/GroupBubbles';
import { uiMotionAllowed as motionAllowed } from '../engine/motion';
import { DEMOTE, LEAGUE_PRIZE_XP, LEAGUE_SIZE, LEAGUES, leagueStandings, PROMOTE, setLeagueBoard, type LeagueRow } from '../engine/game';
import { weekStart } from '../engine/time';
import { useStore } from '../state/store';
import { Folder } from '../components/Folder';
import { QuestsCard, StreakRepair, useQuestSummary } from '../components/Quests';

function timeLeft(wid: string): string {
  const end = weekStart(wid).getTime() + 7 * 86_400_000;
  const ms = Math.max(0, end - Date.now());
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  return d > 0 ? `${d} kun ${h} soat` : `${h} soat`;
}

// Har liganing belgisi — Hangul undoshi, alifbo tartibida.
const TIER_JAMO = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ'];

/** Liga qalqoni: gradient qalqon, ichida liga harfi. */
function LeagueShield({ tier, size }: { tier: number; size: number }) {
  const l = LEAGUES[tier];
  const id = `lgs-${tier}-${size}`;
  return (
    <span className="gt-shield" style={{ width: size, height: size * 1.12 }}>
      <svg viewBox="0 0 100 112" width={size} height={size * 1.12} aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={l.color2} />
            <stop offset="1" stopColor={l.color} />
          </linearGradient>
        </defs>
        <path d="M50 4 L92 18 V54 C92 80 74 98 50 108 C26 98 8 80 8 54 V18 Z" fill={`url(#${id})`} stroke="rgba(255,255,255,.75)" strokeWidth="3" />
        <path d="M50 12 L84 23.5 V54 C84 75 70 90 50 99 C30 90 16 75 16 54 V23.5 Z" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="2" />
        <path d="M14 22 L50 10 L86 22 V36 C64 30 36 30 14 40 Z" fill="#fff" opacity=".22" />
      </svg>
      <b lang="ko" data-no-i18n style={{ fontSize: size * 0.42 }}>{TIER_JAMO[tier] ?? 'ㅎ'}</b>
    </span>
  );
}

export function Leagues() {
  const quests = useQuestSummary();
  const { state, update } = useStore();
  const [, force] = useState(0);
  const badges = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = badges.current?.querySelector<HTMLElement>('.cur');
    if (el && badges.current) badges.current.scrollLeft = el.offsetLeft - badges.current.clientWidth / 2 + el.clientWidth / 2;
  }, []);
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);
  // Turnir sahifasi reklamasi: Android'da interstitial (har 2-kirishda, ≥3 daqiqa oraliq), saytda AdSense.
  useEffect(() => {
    void maybeInterstitial();
  }, []);
  const lg = state.league;
  // Haqiqiy ishtirokchilar serverdan (shu hafta, shu liga); har daqiqada yangilanadi.
  const [others, setOthers] = useState<LeagueRow[] | undefined>(undefined);
  const [serverMe, setServerMe] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch(`./api/leaderboard?week=${encodeURIComponent(lg.weekId)}&tier=${lg.tier}`, { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { rows?: LeagueRow[] } | null) => {
          if (!alive || !d?.rows) return;
          const list = d.rows.filter((r) => !r.isMe);
          setLeagueBoard(lg, list);
          setOthers(list);
          setServerMe(d.rows.find((r) => r.isMe)?.xp ?? 0);
        })
        .catch(() => undefined);
    void load();
    const id = setInterval(load, 20_000);
    const onShow = () => { if (!document.hidden) void load(); };
    document.addEventListener('visibilitychange', onShow);
    return () => {
      alive = false;
      clearInterval(id);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [lg.weekId, lg.tier]);
  const rows = leagueStandings({ ...lg, weeklyXp: Math.max(lg.weeklyXp, serverMe) }, new Date(), state.name, state.avatar, others);
  // «Ro'yxat ↔ Kartalar»: FLIP — eski joylar eslab qolinadi, yangi joyga transform bilan silliq ko'chadi.
  const [view, setView] = useState<'list' | 'cards'>(() => {
    try {
      return localStorage.getItem('voila.boardView') === 'cards' ? 'cards' : 'list';
    } catch {
      return 'list';
    }
  });
  const board = useRef<HTMLOListElement>(null);
  const before = useRef<Map<string, DOMRect> | null>(null);
  const switchView = (v: 'list' | 'cards') => {
    if (v === view) return;
    if (board.current && motionAllowed()) {
      before.current = new Map([...board.current.querySelectorAll<HTMLElement>('[data-id]')].map((el) => [el.dataset.id!, el.getBoundingClientRect()]));
    }
    setView(v);
    try {
      localStorage.setItem('voila.boardView', v);
    } catch {
      /* e'tiborsiz */
    }
  };
  useLayoutEffect(() => {
    const prev = before.current;
    before.current = null;
    if (!prev || !board.current) return;
    const els = [...board.current.querySelectorAll<HTMLElement>('[data-id]')];
    for (const el of els) {
      const a = prev.get(el.dataset.id!);
      if (!a) continue;
      const b = el.getBoundingClientRect();
      if (b.top > innerHeight + 200 && a.top > innerHeight + 200) continue; // ekrandan tashqaridagilar — animatsiyasiz
      el.style.transition = 'none';
      el.style.transformOrigin = 'top left';
      el.style.transform = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`;
    }
    void board.current.offsetWidth; // reflow — keyin yangi joyga sirg'aladi
    for (const el of els) {
      el.style.transition = 'transform .45s cubic-bezier(.16, 1, .3, 1)';
      el.style.transform = '';
    }
    const t = window.setTimeout(() => els.forEach((el) => { el.style.transition = ''; el.style.transformOrigin = ''; }), 560);
    return () => clearTimeout(t);
  }, [view]);
  const myRank = rows.findIndex((r) => r.isMe) + 1;
  const podium = rows.length >= 3;
  const res = lg.lastResult && !lg.lastResult.seen ? lg.lastResult : null;

  return (
    <div className="page gt-page gt-stagger">
      {res && res.toTier > res.fromTier && (
        <Celebrate
          kind="league"
          variant="gotopic"
          badge="YANGI LIGA"
          title={`${LEAGUES[res.toTier].name} ligasiga o‘tdingiz!`}
          sub={`O‘tgan haftani ${res.rank}-o‘rinda yakunladingiz. Yangi ligada raqiblar kuchliroq.`}
          stats={[
            { label: "O'RIN", value: `${res.rank}`, color: '#B49CFF' },
            { label: 'LIGA', value: LEAGUES[res.toTier].name, color: LEAGUES[res.toTier].color2 },
            ...(res.rank <= 3 ? [{ label: 'MUKOFOT', value: `+${LEAGUE_PRIZE_XP[res.rank]} XP`, color: '#FFD23F' }] : []),
          ]}
          onClose={() => update((s) => ({ ...s, league: { ...s.league, lastResult: s.league.lastResult && { ...s.league.lastResult, seen: true } } }))}
        />
      )}
      <section className="gt-night gt-league" style={{ ['--c' as string]: LEAGUES[lg.tier].color, ['--c2' as string]: LEAGUES[lg.tier].color2 }}>
        <div className="gt-league-top">
          <LeagueShield tier={lg.tier} size={92} />
          <div>
            <small>{`${lg.tier + 1}-daraja / ${LEAGUES.length}`}</small>
            <h1>{`${LEAGUES[lg.tier].name} liga`}</h1>
            <span className="gt-pill"><Ic name="clock" size={15} /> {`${timeLeft(lg.weekId)} qoldi`}</span>
          </div>
        </div>
        <div className="gt-stats3">
          <div><b>{myRank}</b><small>O'rningiz</small></div>
          <div><b>{lg.weeklyXp}</b><small>Bu hafta XP</small></div>
          <div><b>Top {PROMOTE}</b><small>{lg.tier + 1 < LEAGUES.length ? `${LEAGUES[lg.tier + 1].name} ligaga` : 'Afsonada qoling'}</small></div>
        </div>
      </section>
      {lg.weeklyXp === 0 && <p className="gt-hint">Bitta dars tugatib turnirga qo'shiling — XP to'plang!</p>}
      <StreakRepair compact />

      {/* Shohsupa: birinchi uch o'rin; ro'yxat 4-o'rindan davom etadi */}
      {podium && (
        <div className="gt-podium">
          {[1, 0, 2].map((k) => {
            const r = rows[k];
            return (
              <div key={r.id} className={`p${k + 1} ${r.isMe ? 'me' : ''}`}>
                <Avatar value={r.avatar} size={k === 0 ? 68 : 54} />
                <b>{r.isMe && r.name === 'Siz' ? 'Siz' : r.name}</b>
                <small>{r.xp} XP</small>
                <span className="gt-podium-step">{k + 1}</span>
              </div>
            );
          })}
        </div>
      )}
      <div className="gt-row-between">
        <h2 className="gt-h2">Reyting <span>{rows.length}</span></h2>
        <div className="gt-seg sm" role="tablist" aria-label="Ko'rinish" style={{ ['--n' as string]: 2, ['--at' as string]: view === 'list' ? 0 : 1 }}>
          <i aria-hidden="true" />
          <button type="button" role="tab" aria-selected={view === 'list'} className={view === 'list' ? 'on' : ''} onClick={() => switchView('list')}>
            Ro'yxat
          </button>
          <button type="button" role="tab" aria-selected={view === 'cards'} className={view === 'cards' ? 'on' : ''} onClick={() => switchView('cards')}>
            Kartalar
          </button>
        </div>
      </div>
      <ol className={`gt-board v-${view}`} ref={board}>
        {rows.map((r, i) => {
          const rank = i + 1;
          if (podium && view === 'list' && rank <= 3) return null;
          // Ko'tarilish ustun: kichik guruhda «tushish» 11-o'rindan oldin boshlanmaydi.
          const downFrom = Math.max(PROMOTE + 1, rows.length - DEMOTE + 1);
          const zone = rank <= PROMOTE ? 'up' : rows.length >= 10 && rank > rows.length - DEMOTE ? 'down' : 'stay';
          const first = podium && view === 'list' ? 4 : 1;
          return (
            <li key={r.id} data-id={r.id} className={`${r.isMe ? 'me' : ''} ${zone}`}>
              {rank === first && zone === 'up' && <div className="gt-zone up">{`Ko'tarilish zonasi · 1–${PROMOTE}`}</div>}
              {rank === PROMOTE + 1 && zone === 'stay' && <div className="gt-zone">{`Qolish zonasi · ${PROMOTE + 1}–${rows.length - DEMOTE}`}</div>}
              {zone === 'down' && rank === downFrom && (
                <div className="gt-zone down">{`Tushish zonasi · ${downFrom}–${rows.length}`}{lg.tier === 0 ? " (bu ligada tushish yo'q)" : ''}</div>
              )}
              <div className="gt-brow">
                <em>{rank}</em>
                <Avatar value={r.avatar} size={38} />
                <b>{r.isMe ? (r.name === 'Siz' ? 'Siz' : `${r.name} (siz)`) : r.name}</b>
                <small>{r.xp} XP</small>
              </div>
            </li>
          );
        })}
      </ol>

      <Folder
        className="quests-folder"
        icon={<Ic name="target" size={22} />}
        title="Kunlik vazifalar"
        summary={`${quests.done}/${quests.total} bajarildi · hammasiga +${quests.bonus} Hori`}
      >
        <QuestsCard compact />
      </Folder>
      <RewardedButton kind="xp" compact />

      <h2 className="gt-h2">Ligalar</h2>
      <div className="gt-ladder" ref={badges}>
        {LEAGUES.map((l, i) => (
          <div key={l.name} className={i === lg.tier ? 'cur' : i > lg.tier ? 'locked' : 'passed'} title={`${i + 1}. ${l.name} liga`}>
            <LeagueShield tier={i} size={46} />
            <small>{l.name}</small>
          </div>
        ))}
      </div>
      <GroupBubbles rows={rows} total={rows.reduce((a, r) => a + r.xp, 0)} />
      <details className="gt-card gt-how">
        <summary><Ic name="help" size={18} /> Turnir qanday ishlaydi?</summary>
        <ul>
          <li>Har hafta shu ligadagi haqiqiy o'quvchilar bilan bellashasiz. Hafta dushanbadan yakshanbagacha.</li>
          <li>
            <b>XP</b> — darslar, mashqlar va Hori bilan suhbatda to'playdigan ochkolaringiz. Qancha ko'p o'qisangiz, shuncha ko'p XP.
          </li>
          <li>
            Hafta oxirida <b>1–{PROMOTE}-o'rinlar</b> keyingi ligaga ko'tariladi, <b>{PROMOTE + 1}–{LEAGUE_SIZE - DEMOTE}-o'rinlar</b> shu ligada qoladi, <b>oxirgi {DEMOTE} kishi</b> pastga tushadi.
          </li>
          <li>
            Ligalar: {LEAGUES.map((l) => l.name).join(' → ')}. Eng yuqorisi — Afsona.
          </li>
          <li>
            Mukofot: 🥇 +{LEAGUE_PRIZE_XP[1]} XP, 🥈 +{LEAGUE_PRIZE_XP[2]} XP, 🥉 +{LEAGUE_PRIZE_XP[3]} XP.
          </li>
        </ul>
      </details>
      {res && res.toTier <= res.fromTier && createPortal(
        <div className="modal-back">
          <div className="sheet">
            <LeagueShield tier={res.toTier} size={84} />
            <h3>O'tgan hafta: {res.rank}-o'rin</h3>
            <p className="muted">
              {res.toTier < res.fromTier
                ? `Siz ${LEAGUES[res.toTier].name} ligaga tushdingiz. Bu hafta qaytib chiqing!`
                : `${LEAGUES[res.toTier].name} ligada qoldingiz.`}
              {res.rank <= 3 && ` Mukofot: +${LEAGUE_PRIZE_XP[res.rank]} XP.`}
            </p>
            <button
              type="button"
              className="gt-btn main lg"
              onClick={() => update((s) => ({ ...s, league: { ...s.league, lastResult: s.league.lastResult && { ...s.league.lastResult, seen: true } } }))}
            >
              Davom etish
            </button>
          </div>
        </div>,
        document.body,
      )}
      <AdSlot />
    </div>
  );
}
