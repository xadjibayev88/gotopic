// Maskot foydalanuvchini kuzatadi (egasi 2026-12-19): har sahifada o'z kayfiyati, uzoq tinch qolsa uxlaydi,
// qaytib tegilsa cho'chib uyg'onadi, kerak paytda burchakdagi maskot yonida gap yozadi.
import { useEffect, useRef, useState } from 'react';
import { Pal, type PalKind } from './Pal';
import { createPortal } from 'react-dom';
import { currentMood, palMood, palSay, palHush, startPalEyes, usePal, type Mood } from './pal-store';
import { reducedMotion } from '../../engine/reduce-motion';

export type PalLine = { text: string; mood?: Mood };
type Props = {
  app: string;
  /** Sahifa (hash) → kirganda kayfiyat va kunda bir marta aytiladigan gap. */
  pages: Record<string, { mood: Mood; say?: string }>;
  /** Har daqiqada tekshiriladigan vaziyatlar: gap qaytarsa — aytiladi (bir xil gap kunda bir marta). */
  watch?: () => PalLine | null;
  hidden?: boolean;
  /** Qaysi maskot burchakda turadi. */
  kind: PalKind;
};

const today = () => new Date().toISOString().slice(0, 10);
function once(key: string): boolean {
  try {
    const k = `pal.${key}`;
    if (localStorage.getItem(k) === today()) return false;
    localStorage.setItem(k, today());
    return true;
  } catch { return false; }
}

export function PalWatcher({ app, pages, watch, hidden, kind }: Props) {
  const pal = usePal();
  const asleep = useRef(false);
  const watchRef = useRef(watch);
  watchRef.current = watch;

  useEffect(() => { startPalEyes(); }, []);
  // Yordamchini maskot ochadi — uning o'z suzuvchi tugmasi hech qachon ko'rinmaydi (maskot yashirin sahifalarda ham).
  useEffect(() => {
    document.documentElement.classList.add('pal-fly-on');
    return () => document.documentElement.classList.remove('pal-fly-on');
  }, []);

  // Sahifa almashganda: kayfiyat va (kunda bir marta) salom gapi.
  useEffect(() => {
    let t = 0;
    const onRoute = () => {
      clearTimeout(t); // tez almashtirilganda oldingi sahifaning gapi yangi sahifada chiqmasin
      palHush();
      const id = location.hash.replace('#/', '').split(/[/?]/)[0] || Object.keys(pages)[0];
      const pg = pages[id];
      if (!pg) return;
      if (pg.say && once(`${app}.page.${id}`)) t = window.setTimeout(() => palSay(pg.say!, pg.mood), 900);
      else palMood(pg.mood, 2600);
    };
    onRoute();
    // Menyu sahifani history.replaceState bilan almashtiradi — hashchange kelmaydi va eski gap yangi sahifani to'sib turardi.
    const evs = ['hashchange', 'tab:change'] as const;
    evs.forEach((e) => window.addEventListener(e, onRoute));
    return () => { clearTimeout(t); evs.forEach((e) => window.removeEventListener(e, onRoute)); };
  }, [app, pages]);

  // 40 soniya hech narsa qilinmasa — uxlaydi; tegilganda cho'chib uyg'onadi.
  useEffect(() => {
    let t = 0;
    const arm = () => {
      clearTimeout(t);
      if (asleep.current) {
        asleep.current = false;
        palMood('wakingUp', 1800);
      }
      t = window.setTimeout(() => { asleep.current = true; palMood('sleep'); }, 40_000);
    };
    arm();
    const evs = ['pointerdown', 'keydown', 'scroll'] as const;
    evs.forEach((e) => window.addEventListener(e, arm, { passive: true }));
    return () => { clearTimeout(t); evs.forEach((e) => window.removeEventListener(e, arm)); };
  }, []);

  // Vaziyatlarni kuzatish (eslatmalar, yangi signallar va h.k.).
  useEffect(() => {
    const check = () => {
      if (document.hidden) return;
      const line = watchRef.current?.();
      if (line && once(`${app}.say.${line.text}`)) palSay(line.text, line.mood ?? 'curious', 6500);
    };
    const first = window.setTimeout(check, 6000);
    const t = window.setInterval(check, 60_000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [app]);

  return hidden ? null : <PalDock kind={kind} say={pal.say} sayId={pal.sayId} />;
}

const SIZE = 60;
/** Ustini yopadigan oynalar: maskot shu paytda yashirinadi. */
const COVERS = '.zy-card, .cb, .in, .modal-back, .rw, .st-word';
const FACES: Mood[] = ['smiling', 'curious', 'winking', 'greeting', 'thumbsUp', 'stretching'];

/** Maskot bitta joyda — o'ng pastda, menyu ustida turadi (oldin ekran bo'ylab uchib, matn va tugmalarni to'sardi).
 *  Gapi yonidagi pufakda chiqadi; bosilsa — yordamchi ochiladi. Pastga aylantirilganda chetga chekinadi. */
function PalDock({ kind, say, sayId }: { kind: PalKind; say: string | null; sayId: number }) {
  const still = reducedMotion();
  const [covered, setCovered] = useState(false);
  const [away, setAway] = useState(false);

  // Oynalar body yoki #root ichida ochiladi: 400 ms'lik so'rov o'rniga faqat DOM o'zgarganda (kadrga bir marta) tekshiramiz.
  useEffect(() => {
    let raf = 0;
    const check = () => { raf = 0; setCovered(!!document.querySelector(COVERS)); };
    const mo = new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(check); });
    mo.observe(document.body, { childList: true, subtree: true });
    check();
    return () => { mo.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  // Pastga o'qiyotganda xalaqit bermaydi, tepaga qaytilganda ko'rinadi. Gap bo'lsa — pufak yopiladi.
  useEffect(() => {
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 24) return;
      setAway(y > last && y > 120);
      last = y;
      palHush();
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => { if (say) setAway(false); }, [say, sayId]);

  // Vaqti-vaqti bilan yuz ifodasi o'zgaradi — joyidan siljimaydi.
  useEffect(() => {
    if (still) return;
    const id = window.setInterval(() => {
      if (!document.hidden && currentMood() === 'idle') palMood(FACES[Math.floor(Math.random() * FACES.length)], 2200);
    }, 14_000);
    return () => clearInterval(id);
  }, [still]);

  const open = () => { palHush(); (document.querySelector('.zy-launch') as HTMLElement | null)?.click(); };
  return createPortal(
    <div className={`gt-pal ${covered ? 'covered' : ''} ${away ? 'away' : ''}`}>
      {say && <button key={sayId} type="button" className="gt-pal-say" onClick={open}>{say}</button>}
      <button type="button" className="gt-pal-btn" onClick={open} aria-label="Yordamchini ochish">
        <Pal kind={kind} size={SIZE} />
      </button>
    </div>,
    document.body,
  );
}
