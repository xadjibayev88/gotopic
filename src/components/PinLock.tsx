// «Sling» uslubidagi PIN ekrani (egasi yuborgan namuna, 2026-12-21):
//  tepada nishon-shar, pastda ikki qoziq orasidagi arqonda foydalanuvchi avatari. Har raqamda arqon pastga
//  tortiladi, shar kattalashib nurlanadi, oradagi nuqtali chiziqda yo'l ko'rinadi. To'rtinchi raqamda avatar
//  sharga «otiladi»: to'g'ri bo'lsa yashil halqa yoyiladi va profil kartasi «Tasdiqlandi» belgisi bilan chiqadi;
//  xato bo'lsa shar qizil ✕ ga aylanadi, avatar arqonga qaytib tushadi, kataklar qizaradi.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { uiMotionAllowed as motionAllowed } from '../engine/motion';
import { PIN_LENGTH } from '../engine/applock';
import { useAccount } from '../state/account';
import '../pin-sling.css';
import '../pin-apex.css';

type Stage = 'input' | 'launch' | 'error' | 'burst' | 'card';

export interface PinWho {
  name: string;
  avatar?: string | null;
  sub?: string;
}

/** Sling geometriyasi (px, 300×212 maydon ichida). */
const G = { w: 300, orbY: 38, anchorY: 118, anchorX: 16, pull: 84, ava: 60, pouch: 66 };

/** Bitta son uchun yengil prujina (rAF). Arqon, xalta va avatar hammasi shu qiymatdan hisoblanadi —
 *  shuning uchun animatsiya o'rtasida ham arqon uchlari xaltadan ajralib qolmaydi. */
function useSpring(target: number, k = 240, c = 31): number {
  const [v, setV] = useState(target);
  const st = useRef({ x: target, vel: 0, raf: 0, t: 0 });
  useEffect(() => {
    const s = st.current;
    if (!motionAllowed()) {
      s.x = target;
      s.vel = 0;
      setV(target);
      return;
    }
    cancelAnimationFrame(s.raf);
    s.t = 0;
    const step = (now: number) => {
      const dt = s.t ? Math.min(0.032, (now - s.t) / 1000) : 1 / 60;
      s.t = now;
      s.vel += (k * (target - s.x) - c * s.vel) * dt;
      s.x += s.vel * dt;
      if (Math.abs(target - s.x) < 0.05 && Math.abs(s.vel) < 0.05) {
        s.x = target;
        s.vel = 0;
        setV(target);
        return;
      }
      setV(s.x);
      s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(s.raf);
  }, [target, k, c]);
  return v;
}

function Avatar({ who }: { who?: PinWho }) {
  const [broken, setBroken] = useState(false);
  if (who?.avatar && !broken) return <img src={who.avatar} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
  if (who?.name) return <b>{who.name.trim().charAt(0).toUpperCase() || 'S'}</b>;
  return <img src="./brand/logo-badge-512.png" alt="" />;
}

export function PinPad({
  title,
  subtitle,
  successTitle = 'Tasdiqlandi',
  successNote = 'Himoyalangan',
  errorTitle = 'Mos kelmadi',
  onSubmit,
  onSuccess,
  footer,
  resetKey,
  instant = false,
  onResult,
  who,
  orb = false,
  bio,
}: {
  title: string;
  subtitle: string;
  successTitle?: string;
  successNote?: string;
  errorTitle?: string;
  /** true — to'g'ri (animatsiya va onSuccess); string — xato matni. */
  onSubmit: (pin: string) => Promise<true | string>;
  onSuccess: () => void;
  footer?: React.ReactNode;
  /** O'zgarsa — kiritish tozalanadi (masalan «takrorlang» bosqichiga o'tganda). */
  resetKey?: string | number;
  /** Oraliq qadam (masalan, yangi PIN birinchi marta): yakuniy kartasiz, otilishdan keyin darhol onSuccess. */
  instant?: boolean;
  /** Natija ma'lum bo'lganda. */
  onResult?: (ok: boolean) => void;
  /** Arqondagi avatar va yakuniy kartadagi ism. Berilmasa — hisobdagi foydalanuvchi. */
  who?: PinWho;
  /** Kirish ekrani: arqon o'rnida qulf shari, tasdiqdan keyin kartasiz darhol ochiladi. */
  orb?: boolean;
  /** Klaviaturaning chap pastidagi barmoq izi / Face ID tugmasi. */
  bio?: BioKey;
}) {
  const { me } = useAccount();
  const person: PinWho = who ?? (me.user ? { name: me.user.name, avatar: me.user.avatar, sub: me.user.email ?? 'Go Topic' } : { name: 'Go Topic', avatar: './brand/logo-badge-512.png', sub: 'Shaxsiy PIN' });
  const [pin, setPin] = useState('');
  const [stage, setStage] = useState<Stage>('input');
  const [message, setMessage] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const timers = useRef<number[]>([]);
  const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    setPin('');
    setStage('input');
    setMessage('');
    input.current?.focus();
  }, [resetKey]);

  const submit = async (value: string) => {
    const live = motionAllowed();
    setStage('launch');
    const started = Date.now();
    const res = await onSubmit(value);
    // Avatar sharga yetib borsin, keyin natija ko'rinsin.
    const wait = Math.max(0, (live ? (orb ? 160 : 460) : 0) - (Date.now() - started));
    at(wait, () => {
      onResult?.(res === true);
      if (res !== true) {
        setMessage(res);
        setStage('error');
        if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
        at(live ? 1300 : 700, () => {
          setPin('');
          setStage('input');
          input.current?.focus();
        });
        return;
      }
      if (navigator.vibrate) navigator.vibrate(12);
      if (instant) {
        onSuccess();
        return;
      }
      setStage('burst');
      if (orb) {
        at(live ? 420 : 0, onSuccess);
        return;
      }
      at(live ? 620 : 0, () => setStage('card'));
      at(live ? 2300 : 900, onSuccess);
    });
  };

  // Raqam qo'shish/o'chirish — ekrandagi klaviatura va jismoniy klaviatura uchun umumiy.
  const type = (next: string) => {
    if (stage !== 'input' && stage !== 'error') return;
    const v = next.replace(/\D/g, '').slice(0, PIN_LENGTH);
    setPin(v);
    if (stage === 'error') setStage('input');
    if (v.length > 0) setMessage('');
    if (v.length === PIN_LENGTH) void submit(v);
  };
  const press = (k: string) => {
    if (navigator.vibrate) navigator.vibrate(6);
    if (k === 'del') type(pin.slice(0, -1));
    else type(pin + k);
  };

  const done = stage === 'card';
  const busy = stage !== 'input' && stage !== 'error';
  const filled = stage === 'error' ? 0.35 : pin.length / PIN_LENGTH;
  const flying = stage === 'launch' || stage === 'burst';
  // Otilishda arqon tez qaytadi (qattiqroq prujina), oddiy kiritishda yumshoq tortiladi.
  const pull = useSpring(orb ? 0 : flying ? -14 : filled * G.pull, flying ? 520 : 240, flying ? 46 : 31);
  const cy = G.anchorY + pull; // avatar markazi (arqonda)
  const pouchY = cy + G.ava / 2 - 6;
  const fly = useSpring(!orb && flying ? 1 : 0, 300, 30);
  const avaY = cy + (G.orbY - cy) * Math.min(1, Math.max(0, fly));
  const cx = G.w / 2;
  const half = G.pouch / 2;

  if (done) {
    return (
      <div className="pin-card sling sl-done">
        <div className="sl-profile">
          <span className="sl-pava">
            <Avatar who={person} />
          </span>
          <div className="sl-pmeta">
            <b>{person.name}</b>
            {person.sub && <small>{person.sub}</small>}
          </div>
          <img className="sl-pmark" src="./brand/logo-badge-512.png" alt="" />
          <p className="sl-pnote">{successNote}</p>
        </div>
        <span className="sl-verified">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
          {successTitle}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`pin-card sling sl-${stage} ${orb ? 'orb-mode' : ''}`}
      style={{ '--fill': filled } as CSSProperties}
      onClick={() => !busy && input.current?.focus()}
    >
      <span className="pin-grabber" aria-hidden="true" />
      <h2 className="pin-title">{stage === 'error' ? errorTitle : title}</h2>
      <p className="pin-sub">{stage === 'error' ? message : message || subtitle}</p>

      <div className="sl-stage">
        <input
          ref={input}
          className="pin-input"
          value={pin}
          inputMode="none"
          autoComplete="one-time-code"
          pattern="\d*"
          maxLength={PIN_LENGTH}
          aria-label="PIN kod"
          autoFocus
          disabled={busy}
          onChange={(e) => type(e.target.value)}
        />
        {orb ? <LockOrb stage={stage} filled={pin.length} /> : <div className="sl-field" aria-hidden="true">
          <span className="sl-ring" />
          <span className="sl-orb" style={{ left: `${cx}px`, top: `${G.orbY}px` }}>
            {stage === 'error' ? (
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                <path d="M7 7l10 10M17 7L7 17" />
              </svg>
            ) : (
              <svg className="sl-ghost" viewBox="0 0 24 24" width="34" height="34" fill="currentColor">
                <circle cx="12" cy="9" r="4.2" />
                <path d="M4 21c.8-4.3 4-6.6 8-6.6s7.2 2.3 8 6.6z" />
              </svg>
            )}
          </span>
          <span className="sl-dots" style={{ left: `${cx}px`, top: `${G.orbY + 34}px`, height: `${Math.max(0, cy - G.ava / 2 - G.orbY - 40)}px` }}>
            <i />
          </span>
          <span className="sl-trail" style={{ left: `${cx}px`, top: `${G.orbY}px`, height: `${G.anchorY - G.orbY}px` }} />
          <svg className="sl-ropes" viewBox={`0 0 ${G.w} 238`} width={G.w} height="238">
            <defs>
              <linearGradient id="sl-rope-g" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#B49CFF" />
                <stop offset=".5" stopColor="#FF8FD0" />
                <stop offset="1" stopColor="#B49CFF" />
              </linearGradient>
            </defs>
            <path
              d={`M${G.anchorX} ${G.anchorY} L${cx - half + 2} ${pouchY} Q${cx} ${pouchY + 14} ${cx + half - 2} ${pouchY} L${G.w - G.anchorX} ${G.anchorY}`}
              fill="none"
              stroke="url(#sl-rope-g)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="sl-anchor" style={{ left: `${G.anchorX}px`, top: `${G.anchorY}px` }} />
          <span className="sl-anchor" style={{ left: `${G.w - G.anchorX}px`, top: `${G.anchorY}px` }} />
          <span className="sl-ava" style={{ left: `${cx}px`, top: `${avaY}px` }}>
            <Avatar who={person} />
          </span>
        </div>}
        <div className="sl-boxes" aria-hidden="true">
          {Array.from({ length: PIN_LENGTH }, (_, i) => {
            const active = stage === 'input' && i === pin.length;
            // PIN hech qachon ochiq ko'rsatilmaydi (yonidagilar ko'rmasin) — faqat nuqta.
            return (
              <span key={i} className={`sl-box ${pin[i] ? 'filled' : ''} ${active ? 'active' : ''}`} style={{ '--i': i } as CSSProperties}>
                {pin[i] ? <b>•</b> : active ? <i className="sl-caret" /> : null}
              </span>
            );
          })}
        </div>
      </div>

      <Keypad disabled={busy} canDelete={pin.length > 0} onPress={press} bio={bio} />
      <div className="pin-foot">{footer}</div>
    </div>
  );
}

interface BioKey { label: string; busy: boolean; run: () => void }

/** Qulf shari: har raqamda halqa choragi to'ladi, to'g'ri PINda qulf ochiladi. */
function LockOrb({ stage, filled }: { stage: Stage; filled: number }) {
  return (
    <div className="pa-orb" aria-hidden="true">
      <span className="pa-halo" />
      <span className="pa-orbit" />
      <svg className="pa-ring" viewBox="0 0 132 132">
        <circle cx="66" cy="66" r="61" />
        <circle cx="66" cy="66" r="61" className="fg" pathLength={100} style={{ strokeDashoffset: 100 - (stage === 'error' ? 100 : (filled / PIN_LENGTH) * 100) }} />
      </svg>
      <span className="pa-ball">
        <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path className="pa-shackle" d="M8 11V8a4 4 0 0 1 8 0v3" />
          <rect x="5" y="11" width="14" height="9.5" rx="2.6" />
          <path d="M12 14.6v2.2" />
        </svg>
      </span>
      <span className="pa-wave" />
    </div>
  );
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const;

/** Ekrandagi raqamli klaviatura: telefon klaviaturasi ochilishini kutmasdan bir bosishda kiritiladi. */
function Keypad({ onPress, disabled, canDelete, bio }: { onPress: (k: string) => void; disabled: boolean; canDelete: boolean; bio?: BioKey }) {
  const [hit, setHit] = useState<{ k: string; n: number } | null>(null);
  return (
    <div className="pin-pad" role="group" aria-label="Raqamlar">
      {KEYS.map((k, i) =>
        k === '' ? (
          bio ? (
            <button key="bio" type="button" className={`pin-key bio ${bio.busy ? 'busy' : ''}`} disabled={disabled || bio.busy} aria-label={`${bio.label} bilan ochish`} onClick={bio.run}>
              {/face/i.test(bio.label) && !/barmoq/i.test(bio.label) ? <FaceIcon size={32} /> : <FingerIcon size={34} />}
            </button>
          ) : (
            <span key={i} aria-hidden="true" />
          )
        ) : (
          <button
            key={k}
            type="button"
            className={`pin-key ${k === 'del' ? 'del' : ''} ${hit?.k === k ? 'hit' : ''}`}
            disabled={disabled || (k === 'del' && !canDelete)}
            aria-label={k === 'del' ? "O'chirish" : k}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.preventDefault(); // fokus yashirin inputdan ketmasin
              setHit((h) => ({ k, n: (h?.n ?? 0) + 1 }));
              onPress(k);
            }}
            onClick={(e) => {
              if (e.detail === 0) onPress(k); // klaviatura (Enter/Space) bilan bosilganda
            }}
          >
            {hit?.k === k && <span key={hit.n} className="pin-ripple" aria-hidden="true" />}
            {k === 'del' ? (
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z" />
                <path d="M17 9.5l-5 5M12 9.5l5 5" />
              </svg>
            ) : (
              <b>{k}</b>
            )}
          </button>
        ),
      )}
    </div>
  );
}

/** Ilova ochilganda PIN so'raydigan to'liq ekran. */
export function LockScreen({
  onUnlock,
  verify,
  onForgot,
  bio,
}: {
  onUnlock: () => void;
  verify: (pin: string) => Promise<true | string>;
  onForgot: () => void;
  /** Barmoq izi / Face ID yoqilgan bo'lsa: ochilishi bilan avtomatik so'raladi, tugma bilan qayta. */
  bio?: { label: string; run: () => Promise<true | string> };
}) {
  const [bioMsg, setBioMsg] = useState('');
  const [bioBusy, setBioBusy] = useState(false);
  const asked = useRef(false);
  const runBio = async () => {
    if (!bio || bioBusy) return;
    setBioBusy(true);
    setBioMsg('');
    const r = await bio.run();
    setBioBusy(false);
    if (r === true) {
      if (navigator.vibrate) navigator.vibrate(12);
      onUnlock();
    } else setBioMsg(r);
  };
  useEffect(() => {
    if (!bio || asked.current) return;
    asked.current = true;
    const t = window.setTimeout(() => void runBio(), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="lock-screen" role="dialog" aria-modal="true" aria-label="Ilova qulfi">
      <span className="pa-planet" aria-hidden="true" />
      <PinPad
        title="PIN kodni kiriting"
        subtitle="Go Topic shaxsiy PIN bilan himoyalangan."
        onSubmit={verify}
        onSuccess={onUnlock}
        orb
        bio={bio && { label: bio.label, busy: bioBusy, run: () => void runBio() }}
        footer={
          <>
            {bioMsg && <small className="pin-bio-msg">{bioMsg}</small>}
            <button type="button" className="pin-forgot" onClick={onForgot}>
              PINni unutdingizmi?
            </button>
          </>
        }
      />
    </div>
  );
}

export function FaceIcon({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8V6.5A2.5 2.5 0 0 1 6.500 4H8M16 4h1.500A2.500 2.500 0 0 1 20 6.500V8M20 16v1.500a2.500 2.500 0 0 1-2.500 2.500H16M8 20H6.500A2.500 2.500 0 0 1 4 17.500V16" />
      <path d="M9 9.500v1M15 9.500v1M12 9.500v3.500h-.8M9.300 15.500c1.600 1.300 3.800 1.300 5.400 0" />
    </svg>
  );
}

export function FingerIcon({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M12 11v3.5a6 6 0 0 1-1.2 3.6" />
      <path d="M8.6 9.4A3.5 3.5 0 0 1 15.5 11v2.2c0 2.2-.6 4.3-1.6 6.1" />
      <path d="M6 13.5V11a6 6 0 0 1 10.6-3.9" />
      <path d="M18 10.4c.1.5.2 1 .2 1.6v1.4c0 1.7-.3 3.3-.8 4.8" />
      <path d="M8.9 15.6c-.3 1.4-.9 2.7-1.7 3.8" />
      <path d="M4.7 8.3A8 8 0 0 1 19 6.2" />
    </svg>
  );
}

type SetupStep = 'current' | 'new' | 'confirm';

/** PIN o'rnatish / o'zgartirish / o'chirish oynasi. */
export function PinSetupSheet({
  mode,
  onClose,
  verifyCurrent,
  save,
  remove,
}: {
  mode: 'set' | 'change' | 'off';
  onClose: (changed: boolean) => void;
  verifyCurrent: (pin: string) => Promise<true | string>;
  save: (pin: string) => Promise<void>;
  remove: () => void;
}) {
  const [step, setStep] = useState<SetupStep>(mode === 'set' ? 'new' : 'current');
  const [first, setFirst] = useState('');
  const [round, setRound] = useState(0);
  const go = (s: SetupStep) => {
    setStep(s);
    setRound((r) => r + 1);
  };

  const pad =
    step === 'current' ? (
      <PinPad
        key="current"
        title="Joriy PIN kod"
        subtitle={mode === 'off' ? "PINni o'chirish uchun joriy kodni kiriting." : 'Avval joriy PIN kodni kiriting.'}
        successTitle={mode === 'off' ? "PIN o'chirildi" : 'Tasdiqlandi'}
        successNote={mode === 'off' ? 'Ilova endi PIN so‘ramaydi' : 'Himoyalangan'}
        instant={mode !== 'off'}
        onSubmit={async (pin) => {
          const r = await verifyCurrent(pin);
          if (r === true && mode === 'off') remove();
          return r;
        }}
        onSuccess={() => (mode === 'off' ? onClose(true) : go('new'))}
      />
    ) : step === 'new' ? (
      <PinPad
        key={`new-${round}`}
        title="Yangi PIN o'ylab toping"
        subtitle="4 ta raqam. Uni faqat siz bilasiz — ilova ochilganda so'raladi."
        instant
        onSubmit={async (pin) => {
          if (/^(\d)\1{3}$/.test(pin) || pin === '1234' || pin === '4321') return "Juda oson PIN — boshqasini tanlang.";
          setFirst(pin);
          return true;
        }}
        onSuccess={() => go('confirm')}
      />
    ) : (
      <PinPad
        key={`confirm-${round}`}
        title="PINni takrorlang"
        subtitle="Tasdiqlash uchun shu PINni yana bir marta kiriting."
        successTitle="PIN o'rnatildi"
        successNote="Ilova endi PIN bilan himoyalangan"
        onSubmit={async (pin) => {
          if (pin !== first) {
            window.setTimeout(() => go('new'), 900);
            return "PINlar mos kelmadi — qaytadan boshlaymiz.";
          }
          await save(pin);
          return true;
        }}
        onSuccess={() => onClose(true)}
      />
    );

  // Portal: oyna profil sozlamalari ichida chizilsa, ota blokning backdrop-filter'i position:fixed'ni
  // o'sha blokka qamab, kartani qirqib qo'yardi. body'ga chizilganda har doim to'liq ekran.
  return createPortal(
    <div className="lock-screen sheet-mode" role="dialog" aria-modal="true" aria-label="PIN sozlamasi">
      {pad}
      <button type="button" className="pin-close" onClick={() => onClose(false)}>
        Bekor qilish
      </button>
    </div>,
    document.body,
  );
}
