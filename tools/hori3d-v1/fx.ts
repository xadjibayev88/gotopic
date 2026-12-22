// Zarralar: 2D qatlamda chiziladi (Hori orqasida va oldida), ranglari MOTION.md palitrasidan.
import type { Fx } from './emotions';

type P = { k: string; x: number; y: number; vx: number; vy: number; g: number; r: number; vr: number; s: number; life: number; max: number; c: string; back: boolean; w: number };
const PAL = ['#B49CFF', '#FF8FD0', '#FFD23F', '#7B5CF0', '#8FE3FF'];
const R = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: readonly T[]) => a[(Math.random() * a.length) | 0];
const HANGUL = ['가', '나', '다', '한', '글', '안', '녕', 'ㄱ', 'ㅎ', 'ㅏ'];

export class Particles {
  list: P[] = [];
  private acc = 0; private started = false;
  reset() { this.started = false; this.acc = 0; }
  private add(p: Partial<P>) { this.list.push({ k: 'dot', x: 0, y: 1, vx: 0, vy: 0, g: 0, r: 0, vr: 0, s: .06, life: 0, max: 1.4, c: '#fff', back: false, w: R(0, 6), ...p }); }
  /** `t` — hissiyot boshlanganidan beri o'tgan vaqt; koordinatalar model birligida (y tepaga). */
  step(fx: Fx | undefined, t: number, dt: number, calm = false) {
    const L = this.list; for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; p.life += dt; if (p.life > p.max) { L.splice(i, 1); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; if (p.k === 'paper') { p.vx *= 1 - dt * 1.4; p.vy = Math.max(p.vy, -.75); p.x += Math.sin(p.life * 5 + p.w) * .18 * dt; } }
    if (!fx) return;
    const rate = (n: number) => { this.acc += dt * n * (calm ? .35 : 1); let k = 0; while (this.acc > 1) { this.acc--; k++; } return L.length > 70 ? 0 : k; };
    const first = !this.started; this.started = true; let n: number;
    switch (fx) {
      case 'confetti': if (first && !calm) for (let i = 0; i < 34; i++) this.add({ k: 'paper', x: R(-.3, .3), y: R(1.3, 1.6), vx: R(-1.5, 1.5), vy: R(1.0, 2.6), g: 3.2, vr: R(-8, 8), s: R(.045, .085), max: R(1.8, 2.8), c: pick(PAL), back: Math.random() < .6 }); n = rate(9); while (n--) this.add({ k: 'paper', x: R(-1, 1), y: 2.5, vx: 0, vy: -.4, g: .5, vr: R(-6, 6), s: R(.04, .07), max: 2.6, c: pick(PAL), back: Math.random() < .6 }); break;
      case 'gold': if (first && !calm) for (let i = 0; i < 26; i++) { const a = R(0, 6.28); this.add({ k: pick(['star', 'dot', 'spark']), x: Math.cos(a) * .3, y: 1.2 + Math.sin(a) * .3, vx: Math.cos(a) * R(.7, 1.6), vy: Math.sin(a) * R(.7, 1.6) + .5, g: 1.3, vr: R(-4, 4), s: R(.03, .09), max: R(1, 2), c: pick(['#FFD23F', '#FFE79A', '#FFC04D']), back: Math.random() < .7 }); } n = rate(8); while (n--) this.add({ k: pick(['spark', 'dot']), x: R(-.9, .9), y: R(.1, 1.2), vy: R(.3, .7), s: R(.025, .06), max: 1.6, c: pick(['#FFD23F', '#FFE79A']), back: Math.random() < .6 }); break;
      case 'hearts': n = rate(3); while (n--) this.add({ k: 'heart', x: R(-.75, .75), y: R(.8, 1.7), vx: R(-.1, .1), vy: R(.35, .6), s: R(.05, .10), max: 1.7, c: pick(['#FF5C8A', '#FF8FD0']), r: R(-.3, .3), back: Math.random() < .3 }); break;
      case 'kiss': if (t % 2.4 > .95 && t % 2.4 < 1.5) { n = rate(9); while (n--) this.add({ k: 'heart', x: -.25, y: 1.15, vx: R(-1, -.35), vy: R(.25, .7), s: R(.06, .12), max: 1.4, c: pick(['#FF5C8A', '#FF8FD0']), r: R(-.4, .4) }); } break;
      case 'stars': if (first && !calm) for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28; this.add({ k: 'star', x: Math.cos(a) * .5, y: 1.3 + Math.sin(a) * .5, vx: Math.cos(a) * .9, vy: Math.sin(a) * .9 + .3, g: .6, vr: R(-3, 3), s: R(.06, .10), max: 1.5, c: '#FFD23F', back: true }); } n = rate(4); while (n--) this.add({ k: 'star', x: R(-.9, .9), y: R(.7, 2), vy: .2, vr: R(-2, 2), s: R(.04, .08), max: 1.2, c: '#FFD23F', back: Math.random() < .6 }); break;
      case 'sparkle': n = rate(4); while (n--) this.add({ k: 'spark', x: R(-.95, .95), y: R(.6, 2.1), s: R(.05, .10), max: .9, c: pick(['#FFE79A', '#fff', '#D9CCFF']), back: Math.random() < .5 }); break;
      case 'zzz': n = rate(.9); while (n--) this.add({ k: 'txt:Z', x: .45, y: 1.45, vx: .22, vy: .34, s: R(.13, .20), max: 2.4, c: '#B49CFF', r: .2 }); break;
      case 'notes': n = rate(2.4); while (n--) this.add({ k: 'txt:♪', x: pick([-1, 1]) * R(.6, .8), y: R(1.3, 1.7), vx: R(-.1, .1), vy: .42, s: .19, max: 1.7, c: pick(PAL.slice(0, 4)), r: R(-.3, .3) }); break;
      case 'letters': n = rate(2.6); while (n--) this.add({ k: 'txt:' + pick(HANGUL), x: .25, y: 1.1, vx: R(.35, .75), vy: R(.2, .6), s: .19, max: 1.6, c: pick(['#B49CFF', '#FF8FD0', '#7B5CF0']), r: R(-.3, .3) }); break;
      case 'question': n = rate(1.2); while (n--) this.add({ k: 'txt:?', x: pick([-1, 1]) * R(.45, .7), y: 1.75, vy: .28, s: .24, max: 1.7, c: pick(['#B49CFF', '#FF8FD0']), r: R(-.3, .3) }); break;
      case 'dots': n = rate(1.6); while (n--) this.add({ k: 'dot', x: .62 + (L.length % 3) * .10, y: 1.82 + (L.length % 3) * .10, vy: .04, s: .035 + (L.length % 3) * .018, max: 1.5, c: '#B49CFF' }); break;
      case 'bulb': if (first) this.add({ k: 'bulb', x: .02, y: 2.28, s: .19, max: 3, c: '#FFD23F' }); n = rate(4); while (n--) { const a = R(0, 6.28); this.add({ k: 'spark', x: Math.cos(a) * .3, y: 2.28 + Math.sin(a) * .22, s: R(.04, .07), max: .6, c: '#FFE79A', back: true }); } break;
      case 'sweat': n = rate(.9); while (n--) this.add({ k: 'drop', x: .47, y: 1.72, vx: .12, vy: -.1, g: .5, s: .075, max: 1.1, c: '#8FD8FF' }); break;
      case 'tears': n = rate(3); while (n--) { const s = pick([-1, 1]); this.add({ k: 'drop', x: s * .30, y: 1.28, vx: s * .28, vy: .15, g: 1.9, s: .055, max: .9, c: '#8FD8FF' }); } break;
      case 'fire': n = rate(26); while (n--) this.add({ k: 'flame', x: R(-.55, .55), y: R(.02, .3), vx: R(-.05, .05), vy: R(.7, 1.5), s: R(.07, .16), max: R(.5, .95), c: pick(['#FFD23F', '#FF9A3D', '#FF6B4A']), back: true }); break;
      case 'snow': n = rate(7); while (n--) this.add({ k: 'dot', x: R(-1.2, 1.2), y: 2.6, vx: R(-.08, .08), vy: -.55, s: R(.018, .04), max: 4, c: '#fff', back: Math.random() < .5 }); break;
      case 'petals': n = rate(4); while (n--) this.add({ k: 'petal', x: R(-1.3, .8), y: 2.5, vx: .25, vy: -.5, vr: R(-2, 2), s: R(.04, .065), max: 4, c: pick(['#FFB9DA', '#FF8FD0', '#FFD9EC']), back: Math.random() < .5 }); break;
      case 'sound': n = rate(2.2); while (n--) this.add({ k: 'ring', x: -.78, y: 1.25, vx: -.25, s: .07, max: 1, c: '#B49CFF' }); break;
      case 'steam': n = rate(4); while (n--) { const s = pick([-1, 1]); this.add({ k: 'puff', x: s * .52, y: 1.62, vx: s * .5, vy: .3, s: .06, max: .7, c: '#D9CCFF' }); } break;
      case 'shock': if (first) for (let i = 0; i < 9; i++) { const a = .3 + (i / 8) * 2.54; this.add({ k: 'line', x: Math.cos(a) * .72, y: 1.42 + Math.sin(a) * .66, vx: Math.cos(a) * .3, vy: Math.sin(a) * .3, r: a, s: .13, max: .7, c: '#FFD23F', back: true }); } break;
    }
  }
  /** `u` — bir model birligi necha piksel; (cx, base) — oyoq osti. */
  draw(c: CanvasRenderingContext2D, back: boolean, cx: number, base: number, u: number) {
    for (const p of this.list) {
      if (p.back !== back) continue;
      const k = p.life / p.max, a = Math.min(1, k * 8) * Math.min(1, (1 - k) * 3), x = cx + p.x * u, y = base - p.y * u, s = p.s * u;
      c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(-p.r); c.fillStyle = p.c; c.strokeStyle = p.c;
      switch (p.k) {
        case 'paper': c.scale(1, Math.cos(p.life * 7 + p.w)); c.beginPath(); c.roundRect(-s / 2, -s * .32, s, s * .64, s * .14); c.fill(); break;
        case 'heart': { const q = s * (.7 + .3 * Math.min(1, k * 6)); c.beginPath(); c.moveTo(0, q); c.bezierCurveTo(-q * 1.7, -q * .1, -q * .95, -q * 1.2, 0, -q * .42); c.bezierCurveTo(q * .95, -q * 1.2, q * 1.7, -q * .1, 0, q); c.fill(); break; }
        case 'star': c.beginPath(); for (let i = 0; i < 10; i++) { const b = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? s * .5 : s; c.lineTo(Math.cos(b) * r, Math.sin(b) * r); } c.closePath(); c.lineJoin = 'round'; c.lineWidth = s * .3; c.stroke(); c.fill(); break;
        case 'spark': { const q = s * Math.sin(k * Math.PI); c.beginPath(); c.moveTo(0, -q); c.quadraticCurveTo(0, 0, q, 0); c.quadraticCurveTo(0, 0, 0, q); c.quadraticCurveTo(0, 0, -q, 0); c.quadraticCurveTo(0, 0, 0, -q); c.fill(); break; }
        case 'drop': c.beginPath(); c.moveTo(0, -s * 1.3); c.bezierCurveTo(s * .3, -s * .5, s * .8, 0, 0 + s * .7, s * .3); c.arc(0, s * .3, s * .7, 0, Math.PI); c.bezierCurveTo(-s * .8, 0, -s * .3, -s * .5, 0, -s * 1.3); c.fill(); break;
        case 'flame': { const q = s * (1 - k * .75); c.beginPath(); c.moveTo(0, -q * 1.7); c.bezierCurveTo(q * .3, -q * .8, q, -q * .3, q * .8, q * .3); c.arc(0, q * .3, q * .8, 0, Math.PI); c.bezierCurveTo(-q, -q * .3, -q * .3, -q * .8, 0, -q * 1.7); c.fill(); break; }
        case 'petal': c.beginPath(); c.moveTo(0, -s); c.bezierCurveTo(s, -s * .6, s * .7, s * .8, 0, s); c.bezierCurveTo(-s * .7, s * .8, -s, -s * .6, 0, -s); c.fill(); break;
        case 'ring': c.lineWidth = u * .028; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, s + k * u * .16, Math.PI * .75, Math.PI * 1.25); c.stroke(); break;
        case 'puff': c.beginPath(); c.arc(0, 0, s * (1 + k), 0, 7); c.fill(); break;
        case 'line': c.lineWidth = u * .034; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(s * Math.sin(k * Math.PI), 0); c.stroke(); break;
        case 'bulb': { const q = s * Math.min(1, k * 14); c.globalAlpha = Math.min(1, (1 - k) * 5); c.beginPath(); c.arc(0, -q * .2, q * .66, 0, 7); c.fill(); c.fillRect(-q * .3, q * .3, q * .6, q * .3); c.fillStyle = '#7B5CF0'; c.beginPath(); c.roundRect(-q * .3, q * .52, q * .6, q * .34, q * .1); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = q * .1; c.lineCap = 'round'; c.beginPath(); c.arc(0, -q * .2, q * .42, 3.5, 4.5); c.stroke(); break; }
        default: if (p.k.startsWith('txt:')) { c.font = `900 ${s * (.7 + .3 * Math.min(1, k * 6))}px "Noto Sans KR", Onest, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.k.slice(4), 0, 0); } else { c.beginPath(); c.arc(0, 0, s, 0, 7); c.fill(); }
      }
      c.restore();
    }
  }
}
