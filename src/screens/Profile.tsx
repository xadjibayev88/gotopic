import { Art3D } from '../nx/Art3D';
import { Item3D } from '../components/Item3D';
import { currentLang, dateLang, LANG_EVENT, LANGUAGES, type Lang } from '../i18n';
import { LevelMap } from '../components/LevelMap';
import { YearCard } from '../components/YearStory';
import { VideoShelf } from '../components/VideoShelf';
import { openAssistant } from '../components/GoTopicAssistant';
import { Ic } from '../components/Icons';
import { HoldButton } from '../components/Micro';
import { chooseLanguage } from '../i18n/choose';
import { Wardrobe } from '../components/Wardrobe';
import { StreakSheet } from '../components/StreakSheet';
import { ReviewForm } from '../components/SocialProof';
import { FingerIcon, PinSetupSheet } from '../components/PinLock';
import { bioAvailable, bioEnabled, bioLabel, disableBio, enableBio } from '../engine/biometric';
import { Folder } from '../components/Folder';
import { clearPin, hasPin, setPin, verifyPin } from '../engine/applock';
import { SkinToggle } from '../ui/SkinToggle';
import { useEffect, useState } from 'react';
import { ACHIEVEMENTS, clubTier, LEAGUES, xpLevel } from '../engine/game';
import { addDays, dayKey } from '../engine/time';
import { useStore } from '../state/store';
import { WeekStrip } from './Result';
import { AccountCard } from '../components/AccountCard';
import { Avatar, ProfileEditor } from '../components/Avatar';
import { useAccount } from '../state/account';
import { Bar, Chevron } from '../components/gt';
import { MotionSetting } from '../components/MotionSetting';
import { ReminderSetting } from '../components/ReminderSetting';

export function Profile({ onManageAiConsent }: { onManageAiConsent: () => void }) {
  const { state, update, reset } = useStore();
  const [streakOpen, setStreakOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [accOpen, setAccOpen] = useState(false);
  const { me, premium, rename } = useAccount();
  const level = xpLevel(state.xp);
  const words = Object.keys(state.words).length;
  const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const c = new Date(state.createdAt);
  // Sana ilova tilida: o'zbekcha — qo'lda, boshqalar — brauzer Intl formati.
  const since = currentLang() === 'uz' ? `${c.getFullYear()}-yil ${MONTHS[c.getMonth()]}` : new Intl.DateTimeFormat(dateLang(), { year: 'numeric', month: 'long' }).format(c);
  const sinceLabel = currentLang() === 'uz' ? `${since}dan beri` : `${since} dan beri`;

  // So'nggi 14 kun XP grafigi
  const today = dayKey();
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const max = Math.max(state.dailyGoal, ...days.map((d) => state.xpByDay[d] ?? 0));
  const weekXp = state.league.weeklyXp; // dushanbadan beri (turnir haftasi bilan bir xil)

  return (
    <div className="page gt-page gt-stagger">
      {/* Profil kartasi: markazda avatar va ism, ostida ligasi; hisob ma'lumotlari shu kartada ochiladi */}
      <section className={`gt-night gt-me ${accOpen ? 'acc-open' : ''}`}>
        <button type="button" className="gt-me-ava" onClick={() => setEditing(true)} aria-label="Profilni tahrirlash">
          <Avatar value={state.avatar} size={96} club={clubTier(state)} />
          <span>
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z" /></svg>
          </span>
        </button>
        <button type="button" className={`gt-me-name ${state.name ? '' : 'empty'}`} onClick={() => setEditing(true)}>
          {state.name ? <span data-no-i18n>{state.name}</span> : 'Ismingiz'}
        </button>
        <p>{sinceLabel}</p>
        <div className="gt-me-level">
          <span><b>{`Hori darajasi: ${level.level}`}</b><small data-no-i18n>{state.xp - level.from}/{level.to - level.from} XP</small></span>
          <Bar value={level.progress} tone="gold" />
        </div>
        <div className="gt-me-chips">
          {premium && <span className="gt-pill gold"><Ic name="crown" size={14} /> SUPER</span>}
          <span className="gt-pill"><Ic name="trophy" size={14} /> {`${LEAGUES[state.league.tier].name} liga`}</span>
        </div>
        <div className="pf-acc" {...(accOpen ? {} : { inert: '' })}>
          <div className="pf-acc-inner">
            <AccountCard onManageAiConsent={onManageAiConsent} />
          </div>
        </div>
        <button type="button" className={`gt-me-acc ${accOpen ? 'on' : ''}`} aria-expanded={accOpen} onClick={() => setAccOpen((v) => !v)}>
          Hisob ma'lumotlari <Chevron />
        </button>
      </section>

      {streakOpen && <StreakSheet onClose={() => setStreakOpen(false)} />}
      {editing && <ProfileEditor name={state.name} value={state.avatar} googlePhoto={me.user?.avatar} onRename={rename} onPick={(v) => update((s) => ({ ...s, avatar: v }))} onClose={() => setEditing(false)} />}

      {me.admin && (
        <a className="gt-btn soft admin-link" href="#/admin">
          Admin: to'lov cheklari
        </a>
      )}

      <h2 className="gt-h2">Hori liboslari</h2>
      <Wardrobe />

      <YearCard />
      <h2 className="gt-h2 with-art">Statistika <Art3D kind="candles" size={76} /></h2>
      <div className="gt-bento">
        <button type="button" className="gt-card streak" onClick={() => setStreakOpen(true)}>
          <span className="gt-ico gold"><Item3D name={state.streak > 0 ? 'flame' : 'flame-off'} size={54} /></span>
          <b>{state.streak}</b>
          <small>Kunlik seriya</small>
          <em>{`Eng uzuni — ${state.longestStreak}`}</em>
        </button>
        <div className="gt-card">
          <span className="gt-ico gold"><Item3D name="star" size={40} /></span>
          <b>{state.xp}</b>
          <small>Jami XP</small>
        </div>
        <div className="gt-card">
          <span className="gt-ico"><Item3D name="book" size={40} /></span>
          <b>{words}</b>
          <small>O'rganilgan so'z</small>
        </div>
        <div className="gt-card">
          <span className="gt-ico pink"><Item3D name="medal" size={40} /></span>
          <b>{state.perfectLessons}</b>
          <small>Xatosiz dars</small>
        </div>
        <div className="gt-card">
          <span className="gt-ico"><Item3D name="check" size={40} /></span>
          <b>{state.lessonsCompleted}</b>
          <small>Tugatilgan dars</small>
        </div>
      </div>

      <h2 className="gt-h2">Shu hafta</h2>
      <section className="gt-card gt-week">
        <div className="gt-row-between">
          <span className="gt-week-xp"><b>{weekXp}</b> XP <small>bu hafta</small></span>
          <span className="gt-note">{`Kunlik maqsad: ${state.dailyGoal} XP`}</span>
        </div>
        <WeekStrip />
        <div className="gt-chart" role="img" aria-label="So'nggi 14 kunlik XP">
          <div className="gt-chart-bars">
            <span className="gt-chart-goal" style={{ bottom: `${(state.dailyGoal / max) * 100}%` }} />
            {days.map((d) => {
              const v = state.xpByDay[d] ?? 0;
              return (
                <span key={d} title={`${d}: ${v} XP`}>
                  <i className={v >= state.dailyGoal ? 'goal' : ''} style={{ height: `${Math.max(v ? 6 : 3, (v / max) * 100)}%` }} />
                </span>
              );
            })}
          </div>
          <div className="gt-chart-days">
            {days.map((d) => (
              <small key={d} className={d === today ? 'on' : ''}>{Number(d.slice(8))}</small>
            ))}
          </div>
        </div>
      </section>
      <LevelMap onPractice={() => { location.hash = '#/practice'; }} />

      <Folder
        className="ach-folder"
        icon={<Item3D name="trophy" size={42} />}
        title="Yutuqlar"
        summary={`${ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length} / ${ACHIEVEMENTS.length} ochilgan`}
      >
        {ACHIEVEMENTS.map((a) => {
          const p = Math.min(a.goal, a.progress(state));
          const done = !!state.achievements[a.id];
          return (
            <div key={a.id} className={`ach ${done ? 'done' : ''}`}>
              <div className="ach-icon">{a.icon}</div>
              <div className="ach-body">
                <b>{a.title}</b>
                <small>{a.desc}</small>
                <div className="ach-bar">
                  <i style={{ width: `${(p / a.goal) * 100}%` }} />
                </div>
              </div>
              <span className="ach-count">
                {p}/{a.goal}
              </span>
            </div>
          );
        })}
      </Folder>

      <div className="set-folders">
        <Folder className="set-all" icon={<Ic name="gear" size={22} />} title="Sozlamalar" summary="Til, ko'rinish, eslatma va PIN">
          <div className="settings">
            <LanguageSetting />
            <ThemeSetting />
            <SoundSetting />
            <MotionSetting />
            <ReminderSetting />
            <PinSetting />
          </div>
        </Folder>
        <Folder className="set-all" icon={<Ic name="star" size={22} />} title="Fikringiz" summary="Ilovaga baho va izoh">
          <div className="rv-profile"><ReviewForm /></div>
        </Folder>
      </div>

      <VideoShelf title="Ilova haqida videolar" />
      <button type="button" className="gt-btn soft lg about-link" onClick={openAssistant}><Ic name="help" size={18} /> Ilova bo'yicha yordam</button>
      <a className="gt-btn soft lg about-link" href="#/about">
        <Ic name="info" size={18} /> Biz haqimizda · ijtimoiy tarmoqlar · ulashish
      </a>
      <p className="legal-links">
        <a href="./privacy.html" target="_blank" rel="noreferrer">Maxfiylik siyosati</a> · <a href="./terms.html" target="_blank" rel="noreferrer">Foydalanish shartlari</a>
      </p>
      <div className="reset-zone">
        <HoldButton holdingLabel="O'chirilmoqda — qo'yib yubormang…" ms={1600} onDone={reset}>
          Progressni o'chirish — bosib turing
        </HoldButton>
        <small className="muted">Ball, seriya, so'zlar va yutuqlar qaytarib bo'lmaydigan tarzda o'chadi.</small>
      </div>
    </div>
  );
}

/** Ilova (interfeys) tili — 12 til. Tanlansa sahifa darhol shu tilga o'tadi. */
function LanguageSetting() {
  const [lang, setL] = useState<Lang>(() => currentLang());
  useEffect(() => {
    const on = (e: Event) => setL((e as CustomEvent<Lang>).detail);
    window.addEventListener(LANG_EVENT, on);
    return () => window.removeEventListener(LANG_EVENT, on);
  }, []);
  const cur = LANGUAGES.find((l) => l.id === lang) ?? LANGUAGES[0];
  return (
    <Folder className="setting-folder lang-folder" icon={<Ic name="globe" size={22} />} title="Ilova tili" summary={<span data-no-i18n>{cur.flag} {cur.name}</span>}>
      {LANGUAGES.map((l) => (
        <button key={l.id} type="button" role="radio" aria-checked={lang === l.id} className={`lang-chip ${lang === l.id ? 'on' : ''}`} onClick={() => void chooseLanguage(l.id)} data-no-i18n>
          <span className="lang-flag">{l.flag}</span>
          <b>{l.name}</b>
          {lang === l.id && <span className="lang-tick">✓</span>}
        </button>
      ))}
    </Folder>
  );
}

/** Kun va tun: quyosh → tutilish → yarim oy (ui/SkinToggle.tsx). Bosiladi yoki barmoq bilan suriladi. */
function ThemeSetting() {
  return (
    <div className="setting theme-setting">
      <span><Ic name="palette" size={18} /> Ko'rinish</span>
      <SkinToggle />
    </div>
  );
}

function SoundSetting() {
  const { state, update } = useStore();
  const on = state.settings.sound;
  return (
    <label className="setting">
      <span><Ic name={on ? 'speaker' : 'mute'} size={18} /> Ovoz effektlari</span>
      <input type="checkbox" checked={on} onChange={() => update((s) => ({ ...s, settings: { ...s.settings, sound: !on } }))} />
    </label>
  );
}

const APP_NAME = 'Go Topic';

/** Shaxsiy PIN: qo'yilsa, ilova ochilganda «OTP» uslubidagi qulf ekrani PIN so'raydi. */
function PinSetting() {
  const [on, setOn] = useState(hasPin);
  const [sheet, setSheet] = useState<null | 'set' | 'change' | 'off'>(null);
  const verifyCurrent = async (pin: string): Promise<true | string> => {
    const r = await verifyPin(pin);
    return r.ok ? true : r.waitMs ? `Juda ko'p urinish. ${Math.ceil(r.waitMs / 1000)} soniya kuting.` : "Noto'g'ri PIN.";
  };
  return (
    <>
    <div className="setting pin-setting">
      <span>
        <Ic name="lock" size={18} /> Kirish paroli (PIN)
        <br />
        <small className="muted">{on ? 'Yoqilgan — ilova ochilganda PIN so‘raladi.' : 'O‘chiq. Shaxsiy 4 xonali PIN qo‘ying.'}</small>
      </span>
      {on ? (
        <span className="pin-actions">
          <button type="button" className="gt-btn soft sm" onClick={() => setSheet('change')}>O'zgartirish</button>
          <button type="button" className="gt-btn text sm" onClick={() => setSheet('off')}>O'chirish</button>
        </span>
      ) : (
        <button type="button" className="gt-btn main sm" onClick={() => setSheet('set')}>PIN qo'yish</button>
      )}
      {sheet && (
        <PinSetupSheet
          mode={sheet}
          verifyCurrent={verifyCurrent}
          save={setPin}
          remove={() => {
            clearPin();
            disableBio();
          }}
          onClose={() => {
            setSheet(null);
            setOn(hasPin());
          }}
        />
      )}
    </div>
    {on && <BioSetting />}
    </>
  );
}

/** Barmoq izi / Face ID: PIN yoqilgan bo'lsa, qulfni bir tegishda ochish (PIN zaxira bo'lib qoladi). */
function BioSetting() {
  const [can, setCan] = useState<boolean | null>(null);
  const [bio, setBio] = useState(bioEnabled);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    void bioAvailable().then(setCan);
  }, []);
  if (can === null) return null;
  const label = bioLabel();
  const toggle = async () => {
    setMsg('');
    if (bio) {
      disableBio();
      setBio(false);
      return;
    }
    const r = await enableBio(APP_NAME);
    if (r === true) setBio(true);
    else setMsg(r);
  };
  return (
    <div className="setting pin-setting">
      <span>
        <FingerIcon size={18} /> {`${label} bilan ochish`}
        <br />
        <small className="muted">{msg || (!can ? 'Bu qurilma yoki brauzer barmoq izi / Face ID ni qo‘llamaydi.' : bio ? 'Yoqilgan — ilova ochilganda bir tegishda ochiladi.' : 'PIN o‘rniga barmoq izi yoki yuz bilan oching.')}</small>
      </span>
      {(can || bio) && (
        <button type="button" className={`gt-btn sm ${bio ? 'text' : 'main'}`} onClick={() => void toggle()}>
          {bio ? "O'chirish" : 'Yoqish'}
        </button>
      )}
    </div>
  );
}
