// Kiyim oldi va orqasidagi bosma: tekstura kanvasda chiziladi (chap yarmi — old, o'ng yarmi — orqa).
import { CanvasTexture, LinearFilter } from 'three';

export type Print = 'gotopic' | 'uniform' | 'hanbok' | 'gown' | 'coat' | 'space' | 'winter' | 'summer' | 'champion' | 'royal';
const W = 512, H = 391;     // bir yarim: 0.72 × 0.55 birlik
const made = new Map<Print, CanvasTexture>();

function cap(c: CanvasRenderingContext2D, x: number, y: number, s: number) {   // bitiruvchi qalpog'i
  c.beginPath(); c.moveTo(x, y - .42 * s); c.lineTo(x + s, y); c.lineTo(x, y + .42 * s); c.lineTo(x - s, y); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(x - .56 * s, y + .30 * s); c.lineTo(x, y + .54 * s); c.lineTo(x + .56 * s, y + .30 * s); c.lineTo(x + .56 * s, y + .62 * s); c.quadraticCurveTo(x, y + .96 * s, x - .56 * s, y + .62 * s); c.closePath(); c.fill();
  c.fillRect(x + .84 * s, y + .06 * s, .07 * s, .56 * s); c.beginPath(); c.arc(x + .875 * s, y + .68 * s, .1 * s, 0, 7); c.fill();
}
const DRAW: Record<Print, (c: CanvasRenderingContext2D, back: boolean) => void> = {
  gotopic(c, back) {
    c.fillStyle = '#fff'; if (back) { cap(c, 256, 190, 62); return; }
    cap(c, 256, 152, 46); c.font = '900 56px Unbounded, "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('GoTopic', 256, 262, 260);
  },
  uniform(c, back) {
    if (back) return;
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(186, 0); c.lineTo(326, 0); c.lineTo(256, 190); c.closePath(); c.fill();
    c.fillStyle = '#C8344B'; c.beginPath(); c.moveTo(240, 40); c.lineTo(272, 40); c.lineTo(282, 170); c.lineTo(256, 200); c.lineTo(230, 170); c.closePath(); c.fill();
    c.fillStyle = '#FFD23F'; [222, 270, 318].forEach((y) => { c.beginPath(); c.arc(256, y, 8, 0, 7); c.fill(); }); cap(c, 366, 170, 24);
  },
  hanbok(c, back) {
    if (back) return;
    c.strokeStyle = '#FFF7FB'; c.lineWidth = 34; c.beginPath(); c.moveTo(190, -10); c.quadraticCurveTo(250, 110, 330, 170); c.moveTo(322, -10); c.quadraticCurveTo(290, 70, 250, 118); c.stroke();
    c.fillStyle = '#E0479E'; c.beginPath(); c.moveTo(300, 150); c.lineTo(330, 146); c.lineTo(352, 372); c.lineTo(306, 378); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(300, 150); c.lineTo(322, 160); c.lineTo(284, 316); c.lineTo(248, 306); c.closePath(); c.fill();
    c.beginPath(); c.ellipse(350, 144, 46, 19, -.35, 0, 7); c.fill();
    c.fillStyle = '#FFD23F'; [[120, 230], [180, 300], [420, 260], [100, 330]].forEach(([x, y]) => { for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x + Math.cos(i * 1.257) * 9, y + Math.sin(i * 1.257) * 9, 7, 0, 7); c.fill(); } });
  },
  gown(c, back) {
    c.strokeStyle = '#B49CFF'; c.lineWidth = 40; if (back) { c.beginPath(); c.moveTo(150, 0); c.quadraticCurveTo(256, 260, 362, 0); c.stroke(); return; }
    c.beginPath(); c.moveTo(176, 0); c.lineTo(256, 190); c.lineTo(336, 0); c.stroke(); c.strokeStyle = '#FFD23F'; c.lineWidth = 7; c.beginPath(); c.moveTo(148, 0); c.lineTo(256, 236); c.lineTo(364, 0); c.moveTo(256, 236); c.lineTo(256, 391); c.stroke();
  },
  coat(c, back) {
    c.strokeStyle = '#7A5630'; c.lineWidth = 5; for (let i = -1; i < 9; i++) { c.globalAlpha = .28; c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, 391); c.moveTo(0, i * 56); c.lineTo(512, i * 56); c.stroke(); } c.globalAlpha = 1;
    c.fillStyle = '#5B3C1E'; c.fillRect(0, 292, 512, 34); if (back) return;
    c.fillStyle = '#8B6338'; c.beginPath(); c.moveTo(150, 0); c.lineTo(256, 180); c.lineTo(362, 0); c.lineTo(400, 120); c.lineTo(256, 250); c.lineTo(112, 120); c.closePath(); c.fill();
    c.fillStyle = '#FFD23F'; c.fillRect(230, 286, 52, 46); c.fillStyle = '#5B3C1E'; c.fillRect(241, 297, 30, 24);
  },
  space(c, back) {
    c.fillStyle = '#FF8FD0'; c.fillRect(0, 300, 512, 16); if (back) return;
    c.fillStyle = '#2A2F55'; c.beginPath(); c.roundRect(166, 120, 180, 112, 22); c.fill();
    c.fillStyle = '#7CF0C2'; c.fillRect(186, 144, 74, 14); c.fillStyle = '#FFD23F'; c.fillRect(186, 170, 52, 14); c.fillStyle = '#FF8FD0'; c.beginPath(); c.arc(306, 164, 17, 0, 7); c.fill(); c.fillStyle = '#B49CFF'; c.beginPath(); c.arc(306, 206, 10, 0, 7); c.fill();
    c.fillStyle = '#7B5CF0'; cap(c, 390, 150, 24);
  },
  winter(c) {
    c.fillStyle = '#fff'; for (let i = 0; i < 17; i++) { const x = i * 32; c.fillRect(x, 150 + (i % 2) * 14, 16, 16); c.fillRect(x, 250 + (i % 2) * 14, 16, 16); }
    c.strokeStyle = '#fff'; c.lineWidth = 6; for (let k = 0; k < 5; k++) { const x = 52 + k * 102; for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; c.beginPath(); c.moveTo(x - Math.cos(a) * 24, 210 - Math.sin(a) * 24); c.lineTo(x + Math.cos(a) * 24, 210 + Math.sin(a) * 24); c.stroke(); } }
  },
  summer(c) {
    [[80, 120], [230, 260], [400, 130], [120, 320], [440, 320], [260, 90]].forEach(([x, y], i) => { c.fillStyle = i % 2 ? '#fff' : '#FFD23F'; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + Math.cos(k * 1.257) * 22, y + Math.sin(k * 1.257) * 22, 17, 12, k * 1.257, 0, 7); c.fill(); } c.fillStyle = '#FF7A93'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); });
  },
  champion(c, back) {
    c.fillStyle = '#fff'; c.font = `900 ${back ? 170 : 130}px Unbounded, system-ui, sans-serif`; c.textAlign = 'center'; c.fillText('1', 256, back ? 260 : 235);
    c.fillRect(60, 40, 14, 351); c.fillRect(438, 40, 14, 351);
  },
  royal(c, back) {
    c.strokeStyle = '#FFD23F'; c.lineWidth = 9; c.beginPath(); c.arc(256, 190, 82, 0, 7); c.stroke(); c.lineWidth = 6; c.beginPath(); c.arc(256, 190, 66, 0, 7); c.stroke();
    c.fillStyle = '#FFD23F'; c.font = '900 92px "Noto Sans KR", sans-serif'; c.textAlign = 'center'; c.fillText('王', 256, 224); if (!back) { c.fillRect(0, 330, 512, 14); }
  },
};
/** Kiyim bosmasi teksturasi (bir marta chiziladi va keshlanadi). */
export function printTexture(p: Print): CanvasTexture {
  const hit = made.get(p); if (hit) return hit;
  const el = document.createElement('canvas'); el.width = W * 2; el.height = H; const c = el.getContext('2d')!;
  const paint = () => { c.clearRect(0, 0, W * 2, H); [false, true].forEach((b) => { c.save(); if (b) c.translate(W, 0); c.beginPath(); c.rect(0, 0, W, H); c.clip(); DRAW[p](c, b); c.restore(); }); };
  paint(); const t = new CanvasTexture(el); t.minFilter = LinearFilter; t.generateMipmaps = false; t.premultiplyAlpha = true; made.set(p, t);
  void document.fonts?.load('900 56px Unbounded').then(() => { paint(); t.needsUpdate = true; }).catch(() => undefined);
  return t;
}
