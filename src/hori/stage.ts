// Yagona WebGL sahna: hamma Hori bitta renderer'da chiziladi va o'z kanvasiga ko'chiriladi (brauzerning kontekst chegarasi buzilmaydi).
// Ko'rinmayotgani chizilmaydi, sekin telefonda sifat o'zi pasayadi.
import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { Actor } from './actor';
import type { EmotionName } from './emotions';
import { FRAME, OFF_KEY, type Frame } from './frame';
import type { OutfitName } from './outfits';
export { setXpLabel } from './props';

const D = 10;
/** [mo'yna qatlamlari, piksel zichligi, kadr oralig'i ms] — yuqoridan pastga. */
const TIERS: [number, number, number][] = [[14, 2, 0], [9, 1.75, 0], [6, 1.5, 0], [3, 1.25, 0], [0, 1.1, 30]];
const TKEY = 'gotopic.hori.tier';
let gl: WebGLRenderer | null = null, scene: Scene, cam: PerspectiveCamera, buf = 0;
let tier = 1;
export const stats = { ms: 0, fps: 0, tier: 0, tris: 0, views: 0 };

function firstTier(): number {
  try { const s = Number(localStorage.getItem(TKEY)); if (localStorage.getItem(TKEY) !== null && s >= 0 && s < TIERS.length) return s; } catch { /* yo'q */ }
  const n = navigator as Navigator & { deviceMemory?: number }; const mem = n.deviceMemory ?? 4, cores = n.hardwareConcurrency ?? 4;
  return mem >= 8 && cores >= 8 ? 0 : mem >= 4 && cores >= 6 ? 1 : mem >= 3 ? 2 : 3;
}
export function setTier(t: number, save = true) { tier = Math.max(0, Math.min(TIERS.length - 1, t)); stats.tier = tier; if (save) try { localStorage.setItem(TKEY, String(tier)); } catch { /* yo'q */ } }

function boot() {
  if (gl) return gl;
  gl = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' }); gl.outputColorSpace = 'srgb-linear'; gl.setClearColor(0, 0); gl.setPixelRatio(1);
  gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  gl.domElement.addEventListener('webglcontextrestored', () => { lost = false; });
  scene = new Scene(); cam = new PerspectiveCamera(20, 1, .1, 40); setTier(firstTier(), false); return gl;
}
let lost = false;

export class View {
  ctx: CanvasRenderingContext2D; visible = true; px = 0; last = 0; frame: Frame; hoverT = -9;
  /** Kanvasga chizilgan birinchi kadr (zaxira rasm shunda yashirinadi). */
  onFirst?: () => void; private drawn = false;
  constructor(public canvas: HTMLCanvasElement, public actor: Actor, public size: number, frame: Frame) { this.ctx = canvas.getContext('2d')!; this.frame = frame; actor.rig.root.visible = false; scene.add(actor.rig.root); }
  render() {
    const f = FRAME[this.frame], [sh, dprMax] = TIERS[tier], dpr = Math.min(window.devicePixelRatio || 1, dprMax);
    const w = Math.min(1100, Math.round(this.size * f.w * dpr)), h = Math.round(w * (f.h / f.w)); if (!w) return;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    const r = gl!; if (Math.max(w, h) > buf) { buf = Math.max(w, h); r.setSize(buf, buf, false); }
    const u = (f.unit * w) / f.w, mid = (f.base - f.h / 2) / f.unit;       // u — bir model birligi (px), mid — kadr markazi balandligi
    cam.fov = (2 * Math.atan(h / u / 2 / D) * 180) / Math.PI; cam.aspect = w / h; cam.position.set(0, mid + .30, D); cam.lookAt(0, mid, 0); cam.updateProjectionMatrix();
    const n = u < 45 ? Math.min(sh, 4) : u < 90 ? Math.min(sh, 8) : sh; this.actor.rig.setShells(n); const fine = Math.min(150, u * 1.05); for (const k in this.actor.rig.mats) this.actor.rig.mats[k].uniforms.uFine.value = Math.max(46, fine);
    r.setViewport(0, 0, w, h); r.setScissor(0, 0, w, h); r.setScissorTest(true); this.actor.rig.root.visible = true; r.render(scene, cam); this.actor.rig.root.visible = false; stats.tris = r.info.render.triangles;
    const c = this.ctx, base = (f.base / f.h) * h, cx = w / 2; c.clearRect(0, 0, w, h); const fx = this.actor.fx;
    if (this.frame === 'full') { const y = this.actor.rig.val.hy, k = Math.max(0, 1 - Math.max(0, this.actor.air) * 1.3); if (y > -.5) { c.save(); c.translate(cx + this.actor.rig.val.hx * u, base + u * .01); c.scale(1, .17); const g = c.createRadialGradient(0, 0, 0, 0, 0, u * .62); g.addColorStop(0, `rgba(58,36,140,${.34 * k})`); g.addColorStop(1, 'rgba(58,36,140,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, u * .62, 0, 7); c.fill(); c.restore(); } }
    fx.draw(c, true, cx, base, u); c.drawImage(r.domElement, 0, buf - h, w, h, 0, 0, w, h); fx.draw(c, false, cx, base, u);
    if (this.frame === 'bust') { c.globalCompositeOperation = 'destination-out'; const g = c.createLinearGradient(0, h * .84, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = g; c.fillRect(0, h * .84, w, h * .16 + 1); c.globalCompositeOperation = 'source-over'; }
    if (!this.drawn) { this.drawn = true; this.onFirst?.(); }
  }
  resetFirst(f: () => void) { this.onFirst = f; if (this.drawn) f(); }
}

/** Eng past sifatda ham sekin bo'lsa (juda kuchsiz telefon) — 3D o'chadi, hamma joyda tayyor rasmlar qoladi. 3 kundan keyin yana urinib ko'radi. */
export const onGiveUp = new Set<() => void>();
function giveUp() { try { localStorage.setItem(OFF_KEY, String(Date.now() + 3 * 864e5)); } catch { /* yo'q */ } [...onGiveUp].forEach((f) => f()); }
const pinned = () => { try { return !!localStorage.getItem('gotopic.hori.pin'); } catch { return false; } };

const views = new Set<View>();
/** Birinchi soniyada shader yig'iladi — u o'lchovga kirmaydi. */
let warm = 0;
let raf = 0, prev = 0, slow = 0, count = 0, sum = 0, lastTouch = -9e9; const ptr = { x: 0, y: 0 };
function track(e: PointerEvent) { ptr.x = e.clientX; ptr.y = e.clientY; lastTouch = performance.now(); }
function loop(now: number) {
  raf = 0; const dt = prev ? (now - prev) / 1000 : 1 / 60; prev = now;
  if (!document.hidden && !lost) {
    let drew = 0; const t0 = performance.now(), wake = now - lastTouch < 2600;
    for (const v of views) {
      if (!v.visible) continue; const a = v.actor;
      const gap = a.reduced ? 90 : Math.max(TIERS[tier][2], v.size < 84 ? 31 : 0); if (gap && now - v.last < gap - 4) continue;
      const step = v.last ? Math.min(.1, (now - v.last) / 1000) : dt; v.last = now;
      if (wake && a.follow) { const r = v.canvas.getBoundingClientRect(), x = ptr.x - (r.left + r.width / 2), y = r.top + r.height * .42 - ptr.y, m = Math.max(140, r.width * .9); a.look = { x: Math.max(-1, Math.min(1, x / m)), y: Math.max(-1, Math.min(1, y / m)), w: .9 }; } else if (a.look.w) a.look = { ...a.look, w: 0 };
      a.update(step); v.render(); drew++;
    }
    stats.ms += (performance.now() - t0 - stats.ms) * .1; stats.views = drew;
    // sekinlik o'lchovi: kadr oralig'i 24 ms dan uzoq bo'lib tursa — sifat bir pog'ona tushadi
    if (drew && dt < 1 && now > warm) {
      sum += dt; count++;
      if (sum >= .9 && count >= 3) {
        const avg = (sum / count) * 1000; stats.fps = 1000 / avg; slow = avg > 24 ? slow + 1 : 0; sum = 0; count = 0;
        // juda sekin bo'lsa kutmaydi: birdaniga ikki pog'ona
        if (tier < TIERS.length - 1) { if (slow >= 2 || avg > 60) { setTier(tier + (avg > 60 ? 2 : 1)); slow = 0; } }
        else if (slow >= 2 && avg > 60 && !pinned()) { giveUp(); return; }
      }
    }
  }
  kick();
}
function kick() { if (!raf && views.size && [...views].some((v) => v.visible)) raf = requestAnimationFrame(loop); else if (!raf) prev = 0; }
document.addEventListener('visibilitychange', () => { prev = 0; count = 0; sum = 0; });

/** Bo'shagan aktyorlar qayta ishlatiladi: sahifa almashganda skelet qayta qurilmaydi. */
const pool: Actor[] = [];
export async function mount(canvas: HTMLCanvasElement, o: { size: number; frame: Frame; emotion: EmotionName; outfit: OutfitName }): Promise<View> {
  boot(); const a = pool.pop() ?? (await Actor.create()); a.shot = null; a.level = 0; a.speed = 1; a.reduced = false; a.fx.list = []; a.setOutfit(o.outfit); a.setBase(o.emotion); a.settleNow();
  const v = new View(canvas, a, o.size, o.frame); if (!views.size) { window.addEventListener('pointermove', track, { passive: true }); window.addEventListener('pointerdown', track, { passive: true }); }
  if (!views.size) warm = performance.now() + 1000;
  views.add(v); kick(); return v;
}
export function unmount(v: View) { if (!views.delete(v)) return; v.actor.rig.root.removeFromParent(); if (pool.length < 3) pool.push(v.actor); else v.actor.dispose(); if (!views.size) { window.removeEventListener('pointermove', track); window.removeEventListener('pointerdown', track); } }
export function show(v: View, on: boolean) { v.visible = on; kick(); }
export const activeViews = () => views;
