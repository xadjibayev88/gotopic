import { SafeMount } from './components/pal/SafeMount';
import { PalWatcher } from './components/pal/PalWatcher';
import { Intro } from './components/Intro';
import { WelcomeBack } from './components/WelcomeBack';
import { telegramBack } from './engine/telegram';
import { closeTopSheet, onSheetChange, sheetOpen } from './engine/sheetExit';
import { BoltIcon, CoinIcon, FishIcon } from './components/TopBarIcons';
import { Ic } from './components/Icons';
import { ViviWalker } from './components/ViviWalker';
import { PaneGuard } from './components/Empty';
import { lazy, memo, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { StreakSheet, WeekRecapScene } from './components/StreakSheet';
import { grantSuperFreeze, markRecapSeen, pendingRecap, LEAGUES, MAX_HEARTS, msToNextHeart, pendingLevel, streakActiveToday, xpLevel } from './engine/game';
import { useParams } from './engine/study';
import { RewardScene } from './components/RewardScene';
import { dayKey } from './engine/time';
import { useStore } from './state/store';
import { useAccount } from './state/account';
import { Learn } from './screens/Learn';
import { Practice } from './screens/Practice';
import { Onboarding } from './screens/Onboarding';
import type { SessionConfig } from './screens/Session';
import { WeekStrip } from './screens/Result';
import { Mascot } from './components/Mascot';
import { preloadHori } from './hori/HoriMascot';
import { GotopicMascot } from './mascot/GotopicMascot';
import { bindMascot } from './mascot/bindings';
import { SAY } from './mascot/events';
import { HoriOutfit } from './hori/outfit-context';
import { freshOutfits, currentLook } from './hori/unlock';
import { TabIcon } from './components/TabIcons';
import { RewardedButton } from './components/RewardedButton';
import { QuestsCard } from './components/Quests';
import { AiConsentDialog } from './components/AiConsentDialog';
import { CountUp } from './components/CountUp';
import { TearDay } from './components/TearDay';
import { TabBar, type TabItem } from './components/TabBar';
import { PullToRefresh } from './components/PullToRefresh';
import { GoTopicAssistant } from './components/GoTopicAssistant';
// Og'ir sahifalar alohida yuklanadi (birinchi ochilish tezroq), bo'sh paytda oldindan olib qo'yiladi.
const loaders = {
  Tutor: () => import('./screens/Tutor').then((m) => ({ default: m.Tutor })),
  Leagues: () => import('./screens/Leagues').then((m) => ({ default: m.Leagues })),
  Profile: () => import('./screens/Profile').then((m) => ({ default: m.Profile })),
  Shop: () => import('./screens/Shop').then((m) => ({ default: m.Shop })),
  About: () => import('./screens/About').then((m) => ({ default: m.About })),
  Dictionary: () => import('./screens/Dictionary').then((m) => ({ default: m.Dictionary })),
  Topik: () => import('./screens/Topik').then((m) => ({ default: m.Topik })),
  Admin: () => import('./screens/Admin').then((m) => ({ default: m.Admin })),
  Library: () => import('./screens/Library').then((m) => ({ default: m.LibraryScreen })),
  Drama: () => import('./screens/Drama').then((m) => ({ default: m.Drama })),
  Games: () => import('./screens/Games').then((m) => ({ default: m.Games })),
  Session: () => import('./screens/Session').then((m) => ({ default: m.Session })),
};
const Tutor = lazy(loaders.Tutor);
const Leagues = lazy(loaders.Leagues);
const Profile = lazy(loaders.Profile);
const Shop = lazy(loaders.Shop);
const About = lazy(loaders.About);
const Dictionary = lazy(loaders.Dictionary);
const Topik = lazy(loaders.Topik);
const Admin = lazy(loaders.Admin);
const Library = lazy(loaders.Library);
const Drama = lazy(loaders.Drama);
const Games = lazy(loaders.Games);
const Session = lazy(loaders.Session);
const HoriStudio = lazy(() => import('./screens/HoriStudio').then((m) => ({ default: m.HoriStudio })));
if (typeof window !== 'undefined') {
  const idle = (window as Window & { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1500));
  idle(() => Object.values(loaders).forEach((l) => void l().catch(() => undefined)));
}

/** Ekran kengligi sharti (o'ng/chap panellar faqat kompyuterda chiziladi). */
function useMedia(q: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(q);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(q).matches,
    () => false,
  );
}

const Loading = () => <div className="gt-page gt-skel gt-pageskel" aria-busy="true"><span /><span /><span /><span /><div className="gt-load-hori"><GotopicMascot emotion="reading" size={132} /></div></div>;

/** Sahifa ichi: faqat id/onStart o'zgarsa chiziladi (ko'rsatish/yashirish uni qayta chizmaydi). */
/** Pastki menyuda yo'q sahifalar (TOPIK, Lug'at, Ilova haqida, Admin) uchun tepada «Orqaga» — qaysi bo'limga qaytadi. */
const BACK_TO: Partial<Record<Tab, Tab>> = { dict: 'practice', topik: 'practice', books: 'practice', drama: 'practice', games: 'practice', about: 'profile', admin: 'profile', hori: 'profile' };
const BACK_LABEL: Partial<Record<Tab, string>> = { practice: 'Mashqlar', profile: 'Profil' };

/** «Orqaga»: ochiq kitob yoki lavhadan katalogga, katalogdan bo'limga. */
function BackPill({ id, to }: { id: Tab; to: Tab }) {
  const inside = !!useParams(id).get('id');
  return (
    <button
      type="button"
      className="back-pill"
      onClick={() => {
        stopSpeaking();
        location.hash = inside ? `#/${id}` : `#/${to}`;
      }}
    >
      <span className="back-pill-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg></span>
      {inside ? 'Katalog' : BACK_LABEL[to] ?? 'Orqaga'}
    </button>
  );
}

const PaneBody = memo(function PaneBody({ id, onStart, onManageAiConsent }: { id: Tab; onStart: (c: SessionConfig) => void; onManageAiConsent: () => void }) {
  const backTo = BACK_TO[id];
  return (
    <PaneGuard><Suspense fallback={<Loading />}>
      {backTo && <BackPill id={id} to={backTo} />}
      {id === 'learn' && <Learn onStart={onStart} />}
      {id === 'tutor' && <Tutor />}
      {id === 'practice' && <Practice onStart={onStart} />}
      {id === 'leagues' && <Leagues />}
      {id === 'profile' && <Profile onManageAiConsent={onManageAiConsent} />}
      {id === 'shop' && <Shop />}
      {id === 'about' && <About />}
      {id === 'dict' && <Dictionary />}
      {id === 'topik' && <Topik />}
      {id === 'books' && <Library />}
      {id === 'drama' && <Drama />}
      {id === 'games' && <Games />}
      {id === 'admin' && <Admin />}
      {id === 'hori' && <HoriStudio />}
    </Suspense></PaneGuard>
  );
});

type Dir = 'fwd' | 'back';

/**
 * Sahifa qatlami: ko'rinmaydiganlari o'chirilmaydi, faqat yashiriladi (shell.css: content-visibility) — qaytib
 * o'tish bir zumda. Eski sahifa darhol ketadi, yangisi yon tomondan sirpanib kiradi: ikki sahifa hech qachon
 * ustma-ust ko'rinmaydi. Kartalar faqat birinchi kirishda ketma-ket ochiladi (first). Harakat: design/motion.css.
 */
const Pane = memo(function Pane({ id, on, first, dir, onStart, onManageAiConsent }: { id: Tab; on: boolean; first: boolean; dir: Dir; onStart: (c: SessionConfig) => void; onManageAiConsent: () => void }) {
  return (
    <div className={`tab-pane page-${dir} ${first ? 'first' : ''}`} hidden={!on} aria-hidden={!on}>
      <div className="tab-pane-in">
        <PaneBody id={id} onStart={onStart} onManageAiConsent={onManageAiConsent} />
      </div>
    </div>
  );
}, (a, b) => a.on === b.on && a.id === b.id && (!b.on || (a.dir === b.dir && a.first === b.first)) && a.onStart === b.onStart && a.onManageAiConsent === b.onManageAiConsent);

import { initAds, loadAdsense, maybeInterstitial, setImmersive } from './engine/ads';
import { stopSpeaking } from './engine/audio';

type Tab = 'learn' | 'tutor' | 'practice' | 'leagues' | 'profile' | 'shop' | 'about' | 'admin' | 'dict' | 'topik' | 'books' | 'drama' | 'games' | 'hori';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'learn', label: 'Darslar', icon: '🚇' },
  { id: 'tutor', label: 'Hori', icon: '🐯' },
  { id: 'practice', label: 'Mashq', icon: '🏋️' },
  { id: 'leagues', label: 'Turnir', icon: '🗼' },
  { id: 'shop', label: "Do'kon", icon: '🛍️' },
  { id: 'profile', label: 'Profil', icon: '👤' },
];

const TAB_ITEMS: readonly TabItem<Tab>[] = TABS.map((t) => ({ id: t.id, label: t.label, icon: (on: boolean) => <TabIcon id={t.id} on={on} /> }));

function readTab(): Tab {
  const raw = location.hash.replace('#/', '').split('?')[0];
  if (raw === 'scenes') return 'drama'; // eski havola: Lavhalar o'rnida K-Drama bo'limi
  const h = raw as Tab;
  return TABS.some((t) => t.id === h) || h === 'about' || h === 'admin' || h === 'dict' || h === 'topik' || h === 'books' || h === 'drama' || h === 'games' || h === 'hori' ? h : 'learn';
}

// Maskot har sahifada qanday kayfiyatda va nima deydi (kunda bir marta).
const GT_PAL_PAGES = {
  learn: { mood: 'greeting', say: SAY.greeting },
  practice: { mood: 'reading', say: 'Takrorlash — eng yaxshi xotira mashqi.' },
  leagues: { mood: 'victory', say: 'Bu hafta reytingda ko‘tarilamiz!' },
  shop: { mood: 'happy' },
  profile: { mood: 'happy', say: 'Natijalaringiz bilan faxrlanaman!' },
  tutor: { mood: 'listening' },
  books: { mood: 'reading', rest: 'readStart' },
  drama: { mood: 'listening', rest: 'listenStart' },
  games: { mood: 'excited' },
  about: { mood: 'greeting' },
} satisfies Parameters<typeof PalWatcher>[0]['pages'];

/** Yangi Hori darajasi: XP qayerdan kelganidan qat'i nazar (dars, suhbat, lavha, kitob) bir marta nishonlanadi. */
/** O'tgan hafta yakuni: haftada bir marta, boshqa oyna ochiq bo'lmaganda. */
function RecapWatcher({ hold }: { hold: boolean }) {
  const { state, update } = useStore();
  const [free, setFree] = useState(false);
  const recap = pendingRecap(state);
  const waiting = !hold && !!recap && !free;
  useEffect(() => {
    if (!waiting) return;
    const id = window.setInterval(() => {
      if (!document.querySelector('.modal-back, .rw, .cb, .in, .zy-card, .lock-screen')) setFree(true);
    }, 1800);
    return () => window.clearInterval(id);
  }, [waiting]);
  if (hold || !free || !recap) return null;
  return <WeekRecapScene recap={recap} onClose={() => update((s) => markRecapSeen(s, recap.id))} />;
}

/** Yangi ochilgan libos: bir marta ko'rsatiladi. Yangilanishgacha to'plangan natijalar uchun ham bitta sahna chiqadi. */
function OutfitWatcher({ hold }: { hold: boolean }) {
  const { state, update } = useStore();
  const fresh = freshOutfits(state);
  const ids = fresh.map((r) => r.id).join();
  const scene = useMemo(() => ({ kind: 'outfit' as const, outfits: fresh.slice(-1) }), [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  const close = useCallback(() => update((s) => ({ ...s, outfitsSeen: [...new Set([...(s.outfitsSeen ?? []), ...freshOutfits(s).map((r) => r.id)])] })), [update]);
  if (hold || !fresh.length || pendingLevel(state) !== null) return null;
  return <RewardScene scene={scene} onClose={close} onWear={(id) => update((s) => ({ ...s, outfit: id }))} />;
}

function LevelWatcher({ hold }: { hold: boolean }) {
  const { state, update } = useStore();
  const { level } = xpLevel(state.xp);
  useEffect(() => {
    if (state.levelSeen === undefined) update((s) => (s.levelSeen === undefined ? { ...s, levelSeen: xpLevel(s.xp).level } : s));
  }, [state.levelSeen, update]);
  const close = useCallback(() => update((s) => ({ ...s, levelSeen: xpLevel(s.xp).level })), [update]);
  if (hold || pendingLevel(state) === null) return null;
  return <RewardScene scene={{ kind: 'level', level }} onClose={close} />;
}

export function App() {
  const { state } = useStore();
  useEffect(() => {
    const t = window.setTimeout(preloadHori, 1800);
    return () => clearTimeout(t);
  }, []);
  useEffect(bindMascot, []);
  return <HoriOutfit.Provider value={currentLook(state)}><AppBody /></HoriOutfit.Provider>;
}

function AppBody() {
  const { state } = useStore();
  const { premium, sync } = useAccount();
  const [tab, setTab] = useState<Tab>(readTab);
  // Bir marta ochilgan sahifalar xotirada qoladi (qayta chizilmaydi) — qaytib o'tish bir zumda.
  const [visited, setVisited] = useState<Tab[]>(() => [readTab()]);
  const scrolls = useRef<Partial<Record<Tab, number>>>({});
  useEffect(() => setVisited((v) => (v.includes(tab) ? v : [...v, tab])), [tab]);
  // Asosiy bo'limlar foydalanuvchi bo'sh turganda birma-bir oldindan chizib qo'yiladi (yashirin) —
  // keyin pastki menyudan o'tish faqat ko'rsatish bo'ladi, qotmaydi (ayniqsa Android ilovada).
  useEffect(() => {
    const order: Tab[] = ['tutor', 'practice', 'leagues', 'shop', 'profile', 'learn'];
    const idle = (window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 200));
    let i = 0;
    let timer = 0;
    const step = () => {
      const next = order[i++];
      if (!next) return;
      idle(() => {
        setVisited((v) => (v.includes(next) ? v : [...v, next]));
        timer = window.setTimeout(step, 700);
      }, { timeout: 3000 });
    };
    timer = window.setTimeout(step, 2500);
    return () => clearTimeout(timer);
  }, []);
  // Har sahifaning o'z joyiga qaytish (yangi sahifa — tepadan).
  useLayoutEffect(() => {
    // Ichki sahifalar (o'yinlar, lug'at, TOPIK, kitoblar…) har doim tepadan ochiladi.
    window.scrollTo(0, BACK_TO[tab] ? 0 : scrolls.current[tab] ?? 0);
  }, [tab]);
  const [session, setSession] = useState<SessionConfig | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [aiConsentOpen, setAiConsentOpen] = useState(false);
  const [aiConsentNeeded, setAiConsentNeeded] = useState(false);
  useEffect(() => {
    const on = () => {
      setAiConsentNeeded(true);
      setAiConsentOpen(true);
    };
    window.addEventListener('ai-consent-needed', on);
    return () => window.removeEventListener('ai-consent-needed', on);
  }, []);
  const openAiConsent = useCallback(() => setAiConsentOpen(true), []);

  const tabNow = useRef(tab);
  tabNow.current = tab;
  useEffect(() => {
    // Havola orqali o'tilganda ham joriy sahifaning joyi eslab qolinadi.
    const on = () => switchTo.current(readTab());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  // Boshqa sahifaga o'tilganda o'qilayotgan ovoz (tinglash, lug'at, dialog) to'xtaydi.
  useEffect(() => stopSpeaking(), [tab]);
  // Dars/mashq ochiq bo'lsa, telefonning «orqaga» tugmasi ilovadan chiqarmaydi — darsni yopadi.
  const sessionOpen = useRef(false);
  useEffect(() => {
    const on = () => {
      if (!sessionOpen.current) return;
      sessionOpen.current = false;
      stopSpeaking();
      setSession(null);
    };
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);

  // Reklama: obuna holatiga qarab yoqiladi/o'chiriladi; dars paytida banner yashiriladi.
  useEffect(() => {
    void initAds(premium);
    if (!premium) loadAdsense();
  }, [premium]);
  useEffect(() => setImmersive(!!session), [session]);
  const { update } = useStore();
  useEffect(() => {
    if (premium && state.onboarded) update((s) => grantSuperFreeze(s));
  }, [premium, state.onboarded, update]);

  const wide = useMedia('(min-width: 1180px)');
  const [dir, setDir] = useState<Dir>('fwd');
  // Kartalar ketma-ket ochilishi — har sahifada faqat birinchi kirishda.
  const [seen, setSeen] = useState<readonly Tab[]>([]);
  // Menyudagi tanlov sahifadan oldin yonadi: og'ir sahifa chizilayotganda ham tugma darhol javob beradi.
  const [picked, setPicked] = useState<Tab | null>(null);
  const pending = useRef(0);
  useEffect(() => () => cancelAnimationFrame(pending.current), []);
  // Menyu, havola va «orqaga» — hammasi shu bitta yo'ldan o'tadi.
  const switchTo = useRef<(t: Tab) => void>(() => {});
  switchTo.current = (t) => {
    const cur = tabNow.current;
    if (t === cur) return;
    scrolls.current[cur] = window.scrollY;
    const from = TABS.findIndex((x) => x.id === (BACK_TO[cur] ?? cur));
    const to = TABS.findIndex((x) => x.id === (BACK_TO[t] ?? t));
    const deeper = Number(!!BACK_TO[t]) - Number(!!BACK_TO[cur]);
    setDir((from === to ? deeper >= 0 : to > from) ? 'fwd' : 'back');
    setSeen((v) => (v.includes(cur) ? v : [...v, cur]));
    setPicked(null);
    setVisited((v) => (v.includes(t) ? v : [...v, t]));
    setTab(t);
  };
  const go = (t: Tab) => {
    cancelAnimationFrame(pending.current);
    if (t === tabNow.current) {
      setPicked(null);
      // Darslar xaritasi pastdan tepaga — qayta bosilganda tepaga emas, joriy darsga qaytamiz.
      if (t === 'learn') window.dispatchEvent(new Event('learn:focus'));
      else window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    // Avval menyu chiziladi (1 kadr), keyin sahifa almashadi. Tez-tez bosilsa — faqat oxirgi tanlov ochiladi.
    setPicked(t);
    pending.current = requestAnimationFrame(() => {
      pending.current = requestAnimationFrame(() => {
        history.replaceState(null, '', `#/${t}`);
        window.dispatchEvent(new Event('tab:change'));
        switchTo.current(t);
      });
    });
  };

  const startRef = useRef<(c: SessionConfig) => void>(() => {});
  const stableStart = useCallback((c: SessionConfig) => startRef.current(c), []);
  const start = (c: SessionConfig) => {
    if (c.kind !== 'practice' && state.hearts <= 0 && !state.unlimitedHearts && !premium) {
      setBlocked(true);
      return;
    }
    stopSpeaking();
    if (!sessionOpen.current) {
      sessionOpen.current = true;
      history.pushState({ session: 1 }, '', location.href);
    }
    setSession(c);
  };
  startRef.current = start;

  // Telegram'ning «orqaga» tugmasi: ochiq oyna → yopiladi (ilova emas), dars → yopiladi, ichki sahifa → o'z bo'limiga qaytadi.
  const parent = BACK_TO[tab];
  const sheet = useSyncExternalStore(onSheetChange, sheetOpen);
  useEffect(
    () =>
      telegramBack(sheet || !!session || !!parent, () => {
        if (closeTopSheet()) return;
        if (sessionOpen.current) history.back();
        else if (parent) location.hash = `#/${/[?&]id=/.test(location.hash) ? readTab() : parent}`; // ochiq kitob/lavha → katalog
        else setSession(null);
      }),
    [session, parent, sheet],
  );

  // Tanishuvda «A2/B1/B2» tanlangan bo'lsa — darhol o'sha darajaga qisqa test (o'tsa, oldingi darslar ochiladi).
  useEffect(() => {
    if (!state.onboarded) return;
    let lvl: string | null = null;
    try {
      lvl = localStorage.getItem('voila.pendingJump');
      if (lvl) localStorage.removeItem('voila.pendingJump');
    } catch {
      /* e'tiborsiz */
    }
    if (lvl === 'A2' || lvl === 'B1' || lvl === 'B2') setSession({ kind: 'jump', level: lvl });
  }, [state.onboarded]);

  if (!state.onboarded) return <><Onboarding /><Intro app="gotopic" variant="gotopic" color="#7B5CF0" name="GoTopic" desc="Koreys tilini o‘zbek tilida, harfdan boshlab o‘rgatadigan yordamchingiz. O‘yin kabi darslar va TOPIK mashqlari." lines={["안녕하세요!", "Hangulni birga o‘qiymiz", "TOPIK’ga birga tayyorlanamiz", "Kuniga 5 daqiqa yetadi"]} note="Yordamchi doim pastki burchakda turadi" /></>;
  if (session)
    return (
      <Suspense fallback={<Loading />}>
      <Session
        config={session}
        onExit={(completed?: boolean) => {
          stopSpeaking();
          setSession(null);
          if (sessionOpen.current) {
            sessionOpen.current = false;
            if ((history.state as { session?: number } | null)?.session) history.back();
          }
          if (completed) void maybeInterstitial();
        }}
      />
      </Suspense>
    );

  return (
    <div className={`shell ${tab === 'tutor' ? 'tutor-mode' : ''}`}>
      <nav className="sidebar">
        <div className="logo">
          <img src="./brand/logo-badge-256.png" alt="" width={38} height={38} className="logo-cat" style={{ borderRadius: "50%" }} /> Go Topic
        </div>
        {TABS.map((t) => (
          <button key={t.id} type="button" className={`nav-item ${tab === t.id ? 'active' : ''}`} onClick={() => go(t.id)}>
            <span className="nav-icon"><TabIcon id={t.id} on={tab === t.id} /></span>
            <span>{t.label}</span>
          </button>
        ))}
        <button type="button" className={`nav-item ${tab === 'about' ? 'active' : ''}`} onClick={() => go('about')}>
          <span className="nav-icon"><Ic name="info" size={22} /></span>
          <span>Biz haqimizda</span>
        </button>
      </nav>

      <div className="gt-main">
        <TopBar onShop={() => go('shop')} onProfile={() => go('profile')} />
        <div className="content">
            {visited.map((id) => (
              <Pane key={id} id={id} on={id === tab} first={!seen.includes(id)} dir={dir} onStart={stableStart} onManageAiConsent={openAiConsent} />
            ))}
        </div>
      </div>

      {wide && (
        <aside className="rightbar">
          <SidePanels onGo={go} />
        </aside>
      )}

      <TabBar
        tabs={TAB_ITEMS}
        active={BACK_TO[picked ?? tab] ?? picked ?? tab}
        onSelect={go}
      />
      <PullToRefresh onRefresh={sync} disabled={tab === 'tutor' || !!blocked || aiConsentOpen} />
      <SafeMount><PalWatcher
        kind="cat"
        app="gotopic"
        hidden={!!blocked || tab === 'tutor' || tab === 'dict' || tab === 'hori' || tab === 'topik'}
        pages={GT_PAL_PAGES}
        watch={() => {
          const h = new Date().getHours();
          if (h >= 19 && state.streak > 0 && !streakActiveToday(state)) return { text: `Bugun hali dars qilmadingiz. ${state.streak} kunlik seriya uzilmasin!`, mood: 'motivation' };
          if (h >= 9 && h < 19 && !streakActiveToday(state)) return { text: 'Bugungi 5 daqiqalik darsni boshlaymizmi?', mood: 'motivation' };
          if (state.hearts === 0) return { text: 'Yuraklar tugadi. Takrorlash mashqi bilan qayta to‘ldiramiz!', mood: 'sad' };
          return null;
        }}
      /></SafeMount>
      <SafeMount><WelcomeBack app="gotopic" variant="gotopic" hidden={!!blocked} lost={state.lostStreak} muted={!state.settings.sound} /></SafeMount>
      <SafeMount><GoTopicAssistant hidden={tab === 'tutor' || !!blocked || aiConsentOpen} /></SafeMount>

      {blocked && (
        <div className="modal-back" onClick={() => setBlocked(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <Mascot emotion="eating" size={130} />
            <h3>Baliqchalar tugadi</h3>
            <p className="muted">Keyingi baliqcha {Math.ceil((msToNextHeart(state) ?? 0) / 60000)} daqiqada tayyor bo'ladi. Mashq qilib baliqcha ishlab oling yoki do'kondan to'ldiring.</p>
            <RewardedButton compact onGranted={() => setBlocked(false)} />
            <button type="button" className="btn btn-primary btn-lg" onClick={() => { setBlocked(false); setSession({ kind: 'practice', mode: 'smart' }); }}>
              Mashq qilish (+1 🐟)
            </button>
            <button type="button" className="btn btn-text" onClick={() => { setBlocked(false); go('shop'); }}>
              Do'konga o'tish
            </button>
          </div>
        </div>
      )}
      <SafeMount><RecapWatcher hold={tab !== 'learn' || !!blocked || aiConsentOpen} /></SafeMount>
      <SafeMount><LevelWatcher hold={tab === 'games' || tab === 'tutor' || tab === 'books' || tab === 'drama' || !!blocked || aiConsentOpen} /></SafeMount>
      <SafeMount><OutfitWatcher hold={tab !== 'learn' || !!blocked || aiConsentOpen} /></SafeMount>
      <AiConsentDialog open={aiConsentOpen} preselectAll={aiConsentNeeded} onClose={() => (setAiConsentOpen(false), setAiConsentNeeded(false))} />
    </div>
  );
}

/** Shrink header: sahifa pastga surilganda yuqori panel ixchamlashadi. */
function useScrolledPast(px: number): boolean {
  const [past, setPast] = useState(() => typeof window !== 'undefined' && window.scrollY > px);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      // Gisterezis: chegarada (px atrofida) panel ixcham ↔ oddiy bo'lib qaltiramasin.
      raf = requestAnimationFrame(() => setPast((was) => (was ? window.scrollY > px * 0.55 : window.scrollY > px * 1.45)));
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', on);
    };
  }, [px]);
  return past;
}

function TopBar({ onShop, onProfile }: { onShop: () => void; onProfile: () => void }) {
  const { state } = useStore();
  const [streakOpen, setStreakOpen] = useState(false);
  const { premium } = useAccount();
  const active = streakActiveToday(state);
  const compact = useScrolledPast(28);
  const full = state.unlimitedHearts || premium || state.hearts > 0;
  return (
    <header className={`gt-top ${compact ? 'compact' : ''}`}>
      <button type="button" className="gt-top-logo" aria-label="Profil" onClick={onProfile}>
        <img src="./brand/logo-badge-256.png" alt="" width={36} height={36} />
      </button>
      <ViviWalker cheerKey={state.gems + state.streak * 100000} />
      {/* Hamyon: seriya, Hori va baliqchalar bitta shisha tabletkada */}
      <div className="gt-wallet">
        {state.xpBoostUntil > Date.now() && (
          <span className="gt-w boost" title="Ikki barobar XP faol">
            <BoltIcon /> <b>2x</b>
          </span>
        )}
        <button type="button" className={`gt-w streak ${active ? 'on' : ''}`} title="Kunlik seriya" onClick={() => setStreakOpen(true)}>
          <StreakFlame on={active} /> <b><TearDay value={state.streak}><CountUp value={state.streak} /></TearDay></b>
        </button>
        <button type="button" className="gt-w gems" data-coins title="Horilar" onClick={onShop}>
          <CoinIcon /> <b><CountUp value={state.gems} /></b>
        </button>
        <button type="button" className={`gt-w heart ${full ? '' : 'empty'}`} title="Baliqchalar (xato qilsangiz kamayadi)" onClick={onShop}>
          <FishIcon full={full} /> <b>{state.unlimitedHearts || premium ? '∞' : state.hearts}</b>
        </button>
      </div>
      {streakOpen && <StreakSheet onClose={() => setStreakOpen(false)} />}
    </header>
  );
}

function SidePanels({ onGo }: { onGo: (t: Tab) => void }) {
  const { state } = useStore();
  const todayXp = state.xpByDay[dayKey()] ?? 0;
  const p = Math.min(1, todayXp / state.dailyGoal);
  const lg = LEAGUES[state.league.tier];
  return (
    <>
      <TopBar onShop={() => onGo('shop')} onProfile={() => onGo('profile')} />
      <div className="panel" onClick={() => onGo('leagues')}>
        <div className="panel-h">
          <b>{`${lg.icon} ${lg.name} liga`}</b>
          <span className="link">Ko'rish</span>
        </div>
        <div className="panel-row">
          <span className="panel-big">{lg.icon}</span>
          <span className="muted">Bu hafta {state.league.weeklyXp} XP to'pladingiz</span>
        </div>
      </div>
      <div className="panel">
        <div className="panel-h">
          <b>Kunlik maqsad</b>
          <span className="muted">
            {todayXp}/{state.dailyGoal} XP
          </span>
        </div>
        <div className="goal-row">
          <span className="panel-big"><Ic name={p >= 1 ? 'medal' : 'bolt'} size={34} /></span>
          <div className="progress small">
            <div className="progress-fill gold" style={{ width: `${Math.max(4, p * 100)}%` }} />
          </div>
        </div>
      </div>
      <div className="panel">
        <div className="panel-h">
          <b>Kunlik seriya</b>
          <span className="muted"><Ic name="shield" size={16} /> {state.streakFreezes}</span>
        </div>
        <WeekStrip />
      </div>
      {state.hearts < MAX_HEARTS && !state.unlimitedHearts && (
        <div className="panel">
          <div className="panel-h">
            <b>Baliqchalar</b>
            <span className="muted">{Math.ceil((msToNextHeart(state) ?? 0) / 60000)} daq.</span>
          </div>
          <div className="hearts-row">{Array.from({ length: MAX_HEARTS }, (_, i) => (i < state.hearts ? '🐟' : '▫️')).join(' ')}</div>
        </div>
      )}
      <div className="panel quests-panel">
        <QuestsCard />
      </div>
      <div className="panel tip">
        <Mascot emotion="smiling" size={96} />
        <p>
          <b>Maslahat:</b> so'zning ustiga bosing — tarjimasi va talaffuzi chiqadi.
        </p>
      </div>
    </>
  );
}

/** Seriya olovchasi: bugun dars qilingan bo'lsa — yonib, qimirlab turadi (Duolingo uslubida). */
function StreakFlame({ on }: { on: boolean }) {
  return (
    <svg className={`streak-flame ${on ? 'lit' : ''}`} viewBox="0 0 24 28" width="22" height="26" aria-hidden="true">
      <path className="sf-outer" d="M12 1.5c1.2 4.2 6.8 6.6 6.8 13.6A6.8 6.8 0 0 1 12 26a6.8 6.8 0 0 1-6.8-6.9c0-3.4 1.7-5.2 3-6.6.3 2 1.3 3.1 2.3 3.4C9.6 11 10.4 5.6 12 1.5z" />
      <path className="sf-inner" d="M12 12.5c.8 2.4 3.6 3.8 3.6 7.2A3.6 3.6 0 0 1 12 23.4a3.6 3.6 0 0 1-3.6-3.7c0-2.3 1.4-3.2 2.1-4.6.4 1 .9 1.5 1.5 1.6-.4-1.6-.4-2.9 0-4.2z" />
      {on && (
        <g className="sf-sparks">
          <circle className="s1" cx="9" cy="8" r="1" />
          <circle className="s2" cx="15" cy="6" r=".8" />
          <circle className="s3" cx="12" cy="3" r=".7" />
        </g>
      )}
    </svg>
  );
}
