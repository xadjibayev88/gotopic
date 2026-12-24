// Liboslar: bosh kiyim, sharf, medal — alohida shaffof qatlam. Har klipning har kadri uchun modeldan olingan joylashuv (affin) bor,
// shuning uchun kiyim salomda ham, sakrashda ham, uyquda ham boshda turadi. Fayllar tools/hori3d-v2 (hat.py, dress.py) da yasaladi.
// Faqat kiyilgan libosning fayli yuklanadi.
import { useEffect, useState } from 'react';
import type { Look } from '../hori/outfits';

const IMG = import.meta.glob('./dress/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const MAP = import.meta.glob('./dress/*.json', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
/** r — atlasdagi joyi, o — kadrdagi joyi, m — har kadr uchun [a, b, tx, c, d, ty]. */
type Layer = { r: [number, number, number, number]; o: [number, number]; m: [number, number, number, number, number, number][];
  /** Qaysi varaqdan chiziladi (loadDress qo'yadi). */ img?: HTMLImageElement;
  /** Har kadrda shu buyum oldida turgan panja yoki yulduz siluetlari [x, y, x, y…]: sharf ularning ortidan o'tadi. */ c?: number[][][] };
export type Dress = { scale: number; clips: Record<string, Layer[]> };
export type DressName = Exclude<Look, 'default'>;

const SCALE = 1.5;
const ready = new Map<string, Dress>(), wait = new Map<string, Promise<Dress | null>>(), sheets = new Map<string, Promise<Dress['clips']>>();
function sheet(name: string): Promise<Dress['clips']> {
  let p = sheets.get(name);
  if (!p) {
    const img = new Image();
    img.src = IMG[`./dress/${name}.webp`];
    p = Promise.all([fetch(MAP[`./dress/${name}.json`]).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Dress['clips']>; }), img.decode()])
      .then(([clips]) => { for (const l of Object.values(clips).flat()) l.img = img; return clips; });
    p.catch(() => sheets.delete(name));
    sheets.set(name, p);
  }
  return p;
}
const keyOf = (o: DressName, talk: boolean) => (talk ? `${o}.mood` : o);
/** `talk` — suhbatdagi tuyg'u kliplari (`talkHappy`…) ham kerak: ular alohida varaqda, boshqa sahifalarda yuklanmaydi. */
export function loadDress(o: DressName, talk = false): Promise<Dress | null> {
  const key = keyOf(o, talk);
  let p = wait.get(key);
  if (!p) {
    p = Promise.all([sheet(o), ...(talk ? [sheet(key)] : [])])
      .then((all) => { const d: Dress = { scale: SCALE, clips: Object.assign({}, ...all) as Dress['clips'] }; ready.set(key, d); return d; })
      .catch(() => { wait.delete(key); return null; });
    wait.set(key, p);
  }
  return p;
}
/** Kiyim tayyor bo'lguncha `undefined`: Hori shu paytda to'liq kiyingan afishada turadi, yalang'och kadr ko'rinmaydi. */
export function useDress(o: DressName | null, talk = false): Dress | null | undefined {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!o || ready.has(keyOf(o, talk))) return;
    let on = true;
    void loadDress(o, talk).then(() => on && tick((n) => n + 1));
    return () => { on = false; };
  }, [o, talk]);
  return o ? ready.get(keyOf(o, talk)) : null;
}
/** Kiyingan holatning tayyor rasmi (klip nomi bo'yicha). */
export const dressPoster = (o: DressName, clip: string): string | undefined => IMG[`./dress/${o}_${clip}.webp`];
