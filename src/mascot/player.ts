// Klip o'ynatuvchi. Har klip — bitta kichik video: chap yarmi rang, o'ng yarmi shaffoflik (H.264/VP9 da alfa kanal yo'q yoki iPhone'da ishlamaydi).
// Butun ilova uchun BITTA WebGL kontekst: yangi kadr bir marta yig'iladi va shu klipni ko'rsatayotgan hamma Hori'ga nusxalanadi.
// Ko'rinmayotgan Hori chizilmaydi, hech kim ko'rmayotgan video to'xtaydi.
import META from './clips/meta.json';
import type { Dress } from './dress';
import { drawMouth, loadMouth, mouthNow, mouthOf } from './mouth';

const MP4 = import.meta.glob('./clips/*.mp4', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const WEBM = import.meta.glob('./clips/*.webm', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const POSTER = import.meta.glob('./clips/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export type ClipMeta = { n: number; fps: number; foot: number; cx: number; w: number; lift: number[] };
export const clipMeta = (c: string): ClipMeta => (META as Record<string, ClipMeta>)[c] ?? (META as Record<string, ClipMeta>).idle;
export const posterUrl = (c: string) => POSTER[`./clips/${c}.webp`] ?? POSTER['./clips/idle.webp'];
export const hasClip = (c: string) => `./clips/${c}.webp` in POSTER;

const W = 480, H = 540;
/** Kadrni yig'ish o'rtacha shundan (ms) uzoq cho'zilsa — kuchsiz GPU: har ikkinchi kadr chiziladi. */
const SLOW_MS = 14;
/** Xotirada tayyor turadigan, hozir ishlatilmayotgan videolar soni. */
const KEEP = 4;

export type Tint = [number, number, number] | null;
export type View = {
  ctx: CanvasRenderingContext2D; clip: Clip | null; want: string; visible: boolean; tint: Tint;
  /** Libos: bosh va bo'yindagi buyumlar har kadrda bosh bilan birga yuradi. */
  dress: Dress | null;
  /** Og'zi ovozga qarab ochiladi (suhbatdagi katta Hori). */
  lips?: boolean;
  /** Tinglayapti: klip bir marta aylanadi, dam oladi va yana — yuzi tuyg'uda qoladi, lekin to'xtovsiz qimirlamaydi. */
  quiet?: boolean;
  /** Har yangi kadrda: oyoq yerdan qancha ko'tarilgani (soya uchun). */
  onFrame?: (lift: number) => void; onSwap?: (clip: string) => void;
};
type Clip = { name: string; v: HTMLVideoElement; ready: Promise<boolean>; views: Set<View>; fresh: boolean; skip: boolean; used: number; last: number; /** Ekrandagi kadr vaqti. */ at: number; /** Tinch holatning ikki aylanishi orasidagi dam. */ rest: number; /** Oxirgi chizilgan og'iz shakli. */ lip: number };

const clips = new Map<string, Clip>();
const views = new Set<View>();
const blocked = new Set<() => void>();
export const stats = { frames: 0, ms: 0, views: 0, clips: 0 };

/** `hero` — ekrandagi yagona katta Hori (suhbat): kuchsiz telefonda ham sinab ko'riladi, ulgurmasa afishaga qaytadi. */
export function canPlay(hero = false): boolean {
  if (typeof document === 'undefined') return false;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (c?.saveData || c?.effectiveType === 'slow-2g' || c?.effectiveType === '2g') return false;
  if (document.documentElement.classList.contains('weak') && (!hero || tooSlow)) return false;
  return !!gpu();
}

/** Kuchsiz telefonda katta Hori ham og'irlik qilsa: shu ilova ochiq turguncha qayta urinilmaydi. */
let tooSlow = false;
const DROP_MS = 34, DROP_AFTER = 24;

// ---------- yig'uvchi (WebGL)
type Gpu = { gl: WebGLRenderingContext; cv: HTMLCanvasElement; tint: WebGLUniformLocation | null };
let g: Gpu | null | undefined;
const VS = 'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
// Rang oldindan shaffoflikka ko'paytirilgan. tint — libos: faqat to'yingan binafsha (kofta) bo'yaladi, yorug'lik va soyasi saqlanadi.
const FS = `precision mediump float;varying vec2 u;uniform sampler2D t;uniform vec4 k;
void main(){vec3 c=texture2D(t,vec2(u.x*.498+.001,u.y)).rgb;float a=texture2D(t,vec2(u.x*.498+.501,u.y)).r;a=clamp((a-.03)/.94,0.,1.);
if(k.a>.5){float hi=max(c.b,max(c.r,c.g)),lo=min(c.r,min(c.g,c.b));float s=(hi-lo)/max(hi,.02);float m=smoothstep(.42,.62,s)*step(c.g,c.b)*step(c.r,c.b)*smoothstep(.0,.05,c.r-c.g+.03);
float l=dot(c,vec3(.35,.25,.40))/.36;c=mix(c,min(k.rgb*l,vec3(a)),m);}
gl_FragColor=vec4(min(c,vec3(a)),a);}`;
function gpu(): Gpu | null {
  if (g !== undefined) return g;
  g = null;
  try {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!gl) return g;
    const pr = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(pr, s); }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return g;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); g = null; [...blocked].forEach((f) => f()); });
    g = { gl, cv, tint: gl.getUniformLocation(pr, 'k') };
  } catch { g = null; }
  return g;
}

// ---------- videolar
let vp9: boolean | undefined;
const source = (name: string) => {
  if (vp9 === undefined) { const t = document.createElement('video'); vp9 = !t.canPlayType('video/mp4; codecs="avc1.4d401f"'); }
  return (vp9 ? WEBM[`./clips/${name}.webm`] : MP4[`./clips/${name}.mp4`]) ?? '';
};
function open(name: string): Clip {
  const had = clips.get(name);
  if (had) { had.used = performance.now(); return had; }
  const v = document.createElement('video');
  v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('playsinline', ''); v.disablePictureInPicture = true;
  const c: Clip = { name, v, views: new Set(), fresh: false, skip: false, used: performance.now(), last: -1, at: 0, rest: 0, lip: -1, ready: Promise.resolve(false) };
  // To'liq yuklab, blob'dan o'ynaydi: aylanganda tarmoqqa qaytmaydi va iPhone talab qiladigan Range so'rovlari kerak emas.
  c.ready = fetch(source(name)).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then((b) => new Promise<boolean>((ok) => {
    v.addEventListener('loadeddata', () => ok(true), { once: true }); v.addEventListener('error', () => ok(false), { once: true });
    v.src = URL.createObjectURL(b); v.load();
  })).catch(() => false).then((ok) => { if (!ok) { clips.delete(name); if (v.src) URL.revokeObjectURL(v.src); } return ok; });
  const rvfc = v as HTMLVideoElement & { requestVideoFrameCallback?: (f: (now: number, m: { mediaTime: number }) => void) => number };
  if (rvfc.requestVideoFrameCallback) { const tick = (_: number, m: { mediaTime: number }) => { if (m.mediaTime < c.at - 0.8 && restful(c)) nap(c); c.at = m.mediaTime; c.fresh = true; rvfc.requestVideoFrameCallback!(tick); }; rvfc.requestVideoFrameCallback(tick); }
  clips.set(name, c);
  const spare = [...clips.values()].filter((x) => !x.views.size && x !== c && ![...views].some((w) => w.want === x.name)).sort((a, b) => a.used - b.used);
  for (const x of spare.slice(0, Math.max(0, spare.length - KEEP))) { clips.delete(x.name); x.v.pause(); URL.revokeObjectURL(x.v.src); x.v.removeAttribute('src'); x.v.load(); }
  return c;
}
/** Tinch holat: bir marta nafas olib ko'z qisadi, keyin dam oladi — Hori to'xtovsiz qimirlab turmaydi. Aylanish boshi va oxiri bir xil kadr. */
const CALM = 'idle', REST_MS = 5200, QUIET_MS = 2600;
const restful = (c: Clip) => c.name === CALM || (c.views.size > 0 && [...c.views].every((w) => w.quiet));
function nap(c: Clip) {
  c.v.pause();
  clearTimeout(c.rest);
  c.rest = window.setTimeout(() => { c.rest = 0; sync(c); }, c.name === CALM ? REST_MS : QUIET_MS);
}
/** Klip faylini oldindan keshga oladi (birma-bir, dekodersiz): kerak bo'lganda darhol ochiladi. */
const warmed = new Set<string>();
export async function preload(names: string[], hero = false): Promise<void> {
  if (!canPlay(hero)) return;
  for (const n of names) {
    if (warmed.has(n)) continue;
    warmed.add(n);
    try { await (await fetch(source(n))).blob(); } catch { warmed.delete(n); return; }
  }
}

// ---------- chizish
let raf = 0;
const live = (c: Clip) => [...c.views].some((w) => w.visible);
function sync(c: Clip) {
  if (live(c) && !document.hidden) { if (c.v.paused && !c.rest) void c.v.play().catch(() => { if (!document.hidden && live(c)) [...blocked].forEach((f) => f()); }); wake(); } else if (!c.v.paused) c.v.pause();
}
const wake = () => { if (!raf) raf = requestAnimationFrame(loop); };
function loop() {
  raf = 0;
  const x = gpu();
  if (!x || document.hidden) return;
  const t0 = performance.now();
  let any = false;
  for (const c of clips.values()) {
    if (!live(c) || (c.v.paused && !c.fresh)) continue;
    any = true;
    const hasCb = 'requestVideoFrameCallback' in c.v;
    const lip = [...c.views].some((w) => w.lips && w.visible) ? mouthNow() : c.lip;
    if (hasCb ? !c.fresh : c.v.currentTime === c.last) {
      // Video kadri o'sha, lekin og'iz shakli o'zgardi: faqat og'iz yangilanadi, kadr GPU'ga qayta yuklanmaydi.
      if (lip !== c.lip && c.v.readyState >= 2) { c.lip = lip; paint(x, c, [...c.views].filter((w) => w.visible && w.lips), true); }
      continue;
    }
    if (c.v.readyState < 2) continue;
    c.lip = lip;
    c.fresh = false; c.last = c.v.currentTime; if (!hasCb) c.at = c.last;
    if (stats.ms > SLOW_MS && (c.skip = !c.skip)) continue;
    paint(x, c, [...c.views].filter((w) => w.visible));
    stats.frames++;
  }
  if (!any) return;
  stats.ms = stats.ms * 0.95 + (performance.now() - t0) * 0.05;
  if (!tooSlow && stats.frames > DROP_AFTER && stats.ms > DROP_MS && document.documentElement.classList.contains('weak')) { tooSlow = true; [...blocked].forEach((f) => f()); return; }
  wake();
}
let loaded: Clip | null = null;
function paint(x: Gpu, c: Clip, to: View[], same = false) {
  const { gl, cv } = x;
  if (!to.length) return;
  if (!same || loaded !== c) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c.v);
  loaded = c;
  const m = clipMeta(c.name), k = Math.min(m.n - 1, Math.max(0, Math.floor(c.at * m.fps + 0.25))), lift = m.lift[k] ?? 0;
  // Faqat eng katta ko'rinishga yetadigan o'lchamda yig'iladi: kichik Hori'lar uchun GPU ishi bir necha baravar kam.
  const vw = Math.min(W, Math.max(...to.map((w) => w.ctx.canvas.width))), vh = Math.min(H, Math.round((vw * H) / W));
  gl.viewport(0, H - vh, vw, vh);
  let drawn: string | null = null;
  for (const w of [...to].sort((a, b) => String(a.tint).localeCompare(String(b.tint)))) {
    const key = String(w.tint);
    if (key !== drawn) { gl.uniform4f(x.tint, ...(w.tint ?? [0, 0, 0]), w.tint ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3); drawn = key; }
    const { width, height } = w.ctx.canvas;
    w.ctx.clearRect(0, 0, width, height);
    w.ctx.drawImage(cv, 0, 0, vw, vh, 0, 0, width, height);
    const lips = w.lips && mouthOf(c.name);
    if (lips) drawMouth(w.ctx, lips, c.lip, k);
    if (w.dress) wearOn(w.ctx, w.dress, c.name, k);
    w.onFrame?.(lift);
  }
}

function wearOn(ctx: CanvasRenderingContext2D, d: Dress, clip: string, k: number) {
  const z = ctx.canvas.width / W;
  for (const l of d.clips[clip] ?? []) {
    const n = Math.min(k, l.m.length - 1), [a, b, tx, e, f, ty] = l.m[n], [x, y, w, h] = l.r;
    ctx.save();
    for (const p of l.c?.[n] ?? []) {
      ctx.beginPath();
      ctx.rect(0, 0, ctx.canvas.width, ctx.canvas.height);
      for (let i = 0; i < p.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](p[i] * z, p[i + 1] * z);
      ctx.closePath();
      ctx.clip('evenodd');
    }
    ctx.setTransform(a * z, e * z, b * z, f * z, tx * z, ty * z);
    if (l.img) ctx.drawImage(l.img, x, y, w, h, l.o[0], l.o[1], w / d.scale, h / d.scale);
    ctx.restore();
  }
}

// ---------- Hori komponenti uchun
export function mount(canvas: HTMLCanvasElement): View | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const w: View = { ctx, clip: null, want: '', visible: false, tint: null, dress: null };
  views.add(w); stats.views = views.size;
  return w;
}
export function unmount(w: View) {
  views.delete(w); stats.views = views.size; w.want = '';
  const c = w.clip; w.clip = null;
  if (c) { c.views.delete(w); sync(c); }
}
export function show(w: View, on: boolean) { if (w.visible === on) return; w.visible = on; if (w.clip) sync(w.clip); }
/** Klipni almashtiradi. Yangisi tayyor bo'lguncha eskisi o'ynab turadi — bo'sh kadr ko'rinmaydi. */
export async function setClip(w: View, name: string, restart = false): Promise<void> {
  if (w.want === name && !restart) return;
  w.want = name;
  const c = open(name);
  if (w.lips) void loadMouth(name);
  if (!(await c.ready)) { if (w.want === name) w.want = w.clip?.name ?? ''; return; }
  if (w.want !== name || !views.has(w)) return;
  const old = w.clip;
  // Tinch holatga o'tganda ham darhol jonlanadi: dam olayotgan bo'lsa uyg'onadi.
  if (c.rest) { clearTimeout(c.rest); c.rest = 0; }
  if (!live(c) || restart) { c.at = 0; try { c.v.currentTime = 0; } catch { /* hali tayyor emas */ } }
  if (old !== c) { old?.views.delete(w); c.views.add(w); w.clip = c; }
  c.fresh = true; c.last = -1;
  if (old && old !== c) sync(old);
  sync(c);
  // Birinchi kadr darhol: bir lahza ham bo'sh qolmaydi.
  const x = gpu(); if (x && c.v.readyState >= 2) paint(x, c, [w]);
  w.onSwap?.(name);
}
/** Kiyim yoki rang o'zgarganda kutmasdan, turgan kadrning o'zida qayta chizadi. */
export function redraw(w: View) { const c = w.clip, x = gpu(); if (c && x && w.visible && c.v.readyState >= 2) paint(x, c, [w]); }
/** Tinglash ↔ gapirish: gap boshlansa dam olayotgan klip darhol uyg'onadi. */
export function setQuiet(w: View, on: boolean) {
  w.quiet = on;
  const c = w.clip;
  if (!on && c?.rest) { clearTimeout(c.rest); c.rest = 0; sync(c); }
}
export function setSpeed(w: View, r: number) { if (w.clip) w.clip.v.playbackRate = r; }
/** O'ynatib bo'lmasa (iPhone quvvat tejash rejimi, GPU yo'qolishi) — komponent afishaga qaytadi. */
export function onBlocked(f: () => void) { blocked.add(f); return () => { blocked.delete(f); }; }

if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { for (const c of clips.values()) sync(c); });
