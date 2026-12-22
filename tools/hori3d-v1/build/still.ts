// Suratxona: stills.cjs shu sahifani ochib, har holatni bitta kadrga chizadi.
import { mount, setTier, show } from '../../src/hori/stage'; import { EMOTION_NAMES } from '../../src/hori/emotions'; import { OUTFIT_NAMES } from '../../src/hori/outfits';
await document.fonts.ready; Object.assign(window, { names: EMOTION_NAMES, outfits: OUTFIT_NAMES });
const cv = document.createElement('canvas'); document.body.append(cv);
(window as any).shot = async (e: string, frame: 'full' | 'bust', px: number, sec: number, outfit = 'default') => { const v = await mount(cv, { size: px, frame, emotion: 'idle', outfit: outfit as never }); show(v, false); setTier(0, false); Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true }); const a = v.actor; a.follow = false; a.setBase(e as never); a.replay(); a.fx.list = []; a.settle(sec); v.render(); const o = cv.toDataURL('image/webp', .84); (await import('../../src/hori/stage')).unmount(v); return o; };
document.title = 'ok';
