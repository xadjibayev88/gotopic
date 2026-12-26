// Maskot foydalanuvchini kuzatadi (egasi 2026-12-19): har sahifada o'z kayfiyati, uzoq tinch qolsa uxlaydi,
// qaytib tegilsa cho'chib uyg'onadi, kerak paytda burchakdagi maskot yonida gap yozadi.
import { useEffect, useRef, useState } from 'react';
import { Pal, type PalKind } from './Pal';
import { createPortal } from 'react-dom';
import { openAssistant } from '../GoTopicAssistant';
import { palMood, palSay, palHush, startPalEyes, usePal, type Mood } from './pal-store';
import { mascot } from '../../mascot/controller';
import type { MascotEvent } from '../../mascot/events';

export type PalLine = { text: string; mood?: Mood };
type Props = {
  app: string;
  /** Sahifa (hash) → kirgandagi reaksiya, sahifaning turg'un holati va kunda bir marta aytiladigan gap. */
  pages: Record<string, { mood: Mood; say?: string; rest?: MascotEvent }>;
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
      mascot.emit(pg?.rest ?? 'browse', { quiet: true });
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

  // 40 soniya hech narsa qilinmasa — uxlaydi; tegilganda uyg'onib salom beradi.
  useEffect(() => {
    let t = 0;
    let before = mascot.current();
    const arm = () => {
      clearTimeout(t);
      if (asleep.current) {
        asleep.current = false;
        mascot.setContext(before);
        mascot.emit('returned');
      }
      t = window.setTimeout(() => { asleep.current = true; before = mascot.current(); mascot.emit('inactive'); }, 40_000);
    };
    arm();
    const evs = ['pointerdown', 'keydown', 'scroll'] as const;
    evs.forEach((e) => window.addEventListener(e, arm, { passive: true }));
    return () => { clearTimeout(t); evs.forEach((e) => window.removeEventListener(e, arm)); };
  }, []);

  // Vaziyatlarni kuzatish (eslatmalar, yangi signallar va h.k.).
  const home = Object.keys(pages)[0];
  useEffect(() => {
    const check = () => {
      // Eslatma faqat bosh sahifada va Hori band bo'lmaganda: mashq yoki o'yin o'rtasida xalaqit bermaydi.
      const id = location.hash.replace('#/', '').split(/[/?]/)[0] || home;
      const now = mascot.get();
      if (document.hidden || id !== home || now.reacting || now.say) return;
      const line = watchRef.current?.();
      if (line && once(`${app}.say.${line.text}`)) palSay(line.text, line.mood ?? 'curious', 6500);
    };
    const first = window.setTimeout(check, 6000);
    const t = window.setInterval(check, 60_000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [app, home]);

  return hidden ? null : <PalDock kind={kind} />;
}

const SIZE = 72;
/** Ustini yopadigan oynalar: maskot shu paytda yashirinadi. */
const COVERS = '.cb, .in, .modal-back, .rw, .st-word';

/** Maskot bitta joyda — o'ng pastda, menyu ustida turadi (oldin ekran bo'ylab uchib, matn va tugmalarni to'sardi).
 *  Gapi yonidagi pufakda chiqadi (pufak bosishlarni to'smaydi); Hori bosilsa — yordamchi ochiladi. Pastga aylantirilganda chetga chekinadi. */
function PalDock({ kind }: { kind: PalKind }) {
  const { say, sayId } = usePal();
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

  // Ostida tugma yoki havola qolsa — menyu ortiga cho'kadi, faqat boshi ko'rinadi. Tekshiruv faqat sahifa almashganda va aylantirish to'xtaganda.
  const box = useRef<HTMLDivElement>(null);
  const [tuck, setTuck] = useState(false);
  useEffect(() => {
    let t = 0;
    const look = () => {
      const x = innerWidth - SIZE * 0.62, dock = document.querySelector('.gt-dock-pill, .gt-dock')?.getBoundingClientRect().top ?? innerHeight;
      const hit = [0.25, 0.6, 0.9].some((k) => [-0.3, 0, 0.3].some((dx) => document.elementsFromPoint(x + dx * SIZE, dock - SIZE * k)
        .some((e) => !box.current?.contains(e) && e.closest('.content')?.contains(e.closest('button, a, input, select, [role=tab]') ?? null))));
      setTuck(hit);
    };
    const later = (ms: number) => () => { clearTimeout(t); t = window.setTimeout(look, ms); };
    const route = later(900), scrolled = later(180);
    route();
    const evs = ['hashchange', 'tab:change', 'resize'] as const;
    evs.forEach((e) => window.addEventListener(e, route));
    window.addEventListener('scroll', scrolled, { passive: true });
    document.addEventListener('click', route, { passive: true });
    return () => { clearTimeout(t); evs.forEach((e) => window.removeEventListener(e, route)); window.removeEventListener('scroll', scrolled); document.removeEventListener('click', route); };
  }, []);

  const open = () => { palHush(); openAssistant(); };
  return createPortal(
    <div ref={box} className={`gt-pal ${covered ? 'covered' : ''} ${away ? 'away' : ''} ${tuck && !say ? 'tuck' : ''}`}>
      <button type="button" className="gt-pal-btn" onClick={open} aria-label="Yordamchini ochish">
        <Pal kind={kind} size={SIZE} talks="left" />
      </button>
    </div>,
    document.body,
  );
}
