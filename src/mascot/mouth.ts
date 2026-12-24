// Og'iz qatlami: gapirish kliplarida og'iz yopiq chizilgan, ochiq shakllar shu qatlamdan ustiga tushadi — ovoz qancha baland va
// qaysi tovush bo'lsa, og'iz ham shunday. Fayllar tools/hori3d-v2/mouth.py da shu modelning o'zidan yasaladi.
import { voiceLevel, type MouthShape } from '../engine/voice/level';

const IMG = import.meta.glob('./mouth/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const MAP = import.meta.glob('./mouth/*.json', { eager: true, import: 'default' }) as Record<string, MouthMap>;
type MouthMap = {
  /** Bitta shaklning atlasdagi o'lchami va klip kadridagi joyi (480×540), atlas zichligi. */
  w: number; h: number; o: [number, number]; s: number;
  /** Afisha qaysi kadrdan olingan. */
  p: number;
  /** Har kadr uchun [a, b, tx, c, d, ty]: og'iz bosh bilan birga yuradi. */
  m: [number, number, number, number, number, number][];
};
export type Mouth = MouthMap & { img: HTMLImageElement };

/** Atlasdagi tartib. */
const ORDER = ['a1', 'a2', 'a3', 'a4', 'o1', 'o2', 'e1'];
export const MOUTH_NONE = -1;
/** Balandlik va shakl → atlasdagi o'rin (−1 — og'iz yopiq). */
export function mouthFrame(level: number, shape: MouthShape): number {
  if (level < 0.07) return MOUTH_NONE;
  if (shape === 'o') return ORDER.indexOf(level < 0.45 ? 'o1' : 'o2');
  if (shape === 'e' && level < 0.62) return ORDER.indexOf('e1');
  return level < 0.22 ? 0 : level < 0.42 ? 1 : level < 0.68 ? 2 : 3;
}
export const mouthNow = () => mouthFrame(voiceLevel.out(), voiceLevel.shape());

const ready = new Map<string, Mouth>(), wait = new Map<string, Promise<Mouth | null>>();
export const hasMouth = (clip: string) => `./mouth/${clip}.json` in MAP;
export const mouthOf = (clip: string) => ready.get(clip);
export function loadMouth(clip: string): Promise<Mouth | null> {
  if (!hasMouth(clip)) return Promise.resolve(null);
  let p = wait.get(clip);
  if (!p) {
    const img = new Image();
    img.src = IMG[`./mouth/${clip}.webp`];
    p = img.decode().then(() => { const m = { ...MAP[`./mouth/${clip}.json`], img }; ready.set(clip, m); return m; }).catch(() => { wait.delete(clip); return null; });
    wait.set(clip, p);
  }
  return p;
}
/** Og'izni klipning `k`-kadriga mos joyga chizadi. */
export function drawMouth(ctx: CanvasRenderingContext2D, d: Mouth, i: number, k: number) {
  if (i === MOUTH_NONE) return;
  const z = ctx.canvas.width / 480, [a, b, tx, c, e, ty] = d.m[Math.min(k, d.m.length - 1)];
  ctx.save();
  ctx.setTransform(a * z, c * z, b * z, e * z, tx * z, ty * z);
  ctx.drawImage(d.img, i * d.w, 0, d.w, d.h, d.o[0], d.o[1], d.w / d.s, d.h / d.s);
  ctx.restore();
}
