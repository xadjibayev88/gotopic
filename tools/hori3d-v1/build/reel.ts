// Namuna rolik kadrlari: reel.cjs shu sahifani ochib, harakatlarni kadrma-kadr (24 kadr/s) chizadi.
import '@fontsource/unbounded/800.css'; import { mount, setTier, show } from '../../src/hori/stage'; import type { View } from '../../src/hori/stage';
await document.fonts.load('800 40px Unbounded'); setTier(0, false);
const N = 720, cv = document.createElement('canvas'), out = document.createElement('canvas'); out.width = out.height = N; const c = out.getContext('2d')!; let v: View;
(window as any).start = async (e: string, outfit: string) => { v ??= await mount(cv, { size: 470, frame: 'full', emotion: 'idle', outfit: outfit as never }); show(v, false); const a = v.actor; a.follow = false; a.setOutfit(outfit as never); a.setBase('idle'); a.settle(.3); a.setBase(e as never); a.replay(); };
(window as any).step = (title: string) => {
  v.actor.update(1 / 24); v.render(); const g = c.createLinearGradient(0, 0, N, N); g.addColorStop(0, '#F3F1FB'); g.addColorStop(1, '#D9D0FA'); c.fillStyle = g; c.fillRect(0, 0, N, N);
  const w = 760, h = w * (cv.height / cv.width); c.drawImage(cv, (N - w) / 2, 625 - h * .93, w, h); c.fillStyle = '#1A1640'; c.font = '800 34px Unbounded'; c.textAlign = 'center'; c.fillText(title, N / 2, 685); return out.toDataURL('image/jpeg', .9);
};
document.title = 'ok';
