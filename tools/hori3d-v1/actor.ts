// Bitta tirik Hori: holat boshqaruvi (asosiy hissiyot, ustun reaksiyalar), libos, buyumlar, ko'z qisish, qarash, nafas.
import { Object3D, Mesh, type Skeleton } from 'three';
import { EMOTIONS, type Emotion, type EmotionName } from './emotions';
import { Particles } from './fx';
import { loadHori, newRig } from './load';
import { HEADGEAR, OUTFITS, type OutfitName } from './outfits';
import { printTexture } from './print';
import { buildProp, PROPS, type PropName } from './props';
import { CH, REST, Rig, type Ch, type Parts, type Pose } from './rig';

export type { Skeleton };
type Shot = { name: EmotionName; until: number; priority: number; done?: () => void };

export class Actor {
  fx = new Particles();
  base: EmotionName = 'idle';
  shot: Shot | null = null;
  outfit: OutfitName = 'default'; private worn: OutfitName | null = null;
  level = 0;                       // ovoz balandligi 0..1 (gapirish)
  look: { x: number; y: number; w: number } = { x: 0, y: 0, w: 0 };
  speed = 1; reduced = false; follow = true;
  private t = 0; private at = 0; private cur: EmotionName = 'idle';
  private props = new Map<string, Object3D>(); private shown: PropName[] = []; private wear: Object3D[] = [];
  private blinkAt = 1.4; private blinkT = 9; private twitchAt = 3; private twitch = 0; private side = 1; private lookW = 0;
  private lvl = 0; private entry = 0;
  constructor(public rig: Rig, private parts: Parts) { this.enter('idle'); }
  static async create() { const [m, r] = await Promise.all([loadHori(), newRig()]); return new Actor(r, m.parts); }

  get emotion(): EmotionName { return this.cur; }
  /** Asosiy (doimiy) hissiyot. Ustun reaksiya tugagach shunga qaytadi. */
  setBase(e: EmotionName) { if (e === this.base) return; this.base = e; if (!this.shot) this.enter(e); }
  /** Bir martalik reaksiya; pastroq ustunlikdagisi balandini to'xtata olmaydi. */
  play(e: EmotionName, ms = 2200, priority = 1, done?: () => void): boolean {
    if (this.shot && this.shot.priority > priority) return false;
    this.shot?.done?.(); this.shot = { name: e, until: this.t + ms / 1000, priority, done }; this.enter(e); return true;
  }
  replay() { this.enter(this.cur); }
  private enter(e: EmotionName) { this.cur = e; this.at = this.t; this.entry = 1; this.fx.reset(); const d: Emotion = EMOTIONS[e]; this.rig.setHand('L', d.hands?.[0] ?? 'open'); this.rig.setHand('R', d.hands?.[1] ?? 'open'); this.rig.mats.head.uniforms.uEyeType.value = d.eyes ?? 0; this.put(d.wear ?? this.outfit); this.dress(); }

  private prop(n: PropName) { let o = this.props.get(n); if (!o) { o = buildProp(n, this.parts); this.rig.slot[PROPS[n].at].add(o); this.props.set(n, o); } return o; }
  private dress() {
    const em = (EMOTIONS[this.cur] as Emotion).props ?? [], of = OUTFITS[this.worn ?? 'default'].props ?? []; const head = em.some((p) => HEADGEAR.includes(p));
    const next = [...new Set([...em, ...of.filter((p) => !(head && HEADGEAR.includes(p)))])];
    this.shown.forEach((n) => { if (!next.includes(n)) this.props.get(n)!.visible = false; });
    next.forEach((n) => { const o = this.prop(n); o.visible = true; if (!this.shown.includes(n)) o.userData.t0 = this.t; }); this.shown = next;
  }
  setOutfit(o: OutfitName) { if (o === this.outfit) return; this.outfit = o; if ((EMOTIONS[this.cur] as Emotion).wear) return; this.put(o); this.dress(); this.entry = Math.max(this.entry, .6); }
  private put(o: OutfitName) {
    if (o === this.worn) return; this.worn = o; const d = OUTFITS[o], r = this.rig;
    this.wear.forEach((w) => { w.removeFromParent(); w.traverse((x) => (x as Mesh).geometry?.dispose()); }); this.wear = [];
    r.mesh.hoodie.visible = d.hood; r.mesh.strings.visible = d.hood && !!d.string; r.mesh.shirt.visible = !d.hood; r.mesh.pack.visible = !!d.pack;
    for (const k of ['hoodie', 'shirt']) { const u = r.mats[k].uniforms; u.uBase.value.set(d.base); u.uTrim.value.set(d.trim); u.uFront.value = printTexture(d.print); u.uHasFront.value = 1; }
    if (d.string) r.mats.strings.uniforms.uString.value.set(d.string); if (d.pack) { r.mats.pack.uniforms.uBase.value.set(d.pack); r.mats.pack.uniforms.uTrim.value.set(d.pack); }
    d.extra?.().forEach(({ at, o: x }) => { r.slot[at].add(x); x.userData.at = at; this.wear.push(x); });
  }

  update(dtReal: number) {
    const dt = Math.min(.05, dtReal) * this.speed; this.t += dt; const t = this.t;
    if (this.shot && t > this.shot.until) { const s = this.shot; this.shot = null; this.enter(this.base); s.done?.(); }
    const e: Emotion = EMOTIONS[this.cur], et = t - this.at, calm = this.reduced;
    const goal = { ...REST, ...e.pose } as Record<Ch, number>;
    // nishon atrofidagi harakat ham prujina orqali o'tadi: tez qismlari ergashib silliqlanadi, keskin qismlari (sakrash) to'g'ridan
    const m: Pose = calm ? {} : e.move?.(et) ?? {}; const direct: Pose = {};
    for (const k in m) { const c = k as Ch, v = m[c]!; if (c === 'hy' || c === 'fly' || c === 'fry' || c === 'sq' || c === 'turn' || c === 'hx' || c === 'flp' || c === 'frp' || c === 'mo' || c === 'flz' || c === 'frz') direct[c] = v; else goal[c] += v; }
    // yangi holatga o'tishdagi kichik tayyorlanish: siqilib-cho'zilish
    if (this.entry > 0 && !calm) { this.rig.vel.sq += this.entry * -1.3; this.rig.vel.nup += this.entry * .25; this.entry = 0; }
    // nafas, quloq uchishi
    direct.sq = (direct.sq ?? 0) + Math.sin(t * 2.1) * .007; goal.nup += Math.sin(t * 2.1 - .6) * .006; goal.ly += Math.sin(t * 2.1) * .006; goal.ry += Math.sin(t * 2.1) * .006;
    if (t > this.twitchAt && !calm) { this.twitch = .22; this.side = Math.random() < .5 ? 1 : -1; this.twitchAt = t + 2.5 + Math.random() * 5; }
    if (this.twitch > 0) { this.twitch -= dt; const k = Math.sin(this.twitch * 45) * .22; if (this.side > 0) goal.earL += k; else goal.earR += k; }
    // qarash: barmoq tomonga ko'z, keyin bosh
    this.lookW += ((this.follow ? this.look.w : 0) - this.lookW) * Math.min(1, dt * 7); const w = this.lookW;
    if (w > .01) { goal.gx = goal.gx * (1 - w) + this.look.x * w; goal.gy = goal.gy * (1 - w) + this.look.y * w; goal.ny += this.look.x * .34 * w; goal.nx -= this.look.y * .20 * w; }
    // gapirish
    this.lvl += (this.level - this.lvl) * Math.min(1, dt * 22); if (this.lvl > .02) { direct.mo = Math.max(direct.mo ?? 0, this.lvl * 1.1 - goal.mo * .5); goal.nx -= this.lvl * .05; }
    this.rig.spring(goal, dt);
    // ko'z qisish: 0.16 s, ba'zan ikki marta
    if (e.blink !== false && this.val('eL') < .9) { if (t > this.blinkAt) { this.blinkT = 0; this.blinkAt = t + (Math.random() < .18 ? .26 : 1.8 + Math.random() * 3.2); } }
    this.blinkT += dt; const b = this.blinkT < .17 ? Math.sin((this.blinkT / .17) * Math.PI) : 0; if (b > 0) { direct.eL = (1 - this.val('eL')) * b; direct.eR = (1 - this.val('eR')) * b; direct.cvL = -b * .9; direct.cvR = -b * .9; }
    this.air = Math.min(direct.fly ?? 0, direct.fry ?? 0); this.rig.apply(direct, calm ? 0 : t);
    const sitting = this.val('hy') < -.13; this.wear.forEach((x) => { if (x.userData.at === 'hips') x.visible = !sitting; });
    this.shown.forEach((n) => { const o = this.props.get(n)!, k = t - (o.userData.t0 ?? 0); const d = PROPS[n] as { tick?: (o: Object3D, t: number) => void }; d.tick?.(o, k); if (n !== 'cub') { const s = k < .32 ? 1 - Math.pow(1 - k / .32, 3) : 1; o.scale.setScalar(Math.max(.001, s)); } });
    this.fx.step(e.fx, et, dt, calm);
  }
  /** Oyoqlar yerdan necha birlik ko'tarilgan (soya uchun). */
  air = 0;
  private val(c: Ch) { return this.rig.val[c]; }
  /** Bir zumda yakuniy holatga keltiradi (surat olish uchun). */
  settle(sec = 1.6) { const g = this.rig; g.snap({ ...REST, ...(EMOTIONS[this.cur] as Emotion).pose } as Record<Ch, number>); for (let i = 0; i < sec * 60; i++) this.update(1 / 60); }
  settleNow() { this.rig.snap({ ...REST, ...(EMOTIONS[this.cur] as Emotion).pose } as Record<Ch, number>); this.entry = 0; }
  dispose() { this.shot = null; this.rig.shells.forEach((x) => x.dispose()); Object.values(this.rig.mats).forEach((x) => x.dispose()); this.rig.root.removeFromParent(); }
}
export const channelCount = CH.length;
