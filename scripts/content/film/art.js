// Hikoya filmlari uchun chizma to'plami (canvas 2D). Ranglar faqat MOTION.md dan; hammasi vaqtga bog'liq va takrorlanuvchan (seek mumkin).
// Virtual sahna 960×540; tik muqova uchun shu sahnaning markaziy qismi olinadi.
export const C = { night: '#0B0D24', card: '#12153A', day: '#F3F1FB', dayCard: '#E9E6F8', vio: '#B49CFF', vio2: '#7B5CF0', pink: '#FF8FD0', pink2: '#E0479E', white: '#EEF0FF', ink: '#1A1640' };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => `#${hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
export const al = (h, a) => `rgba(${hex(h).join(',')},${a})`;
export const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const ease = (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * cl(t)));
export const io = (t) => { t = cl(t); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;

let g; let p = 0;
export const use = (ctx) => { g = ctx; };
/** Qatlam: z katta bo'lsa — yaqinroq (sekin push-in va siljishda ko'proq harakatlanadi). */
export const cam = (progress) => { p = progress; };
export function lay(z, fn, pan = 26) {
  g.save();
  const s = 1 + p * 0.09 * z;
  g.translate(480 - pan * z * (p - 0.5), 290); g.scale(s, s); g.translate(-480, -290);
  fn(); g.restore();
}
export const at = (x, y, s, fn, r = 0) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, Math.abs(s)); fn(); g.restore(); };
export const lin = (x0, y0, x1, y1, ...cs) => { const q = g.createLinearGradient(x0, y0, x1, y1); cs.forEach((c, i) => q.addColorStop(i / (cs.length - 1), c)); return q; };
export const glow = (x, y, r, c, a = 1) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, al(c, a)); q.addColorStop(0.45, al(c, a * 0.36)); q.addColorStop(1, al(c, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
export const sky = (...cs) => { g.fillStyle = lin(0, -40, 0, 580, ...cs); g.fillRect(-200, -100, 1360, 740); };
export const circ = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
export const ell = (x, y, a, b, f, r = 0) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); g.fill(); };
export const box = (x, y, w, h, r, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
export const path = (d, f) => { g.fillStyle = f; g.fill(new Path2D(d)); };
export const line = (d, c, w, cap = 'round') => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
export const clip = (d, fn) => { g.save(); g.clip(new Path2D(d)); fn(); g.restore(); };
export const fade = (a, fn) => { if (a <= 0) return; g.save(); g.globalAlpha *= cl(a); fn(); g.restore(); };

export const stars = (t, n = 90, h = 330) => { for (let i = 0; i < n; i++) circ(rnd(i) * 1120 - 80, rnd(i + 50) * h, 0.7 + rnd(i + 9) * 1.3, al(C.white, 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * (0.6 + rnd(i)) + i)))); };
export const moon = (x, y, r) => { glow(x, y, r * 4, C.vio, 0.5); glow(x, y, r * 2, C.pink, 0.28); circ(x, y, r, lin(x - r, y - r, x + r, y + r, '#FFFFFF', C.white, mix(C.white, C.vio, 0.35))); for (const [a, b, q] of [[-0.35, -0.2, 0.2], [0.25, 0.3, 0.26], [0.35, -0.35, 0.12], [-0.2, 0.45, 0.13]]) circ(x + a * r, y + b * r, q * r, al(C.vio, 0.17)); };
export const cloud = (x, y, s, c, a = 1) => fade(a, () => at(x, y, s, () => { path('M-90 20 Q-120 20 -112 -4 Q-104 -24 -76 -20 Q-66 -56 -26 -50 Q4 -72 34 -46 Q66 -52 74 -22 Q112 -22 108 4 Q106 20 84 20 Z', lin(0, -60, 0, 24, c, al(c, 0.55))); }));
/** Tog' tizmasi: yumshoq shovqin chizig'i. */
export function ridge(seed, y, amp, c, c2 = c, step = 80, sharp = 0) {
  const P = []; for (let x = -240, i = 0; x <= 1240; x += step, i++) P.push([x, y - amp * (sharp ? (i % 2 ? 0.55 + 0.45 * rnd(seed + i) : 0.35 * rnd(seed + i)) : rnd(seed + i))]);
  let d = `M-240 700 L${P[0]}`;
  for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1]; const [x, z] = P[i]; const m = (a + x) / 2; d += sharp ? ` Q${a + (x - a) * 0.62} ${b + (z - b) * 0.34} ${x} ${z}` : ` C${m} ${b} ${m} ${z} ${x} ${z}`; }
  path(`${d} L1240 700 Z`, lin(0, y - amp, 0, y + 170, c, c2));
}
export const mist = (y, h, c, a) => { g.fillStyle = lin(0, y - h, 0, y + h, al(c, 0), al(c, a), al(c, 0)); g.fillRect(-240, y - h, 1480, h * 2); };
export const rain = (t, n = 130, a = 0.4) => { g.strokeStyle = al(C.vio, a); g.lineCap = 'round'; for (let i = 0; i < n; i++) { const v = 620 + rnd(i) * 420; const y = ((rnd(i + 7) * 700 + t * v) % 700) - 80; const x = rnd(i + 3) * 1200 - 60 - y * 0.16; const l = 16 + rnd(i) * 20; g.lineWidth = 0.9 + rnd(i + 5) * 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x - l * 0.16, y + l); g.stroke(); } };
export const splash = (t, y0, y1, n = 40) => { for (let i = 0; i < n; i++) { const q = (t * 1.3 + rnd(i)) % 1; const k = Math.floor(t * 1.3 + rnd(i)); const x = rnd(i * 3 + k) * 960; const y = y0 + rnd(i + k * 5) * (y1 - y0); g.strokeStyle = al(C.vio, 0.5 * (1 - q)); g.lineWidth = 1.3; g.beginPath(); g.ellipse(x, y, 2 + q * 13, 0.7 + q * 3.5, 0, 0, TAU); g.stroke(); } };
/** Barg yoki gulbarg yog'ishi. */
export const fall = (t, n, cs, { size = 7, v = 34, leaf = false, a = 0.95 } = {}) => { for (let i = 0; i < n; i++) { const s = size * (0.55 + rnd(i) * 0.9); const y = ((rnd(i + 11) * 640 + t * v * (0.6 + rnd(i))) % 640) - 50; const x = rnd(i + 4) * 1160 - 100 + Math.sin(t * 0.8 + i) * 26 + y * 0.12; at(x, y, s / 7, () => { g.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(t * (0.7 + rnd(i)) + i))); path(leaf ? 'M0 -10 Q9 -3 0 11 Q-9 -3 0 -10' : 'M0 -7 Q8 -7 6 1 Q3 8 0 7 Q-7 7 -6 0 Q-6 -6 0 -7', al(cs[i % cs.length], a)); }, i + t * (0.4 + rnd(i) * 0.6)); } };
export const steam = (x, y, t, s = 1, a = 0.5) => { for (let i = 0; i < 3; i++) { const q = (t * 0.32 + i / 3) % 1; fade(a * Math.sin(q * Math.PI), () => at(x + (i - 1) * 24 * s, y - q * 76 * s, s, () => line(`M0 22 C${12 * Math.sin(t + i)} 10 ${-14 * Math.sin(t + i)} -8 0 -24`, C.white, 7))); } };
export const river = (y, t, c1, c2, h = 240) => { g.fillStyle = lin(0, y, 0, y + h, c1, c2); g.fillRect(-240, y, 1480, h + 80); for (let i = 0; i < 46; i++) { const q = rnd(i); const yy = y + 6 + q * q * h; const w = 26 + q * 90; const x = ((rnd(i + 20) * 1300 + t * (6 + q * 22)) % 1300) - 170; g.strokeStyle = al(C.vio, 0.12 + 0.2 * rnd(i + 2)); g.lineWidth = 1 + q * 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); } };
export const moonWater = (x, y, r, t, k = 1) => { glow(x, y, r * 3, C.vio, 0.4); for (let i = -7; i <= 7; i++) { const f = i / 7.6; const w = Math.sqrt(1 - f * f) * r; ell(x + Math.sin(t * 1.7 + i * 0.9) * 5 * k, y + f * r * 0.52, w, r * 0.052, al('#FFFFFF', 0.86 - Math.abs(f) * 0.25)); } };

export const tree = (x, y, s, t, cs, seed = 1) => at(x, y, s, () => {
  line('M0 0 C-3 -40 4 -70 0 -118 M0 -66 L-28 -104 M0 -80 L30 -118', mix(C.ink, C.vio2, 0.18), 9);
  for (let i = 0; i < 15; i++) { const a = rnd(seed + i) * TAU; const r = 12 + rnd(seed + i + 9) * 46; circ(Math.cos(a) * r * 1.15 + Math.sin(t * 0.7 + i) * 1.6, -146 + Math.sin(a) * r * 0.86, 22 + rnd(seed + i + 3) * 16, cs[Math.min(cs.length - 1, Math.floor((i / 15) * cs.length))]); }
});
export const pine = (x, y, s, c) => at(x, y, s, () => path('M0 -120 L26 -66 L14 -68 L36 -30 L18 -32 L42 6 L-42 6 L-18 -32 L-36 -30 L-14 -68 L-26 -66 Z', c));
export const flower = (x, y, s, c, t, i = 0) => at(x, y, s, () => { const w = Math.sin(t * 1.1 + i) * 4; line(`M0 0 Q${w / 2} -22 ${w} -42`, mix(C.vio2, C.ink, 0.4), 3); path(`M${w / 3} -14 q12 -12 20 -5 q-8 9 -20 5`, mix(C.vio2, C.ink, 0.25)); for (let k = 0; k < 5; k++) at(w, -46, 1, () => ell(0, -10, 7.4, 11, c), (k / 5) * TAU + w * 0.02); circ(w, -46, 4.6, C.white); });
/** Azaliya butasi (jindalle). */
export const azalea = (x, y, s, t, seed = 1) => at(x, y, s, () => { for (let i = 0; i < 6; i++) line(`M0 0 Q${(i - 2.5) * 10} -26 ${(i - 2.5) * 23} ${-50 - rnd(seed + i) * 26}`, mix(C.ink, C.vio2, 0.3), 3.2); for (let i = 0; i < 26; i++) { const a = rnd(seed * 3 + i) * TAU; const r = Math.sqrt(rnd(seed + i * 2)) * 62; const px = Math.cos(a) * r * 1.15 + Math.sin(t + i) * 1.6; const py = -58 + Math.sin(a) * r * 0.62; const c = [C.pink, C.pink2, mix(C.pink, C.white, 0.35)][i % 3]; for (let k = 0; k < 5; k++) at(px, py, 1, () => ell(0, -6, 4.8, 7, c), (k / 5) * TAU + i); circ(px, py, 2.1, C.white); } });
export const grass = (y, c, t, n = 120) => { g.strokeStyle = c; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const x = (i / n) * 1120 - 80 + rnd(i) * 8; const h = 10 + rnd(i + 2) * 20; g.beginPath(); g.moveTo(x, y + 6); g.quadraticCurveTo(x, y - h / 2, x + Math.sin(t + i * 0.3) * 4 + (rnd(i) - 0.5) * 8, y - h); g.stroke(); } };

/** Hanok: egilgan cherepitsa tom, qog'oz deraza. lit — ichki yorug'lik (0–1). */
export const hanok = (x, y, s, lit = 1, day = false) => at(x, y, s, () => {
  const wall = day ? C.dayCard : mix(C.card, C.vio2, 0.16); const roof = day ? mix(C.ink, C.vio2, 0.42) : mix(C.night, C.vio2, 0.16); const wood = day ? mix(C.ink, C.vio2, 0.3) : mix(C.night, C.vio2, 0.06);
  if (lit > 0) glow(0, -50, 170, C.pink, 0.3 * lit);
  box(-108, -86, 216, 86, 0, wall); box(-118, -6, 236, 12, 2, wood);
  for (const k of [-104, -40, 32, 96]) box(k, -88, 9, 84, 0, wood);
  for (const k of [-88, -24, 48]) { box(k, -72, 40, 56, 2, mix(wall, mix(C.white, C.pink, 0.28), cl(lit * 0.92 + (day ? 0.3 : 0)))); for (let i = 1; i < 4; i++) box(k + i * 10 - 0.7, -72, 1.4, 56, 0, al(wood, 0.6)); for (let i = 1; i < 4; i++) box(k, -72 + i * 14, 40, 1.4, 0, al(wood, 0.6)); }
  path('M-168 -80 Q-120 -92 -92 -142 L92 -142 Q120 -92 168 -80 Q172 -92 164 -98 Q0 -76 -164 -98 Q-172 -92 -168 -80 Z M-168 -80 Q0 -104 168 -80 L162 -73 Q0 -94 -162 -73 Z', roof);
  path('M-164 -94 Q-118 -100 -92 -142 L92 -142 Q118 -100 164 -94 Q0 -110 -164 -94', roof);
  for (let i = -8; i <= 8; i++) line(`M${i * 11} -141 Q${i * 13} -112 ${i * 18.6} -92`, al(C.vio, day ? 0.26 : 0.17), 2.2);
  box(-100, -151, 200, 12, 6, mix(roof, C.vio, 0.12));
});
export const city = (y, seed, c, lit, t, hmax = 150, w = 46) => { for (let i = 0; i < 30; i++) { const x = -160 + i * w; const h = 40 + rnd(seed + i) * hmax; box(x, y - h, w - 5, h + 200, 4, c); if (lit > 0) for (let a = 0; a < 3; a++) for (let b = 0; b < h / 18 - 1; b++) if (rnd(seed + i * 31 + a * 7 + b) > 0.56) box(x + 7 + a * 12, y - h + 10 + b * 18, 6, 8, 1.5, al(rnd(i + a * b) > 0.7 ? C.pink : C.white, lit * (0.45 + 0.35 * Math.sin(t * 0.5 + i + b)))); } };
export const namsan = (x, y, s, c, t) => at(x, y, s, () => { path('M-260 60 Q-120 -10 0 -30 Q120 -14 270 60 Z', c); box(-4, -118, 8, 92, 2, c); path('M-15 -96 h30 l-5 22 h-20 Z', c); box(-19, -106, 38, 11, 4, c); box(-1.5, -168, 3, 52, 1, c); glow(0, -100, 46, C.pink, 0.55 + 0.15 * Math.sin(t * 2)); circ(0, -168, 2.6, C.pink); });
export const bridge = (y, c, t) => { box(-200, y, 1400, 9, 0, c); for (let i = 0; i < 12; i++) { const x = -120 + i * 110; line(`M${x} ${y} Q${x + 55} ${y - 44} ${x + 110} ${y}`, c, 5); box(x - 4, y, 8, 34, 0, c); } for (let i = 0; i < 16; i++) { const x = ((i * 83 + t * (i % 2 ? 46 : -38)) % 1300 + 1300) % 1300 - 150; circ(x, y - 4, 2.6, i % 2 ? C.pink : C.white); } };

/** Odam (orqadan, yuzsiz): coat, hair; walk — qadam fazasi; opt: bun, long, hat, bag, scarf, hanbok. */
export const person = (x, y, s, o = {}) => at(x, y, s, () => {
  const w = o.walk === undefined ? 0 : Math.sin(o.walk); const b = o.walk === undefined ? 0 : Math.abs(Math.cos(o.walk)) * 2.4; const skin = mix(C.pink, C.white, 0.62); const coat = o.coat ?? C.vio2; const hair = o.hair ?? C.ink; const legs = o.legs ?? mix(C.ink, C.vio2, 0.2);
  ell(0, 2, 30, 5, al(C.night, 0.28));
  if (!o.sit) { line(`M-8 -46 L${-8 - w * 6} ${-4 - Math.max(0, w) * 7}`, legs, 11); line(`M8 -46 L${8 + w * 6} ${-4 - Math.max(0, -w) * 7}`, legs, 11); box(-15 - w * 6, -7 - Math.max(0, w) * 7, 15, 8, 4, C.ink); box(1 + w * 6, -7 - Math.max(0, -w) * 7, 15, 8, 4, C.ink); }
  g.translate(0, -b);
  if (o.hanbok) path('M-15 -112 Q0 -120 15 -112 Q22 -84 36 -22 Q0 -12 -36 -22 Q-22 -84 -15 -112 Z', o.skirt ?? C.pink2);
  line(`M-18 -104 Q-30 -84 ${-25 + w * 6} ${-62}`, mix(coat, C.ink, 0.14), 11); line(`M18 -104 Q30 -84 ${25 + (o.hold ? 9 : w * 6)} ${o.hold ? -70 : -62}`, mix(coat, C.ink, 0.14), 11);
  path(o.hanbok ? 'M-19 -112 Q0 -122 19 -112 Q23 -98 21 -84 Q0 -78 -21 -84 Q-23 -98 -19 -112 Z' : 'M-20 -112 Q0 -123 20 -112 Q26 -76 25 -40 Q0 -33 -25 -40 Q-26 -76 -20 -112 Z', lin(0, -120, 0, -36, mix(coat, C.white, 0.14), coat));
  if (o.bag) { box(-17, -104, 34, 44, 11, o.bag); box(-11, -84, 22, 17, 6, mix(o.bag, C.white, 0.22)); }
  box(-6, -124, 12, 14, 5, skin); if (o.scarf) box(-15, -121, 30, 12, 6, o.scarf);
  circ(0, -139, 18.5, skin); path('M-20 -136 Q-22 -161 0 -161 Q22 -161 20 -136 Q17 -121 0 -121 Q-17 -121 -20 -136 Z', hair);
  if (o.long) path('M-20 -140 Q-25 -108 -17 -94 Q0 -88 17 -94 Q25 -108 20 -140 Z', hair); if (o.bun) circ(0, -160, 9.5, hair);
  if (o.hat) { ell(0, -150, 31, 7, o.hat); path('M-15 -151 Q-13 -172 0 -172 Q13 -172 15 -151 Z', o.hat); }
});
/** Oq yo'lbarscha — orqadan, oyga qarab o'tiribdi. */
export const tigerSit = (x, y, s, t, look = 0) => at(x, y, s, () => {
  const W = lin(0, -150, 0, 0, '#FFFFFF', mix(C.white, C.vio, 0.34)); const st = C.ink; const br = Math.sin(t * 1.5) * 1.1; const tw = Math.sin(t * 1.3) * 16;
  ell(0, 0, 58, 8, al(C.night, 0.4)); line(`M34 -10 C78 -4 86 -34 ${66 + tw * 0.5} ${-58 - tw * 0.3}`, '#FFFFFF', 15); line(`M${72 + tw * 0.3} -34 l12 -6 M66 -14 l8 9`, st, 5); circ(66 + tw * 0.5, -58 - tw * 0.3, 7.6, st);
  path(`M-44 -4 Q-52 -62 -24 -${88 + br} L24 -${88 + br} Q52 -62 44 -4 Q0 8 -44 -4 Z`, W);
  for (const k of [-1, 1]) { path(`M${k * 47} -46 Q${k * 28} -46 ${k * 17} -37 Q${k * 30} -36 ${k * 47} -37 Z M${k * 46} -26 Q${k * 28} -26 ${k * 18} -17 Q${k * 32} -16 ${k * 46} -17 Z M${k * 39} -66 Q${k * 24} -66 ${k * 13} -57 Q${k * 26} -56 ${k * 42} -58 Z`, st); ell(k * 27, -4, 15, 8, '#FFFFFF'); }
  g.translate(look * 4, -br); g.rotate(look * 0.1);
  for (const k of [-1, 1]) { circ(k * 29, -141, 13.5, '#FFFFFF'); circ(k * 29, -142, 8.4, st); }
  ell(0, -114, 43, 36, W); path('M-6 -150 h12 l-3 27 h-6 Z M-22 -146 l9 -2 l1 19 l-5 0 Z M22 -146 l-9 -2 l-1 19 l5 0 Z M-42 -119 l17 3 l0 6 l-17 0 Z M42 -119 l-17 3 l0 6 l17 0 Z M-38 -102 l14 -1 l1 6 l-12 3 Z M38 -102 l-14 -1 l-1 6 l12 3 Z', st);
});
/** Yo'lbarscha yon tomondan yuradi (o'ngga). rider — ustidagi quyon. */
export const tigerWalk = (x, y, s, f, rider) => at(x, y, s, () => {
  const W = lin(0, -90, 0, 0, '#FFFFFF', mix(C.white, C.vio, 0.36)); const st = C.ink; const b = Math.abs(Math.sin(f)) * 2.6; const L = (x0, ph, c) => { const w = Math.sin(f + ph); line(`M${x0} -36 Q${x0 + w * 6} -20 ${x0 + w * 14} ${-5 - Math.max(0, Math.cos(f + ph)) * 7}`, c, 15); };
  ell(0, 1, 74, 7, al(C.night, 0.35)); const far = mix(C.white, C.vio, 0.5); L(-34, 0, far); L(32, 3.14, far); g.translate(0, -b);
  const q = Math.sin(f * 0.7) * 8; line(`M-52 -58 C-88 -56 -92 -88 ${-80 + q} -104`, '#FFFFFF', 13); line(`M-79 -66 l-9 7 M-88 -84 l10 3`, st, 5); circ(-80 + q, -104, 6.6, st);
  box(-60, -86, 112, 58, 29, W); for (const [i, h] of [[-38, 25], [-18, 29], [2, 27], [20, 22]]) path(`M${i - 5} -86 h10 l-4 ${h} q-2 3 -3 0 Z`, st);
  L(-42, 3.14, '#FFFFFF'); L(40, 0, '#FFFFFF');
  if (rider) rabbit(-6, -80, 0.62, f);
  g.translate(62, -92); g.rotate(Math.sin(f) * 0.03);
  circ(-19, -31, 12, '#FFFFFF'); circ(-19, -32, 7, C.pink); circ(17, -32, 12, '#FFFFFF'); circ(17, -33, 7, C.pink);
  ell(0, 0, 37, 33, W); path('M-4 -33 h9 l-3 18 h-3 Z M-18 -30 l7 -2 l1 12 h-4 Z M19 -30 l-7 -2 l-1 12 h4 Z M-37 -4 l14 2 v5 l-13 1 Z M-34 11 l12 -1 v5 l-9 3 Z', st);
  ell(9, -1, 3.7, 5.2, st); ell(27, -1, 3.2, 5, st); circ(10.3, -3, 1.3, '#FFF'); circ(28, -3, 1.2, '#FFF'); ell(20, 11, 10, 7, '#FFFFFF'); path('M16 5 h10 l-5 6 Z', C.pink2); line('M21 11 q-4 6 -8 2 M21 11 q4 6 8 2', st, 1.9); ell(2, 11, 6, 3.6, al(C.pink, 0.6));
});
export const rabbit = (x, y, s, t, hurt = false) => at(x, y, s, () => {
  const c = mix(C.pink, C.white, 0.5); const c2 = mix(C.pink, C.white, 0.3); const w = Math.sin(t * 1.4) * 0.06;
  ell(0, 0, 36, 5, al(C.night, 0.3)); circ(-31, -20, 9, C.white); path('M-32 -2 Q-38 -46 0 -50 Q30 -46 28 -2 Z', lin(0, -50, 0, 0, c, c2));
  at(8, -76, 1, () => { ell(-10, -36, 7, 25, c); ell(-10, -34, 3.4, 17, C.pink2); }, -0.12 + w); at(8, -76, 1, () => { ell(9, -36, 7, 25, c); ell(9, -34, 3.4, 17, C.pink2); }, 0.2 - w);
  ell(8, -66, 25, 22, c); circ(16, -68, 3.5, C.ink); circ(17, -69.4, 1.1, '#FFF'); ell(27, -62, 3.2, 2.4, C.pink2); ell(10, -58, 5, 3, al(C.pink2, 0.45)); ell(16, -3, 12, 6, C.white);
  if (hurt) { box(-22, -16, 22, 9, 4, C.white); line('M-14 -15 v7 M-8 -15 v7', C.pink2, 1.8); }
});
export const magpie = (x, y, s, t) => at(x, y, s, () => { const b = Math.max(0, Math.sin(t * 5)) * (Math.sin(t * 0.9) > 0.2 ? 1 : 0); path('M-20 -10 L-86 12 L-82 20 L-14 4 Z', C.ink); path('M-28 -2 Q-26 -34 8 -40 Q36 -36 30 -8 Q18 14 -6 12 Q-26 10 -28 -2 Z', mix(C.ink, C.vio2, 0.16)); path('M0 6 Q26 8 28 -16 Q18 -22 8 -10 Z', C.white); path('M-24 -6 Q-4 -30 12 -14 Q-2 4 -40 6 Z', C.vio2); circ(24, -40, 15, mix(C.ink, C.vio2, 0.16)); at(37, -41, 1, () => path('M0 -5 L18 -1 L0 1 Z', C.vio), -b * 0.24); at(37, -39, 1, () => path('M0 -1 L16 1 L0 5 Z', mix(C.vio, C.ink, 0.3)), b * 0.3); circ(28, -43, 3, C.white); circ(28.7, -43, 1.6, C.ink); line('M0 11 l2 15 M10 10 l2 15', C.vio, 2.6); });

export const lamp = (x, y, s, t, a = 1) => { const f = 0.88 + 0.12 * Math.sin(t * 7) * Math.sin(t * 3.1); glow(x, y - 34 * s, 270 * s, C.pink, 0.46 * f * a); at(x, y, s, () => { box(-22, -4, 44, 8, 4, mix(C.ink, C.vio2, 0.4)); box(-4, -26, 8, 24, 2, mix(C.ink, C.vio2, 0.4)); ell(0, -27, 17, 6, mix(C.ink, C.vio, 0.4)); if (a > 0.05) { path(`M0 ${-54 * f} Q11 -38 0 -29 Q-11 -38 0 ${-54 * f}`, mix(C.pink, C.white, 0.4)); path('M0 -42 Q5 -35 0 -31 Q-5 -35 0 -42', '#FFFFFF'); } }); };
/** Qog'oz fonar (ko'rinishi yopiq, ichidan yoritilgan). */
export const lantern = (x, y, s, t, txt) => { const r = Math.sin(t * 1.1 + x) * 0.05; at(x, y, s, () => { line('M0 -60 V-40', C.vio, 2); glow(0, 0, 150, C.pink, 0.5); box(-15, -43, 30, 8, 3, C.ink); path('M-24 -36 Q-40 0 -24 36 L24 36 Q40 0 24 -36 Z', lin(0, -36, 0, 36, mix(C.pink, C.white, 0.5), C.pink)); for (const k of [-18, 0, 18]) line(`M${-32 + Math.abs(k) * 0.2} ${k} H${32 - Math.abs(k) * 0.2}`, al(C.pink2, 0.4), 1.4); box(-15, 35, 30, 8, 3, C.ink); line('M0 43 v18', C.pink2, 3); if (txt) hangul(txt, 0, 1, 30, C.ink); }, r); };
export const hangul = (s, x, y, size, c, a = 1, wt = 900) => { g.save(); g.globalAlpha *= a; g.font = `${wt} ${size}px "Noto Sans KR"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, x, y); g.restore(); };
export const bowl = (x, y, s, t, soup = C.white, hot = 0.5) => { if (hot > 0) steam(x, y - 36 * s, t, s, hot); at(x, y, s, () => { ell(0, 34, 62, 9, al(C.night, 0.35)); path('M-64 -14 Q-58 32 -26 34 L26 34 Q58 32 64 -14 Z', lin(-60, 0, 60, 0, mix(C.vio, C.white, 0.25), C.vio2)); ell(0, -14, 64, 17, mix(C.vio, C.white, 0.45)); ell(0, -13, 55, 13, soup); }); };
export const onggi = (x, y, s) => at(x, y, s, () => { ell(0, 2, 54, 8, al(C.night, 0.3)); path('M-32 0 Q-66 -50 -38 -98 L38 -98 Q66 -50 32 0 Z', lin(-56, 0, 56, 0, mix(C.ink, C.vio2, 0.5), mix(C.ink, C.vio2, 0.22))); line('M-51 -60 Q0 -50 51 -60', al(C.vio, 0.45), 3); ell(0, -98, 41, 9, mix(C.ink, C.vio2, 0.55)); path('M-46 -100 Q0 -124 46 -100 Q0 -90 -46 -100', mix(C.ink, C.vio, 0.36)); circ(0, -115, 6, mix(C.ink, C.vio, 0.4)); line('M-34 -74 Q-42 -50 -34 -28', al(C.white, 0.24), 5); });
export const kimchi = (x, y, s) => at(x, y, s, () => { ell(0, 16, 74, 10, al(C.night, 0.24)); path('M-74 -8 Q-62 20 -30 21 L30 21 Q62 20 74 -8 Z', '#FFFFFF'); ell(0, -8, 74, 16, C.dayCard); for (let i = 0; i < 19; i++) { const a = rnd(i + 2) * TAU; const r = Math.sqrt(rnd(i + 8)) * 48; at(Math.cos(a) * r, -16 + Math.sin(a) * r * 0.24 - (1 - r / 50) * 12, 1, () => { path('M-20 5 Q-14 -11 4 -9 Q22 -8 19 6 Q0 13 -20 5', [C.pink2, C.pink, mix(C.pink2, C.ink, 0.16)][i % 3]); line('M-13 2 Q0 -5 13 1', al(C.white, 0.65), 2.4); }, rnd(i) - 0.5); } });
export const bread = (x, y, s) => at(x, y, s, () => { ell(0, 24, 74, 9, al(C.night, 0.24)); ell(0, 20, 78, 13, '#FFFFFF'); path('M-60 18 Q-72 -34 -30 -38 Q0 -52 30 -38 Q72 -34 60 18 Z', lin(0, -46, 0, 20, mix(C.pink, C.white, 0.42), mix(C.pink, C.vio2, 0.3))); for (const k of [-26, 0, 26]) line(`M${k - 9} -28 Q${k + 6} -18 ${k + 2} -2`, al(C.white, 0.75), 5); });
export const cup = (x, y, s) => at(x, y, s, () => { ell(0, 15, 28, 5, al(C.night, 0.3)); path('M-27 -8 Q-23 15 -11 15 L11 15 Q23 15 27 -8 Z', C.vio); ell(0, -8, 27, 7, mix(C.vio, C.white, 0.4)); ell(0, -7.5, 22, 5, C.white); });
export const table = (y, c) => { g.fillStyle = lin(0, y, 0, 600, mix(c, C.white, 0.1), c); g.fillRect(-240, y, 1480, 300); box(-240, y, 1480, 5, 0, al(C.white, 0.16)); };
/** Aravacha (insonryokcho): g'ildirak a burchakka aylanadi. */
export const rickshaw = (x, y, s, a, rider) => at(x, y, s, () => { const w = mix(C.ink, C.vio2, 0.42); ell(0, 2, 84, 8, al(C.night, 0.4)); line('M-6 -66 L128 -64', mix(C.vio, C.ink, 0.35), 6); if (rider) { circ(-16, -128, 15, mix(C.pink, C.white, 0.6)); path('M-33 -130 Q-32 -147 -16 -147 Q0 -147 1 -130 Z', C.ink); path('M-38 -72 Q-36 -114 -16 -114 Q4 -114 8 -72 Z', C.pink2); } path('M-60 -72 Q-74 -150 -22 -168 Q18 -172 26 -140 Q-20 -150 -34 -72 Z', lin(0, -170, 0, -70, C.vio2, mix(C.vio2, C.ink, 0.45))); path('M-62 -78 H34 Q32 -50 6 -48 H-44 Q-60 -52 -62 -78 Z', lin(0, -80, 0, -46, mix(C.pink2, C.ink, 0.15), mix(C.pink2, C.ink, 0.45))); at(-12, -38, 1, () => { g.strokeStyle = w; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 36, 0, TAU); g.stroke(); for (let i = 0; i < 10; i++) line(`M0 0 L${Math.cos((i / 10) * TAU) * 34} ${Math.sin((i / 10) * TAU) * 34}`, al(C.vio, 0.75), 2); circ(0, 0, 6, C.vio); }, a); });
/** Yon tomondan tortayotgan odam (o'ngga). */
export const puller = (x, y, s, f, slow = 0) => at(x, y, s, () => { const w = Math.sin(f) * (1 - slow * 0.45); const coat = mix(C.vio, C.white, 0.2); const skin = mix(C.pink, C.white, 0.55); ell(0, 2, 34, 5, al(C.night, 0.35)); const leg = (k, c) => line(`M-4 -52 Q${k * 15 + 4} -30 ${k * 24 - 4} ${-5 - Math.max(0, -k) * 9}`, c, 12); leg(-w, mix(coat, C.ink, 0.3)); leg(w, mix(coat, C.ink, 0.08)); g.translate(0, -Math.abs(Math.cos(f)) * 2.5); g.rotate(0.14 + slow * 0.12); path('M-18 -50 Q-20 -96 4 -104 Q24 -100 17 -50 Q0 -42 -18 -50 Z', lin(0, -104, 0, -46, C.white, coat)); line('M4 -94 Q2 -72 -22 -62', mix(coat, C.ink, 0.12), 10); box(1, -114, 10, 13, 4, skin); circ(10, -124, 16, skin); path('M-7 -124 Q-8 -142 10 -142 Q27 -141 26 -127 Q10 -134 -7 -118 Z', C.ink); box(-7, -133, 33, 7, 3, C.pink2); });
/** Xona ichi va deraza; view — derazadan ko'rinadigan manzara. */
export const room = (x, y, w, h, wall, frame, view) => { g.fillStyle = wall; g.fillRect(-240, -140, 1480, 900); clip(`M${x} ${y} h${w} v${h} h${-w} Z`, view); g.strokeStyle = frame; g.lineWidth = 13; g.strokeRect(x, y, w, h); box(x + w / 2 - 4, y, 8, h, 0, frame); box(x, y + h * 0.36, w, 6, 0, frame); box(x - 20, y + h + 4, w + 40, 13, 5, frame); };
export const blanket = (x, y, s, t, still = false) => at(x, y, s, () => { const b = still ? 0 : Math.sin(t * 1.3) * 3; ell(0, 12, 176, 12, al(C.night, 0.4)); box(-170, -8, 340, 20, 9, mix(C.vio, C.ink, 0.42)); box(-164, -36, 82, 32, 15, C.white); ell(-116, -42, 23, 19, mix(C.pink, C.white, 0.68)); path('M-141 -36 Q-145 -68 -116 -68 Q-92 -67 -92 -50 Q-110 -58 -141 -36 Z', C.ink); path(`M-96 0 Q-96 -46 -56 -${50 + b} Q20 -${64 + b} 96 -${46 + b} Q160 -44 166 6 Z`, lin(0, -64, 0, 8, mix(C.pink2, C.vio2, 0.3), mix(C.pink2, C.ink, 0.45))); path(`M-96 0 Q-96 -46 -56 -${50 + b} Q-36 -${54 + b} -44 -20 Q-46 0 -46 2 Z`, mix(C.white, C.vio, 0.25)); });
