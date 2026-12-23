// Liboslar: bosh kiyim, sharf, medal — alohida shaffof qatlam. Har klipning har kadri uchun modeldan olingan joylashuv (affin) bor,
// shuning uchun kiyim salomda ham, sakrashda ham, uyquda ham boshda turadi. Fayllar tools/hori3d-v2 (hat.py, dress.py) da yasaladi.
// Faqat kiyilgan libosning fayli yuklanadi.
import { useEffect, useState } from 'react';
import type { Look } from '../hori/outfits';

const IMG = import.meta.glob('./dress/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const MAP = import.meta.glob('./dress/*.json', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
/** r — atlasdagi joyi, o — kadrdagi joyi, m — har kadr uchun [a, b, tx, c, d, ty]. */
type Layer = { r: [number, number, number, number]; o: [number, number]; m: [number, number, number, number, number, number][];
  /** Har kadrda shu buyum oldida turgan panja yoki yulduz siluetlari [x, y, x, y…]: sharf ularning ortidan o'tadi. */ c?: number[][][] };
export type Dress = { img: ImageBitmap | HTMLImageElement; scale: number; clips: Record<string, Layer[]> };
export type DressName = Exclude<Look, 'default'>;

const SCALE = 1.5;
const ready = new Map<string, Dress>(), wait = new Map<string, Promise<Dress | null>>();
export function loadDress(o: DressName): Promise<Dress | null> {
  let p = wait.get(o);
  if (!p) {
    const img = new Image();
    img.src = IMG[`./dress/${o}.webp`];
    p = Promise.all([img.decode(), fetch(MAP[`./dress/${o}.json`]).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Dress['clips']>; })])
      .then(([, clips]) => { const d = { img, scale: SCALE, clips }; ready.set(o, d); return d; })
      .catch(() => { wait.delete(o); return null; });
    wait.set(o, p);
  }
  return p;
}
/** Kiyim tayyor bo'lguncha `undefined`: Hori shu paytda to'liq kiyingan afishada turadi, yalang'och kadr ko'rinmaydi. */
export function useDress(o: DressName | null): Dress | null | undefined {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!o || ready.has(o)) return;
    let on = true;
    void loadDress(o).then(() => on && tick((n) => n + 1));
    return () => { on = false; };
  }, [o]);
  return o ? ready.get(o) : null;
}
/** Kiyingan holatning tayyor rasmi (klip nomi bo'yicha). */
export const dressPoster = (o: DressName, clip: string): string | undefined => IMG[`./dress/${o}_${clip}.webp`];
