// Hori'ning skeleti: prujinali kanallar → suyaklar. Qo'l va oyoqlar nishonga cho'ziladi (IK), shuning uchun hissiyotlar
// orasidagi o'tish doim uzluksiz: har kanal o'z prujinasi bilan yangi joyiga boradi va ergashib tinchlanadi.
import { Group, InstancedBufferGeometry, Matrix4, Mesh, Object3D, Quaternion, Skeleton, SkinnedMesh, Vector3, type Bone, type BufferGeometry, type ShaderMaterial } from 'three';
import { horiMaterial, KIND } from './material';

/** Barcha kanallar va tinch holatdagi qiymatlari. Qo'l nishoni ko'krakka nisbatan (tinch holat koordinatasida), chap — +x. */
export const REST = {
  hx: 0, hy: 0, hz: 0, hrx: 0, hry: 0, hrz: 0, sq: 0, turn: 0,
  crx: 0, cry: 0, crz: 0, nx: 0, ny: 0, nz: 0, nup: 0,
  earL: 0, earR: 0, earF: 0,
  lx: .50, ly: .56, lz: .10, lfx: .35, lfy: -.9, lfz: .15, lpx: -1, lpy: 0, lpz: -.25, lel: 0,
  rx: -.50, ry: .56, rz: .10, rfx: -.35, rfy: -.9, rfz: .15, rpx: 1, rpy: 0, rpz: -.25, rel: 0,
  flx: .20, fly: 0, flz: 0, flp: 0, frx: -.20, fry: 0, frz: 0, frp: 0,
  tl: 0, ts: 0, tc: 0,
  eL: 0, eR: 0, cvL: 1, cvR: 1, wide: 1, lid: 0, bLy: 0, bLa: 0, bRy: 0, bRa: 0,
  mo: 0, ms: .55, mw: 1, mr: 0, gx: 0, gy: 0, pup: .6, blush: 0, tear: 0, tng: 0,
};
export type Ch = keyof typeof REST;
export type Pose = Partial<Record<Ch, number>>;
export const CH = Object.keys(REST) as Ch[];
// [bikrlik, so'nish]: yuz tez, bosh va qo'l biroz sakrab, quloq va dum ergashib
const K: Partial<Record<Ch, [number, number]>> = {};
const grp = (k: number, d: number, ...c: Ch[]) => c.forEach((x) => { K[x] = [k, d]; });
grp(420, 34, 'eL', 'eR', 'cvL', 'cvR', 'wide', 'lid', 'bLy', 'bLa', 'bRy', 'bRa', 'mo', 'ms', 'mw', 'mr', 'gx', 'gy', 'pup');
grp(170, 17, 'nx', 'ny', 'nz', 'nup', 'crx', 'cry', 'crz');
grp(190, 18, 'lx', 'ly', 'lz', 'rx', 'ry', 'rz', 'lel', 'rel'); grp(150, 19, 'lfx', 'lfy', 'lfz', 'lpx', 'lpy', 'lpz', 'rfx', 'rfy', 'rfz', 'rpx', 'rpy', 'rpz');
grp(210, 11, 'earL', 'earR', 'earF'); grp(90, 9, 'tl', 'ts', 'tc'); grp(30, 11, 'blush', 'tear'); grp(260, 14, 'sq');
const DEF: [number, number] = [150, 19];

export type Hand = 'open' | 'fist' | 'thumb' | 'point';
export type Parts = Record<string, BufferGeometry>;
const HAND_MESH: Record<Hand, string> = { open: 'handOpen', fist: 'handFist', thumb: 'handThumb', point: 'handPoint' };

const v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), v4 = new Vector3(), q1 = new Quaternion(), q2 = new Quaternion(), m1 = new Matrix4();
const X = new Vector3(), Y = new Vector3(), Z = new Vector3();

export class Rig {
  root = new Group();
  bones: Record<string, Bone> = {};
  mats: Record<string, ShaderMaterial> = {};
  shells: InstancedBufferGeometry[] = [];
  val = {} as Record<Ch, number>;
  vel = {} as Record<Ch, number>;
  hands: Record<'L' | 'R', Partial<Record<Hand, Mesh>>> = { L: {}, R: {} };
  mesh: Record<string, Mesh> = {};
  /** Buyumlar ulanadigan joylar. */
  slot: Record<'head' | 'chest' | 'hips' | 'handL' | 'handR' | 'world', Object3D>;
  private rest: Record<string, Vector3> = {};
  private dir: Record<string, Vector3> = {};

  constructor(parts: Parts, skeleton: Skeleton, hips: Bone) {
    CH.forEach((c) => { this.val[c] = REST[c]; this.vel[c] = 0; });
    skeleton.bones.forEach((b) => { this.bones[b.name] = b; this.rest[b.name] = b.position.clone(); });
    this.root.add(hips);
    const mk = (name: string, kind: number, fur: boolean) => {
      const m = this.mats[name] ??= horiMaterial(kind);
      const g = new InstancedBufferGeometry().copy(parts[name] as InstancedBufferGeometry); g.instanceCount = 1;
      if (fur) this.shells.push(g);
      return [g, m] as const;
    };
    const skinned = (name: string, kind: number, fur: boolean) => {
      const [g, m] = mk(name, kind, fur); const s = new SkinnedMesh(g, m); s.bind(skeleton, new Matrix4()); s.frustumCulled = false; this.root.add(s); this.mesh[name] = s; return s;
    };
    const rigid = (name: string, kind: number, fur: boolean, to: Object3D, flip = false) => {
      const [g, m] = mk(name, kind, fur); const s = new Mesh(g, m); s.scale.set(flip ? -2 : 2, 2, 2); s.frustumCulled = false; to.add(s); this.mesh[name + (flip ? 'R' : '')] = s; return s;
    };
    skinned('legs', KIND.fur, true); skinned('tail', KIND.fur, true); skinned('hoodie', KIND.cloth, false); skinned('shirt', KIND.cloth, false); skinned('strings', KIND.cloth, false); skinned('pack', KIND.cloth, false);
    rigid('head', KIND.head, true, this.bones.head);
    rigid('ear', KIND.fur, true, this.bones.earL).rotation.z = -.42; const er = rigid('ear', KIND.fur, true, this.bones.earR, true); er.rotation.z = .42;
    (['L', 'R'] as const).forEach((s) => (Object.keys(HAND_MESH) as Hand[]).forEach((h) => { const m = rigid(HAND_MESH[h], KIND.fur, true, this.bones['hand' + s], s === 'R'); m.visible = h === 'open'; this.hands[s][h] = m; }));
    this.mats.hoodie.uniforms.uTrim.value.set('#4B22CC'); this.mats.pack.uniforms.uBase.value.set('#2B2738'); this.mats.pack.uniforms.uTrim.value.set('#2B2738');
    ([['armL', 'foreL'], ['foreL', 'handL'], ['armR', 'foreR'], ['foreR', 'handR'], ['legL', 'footL'], ['legR', 'footR']] as const).forEach(([a, b]) => { this.dir[a] = this.rest[b].clone().normalize(); });
    const sl = (b: Object3D) => { const o = new Object3D(); b.add(o); return o; };
    this.slot = { head: sl(this.bones.head), chest: sl(this.bones.chest), hips: sl(this.bones.hips), handL: sl(this.bones.handL), handR: sl(this.bones.handR), world: sl(this.root) };
  }

  setHand(side: 'L' | 'R', h: Hand) { (Object.keys(HAND_MESH) as Hand[]).forEach((k) => { this.hands[side][k]!.visible = k === h; }); }
  /** Mo'yna qatlamlari soni (0 — silliq, kuchsiz telefonlar uchun). */
  setShells(n: number) {
    this.shells.forEach((g) => { g.instanceCount = n + 1; });
    Object.values(this.mats).forEach((m) => { if (m.uniforms.uKind.value < 2) m.uniforms.uShells.value = n; });
  }

  /** Prujinalar: `target` ga bir qadam. */
  spring(target: Record<Ch, number>, dt: number) {
    const n = Math.max(1, Math.ceil(dt / .009)), h = dt / n;
    for (const c of CH) { const [k, d] = K[c] ?? DEF; let x = this.val[c], v = this.vel[c]; const t = target[c]; for (let i = 0; i < n; i++) { v += (k * (t - x) - d * v) * h; x += v * h; } this.val[c] = x; this.vel[c] = v; }
  }
  snap(target: Record<Ch, number>) { for (const c of CH) { this.val[c] = target[c]; this.vel[c] = 0; } }

  private arm(s: 'L' | 'R', w: Record<Ch, number>) {
    const k = s === 'L' ? 'l' : 'r', sg = s === 'L' ? 1 : -1;
    const up = this.bones['arm' + s], fo = this.bones['fore' + s], ha = this.bones['hand' + s];
    const S = v1.copy(this.rest['arm' + s]);
    const T = v2.set(w[(k + 'x') as Ch], w[(k + 'y') as Ch] - .68, w[(k + 'z') as Ch]).sub(S);
    let l1 = this.rest['fore' + s].length(), l2 = this.rest['hand' + s].length(); const D = Math.max(T.length(), .06);
    const st = Math.min(1.75, Math.max(1, D / ((l1 + l2) * .985))); l1 *= st; l2 *= st; const d = Math.min(D, (l1 + l2) * .999);
    const dirT = v3.copy(T).normalize();
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const pole = v4.set(sg * (.75 + w[(k + 'el') as Ch]), -.55 + w[(k + 'el') as Ch] * .9, -.35); pole.addScaledVector(dirT, -pole.dot(dirT)).normalize();
    const E = X.copy(dirT).multiplyScalar(a).addScaledVector(pole, r);
    const u = Y.copy(E).normalize(), f = Z.copy(dirT).multiplyScalar(d).sub(E).normalize();
    up.quaternion.setFromUnitVectors(this.dir['arm' + s], u);
    fo.position.copy(this.rest['fore' + s]).multiplyScalar(st); ha.position.copy(this.rest['hand' + s]).multiplyScalar(st);
    q1.setFromUnitVectors(this.dir['fore' + s], f); fo.quaternion.copy(q2.copy(up.quaternion).invert()).multiply(q1);
    // panja: barmoqlar yo'nalishi va kaft tomoni
    const fy = Y.set(w[(k + 'fx') as Ch], w[(k + 'fy') as Ch], w[(k + 'fz') as Ch]).normalize(), pz = Z.set(w[(k + 'px') as Ch], w[(k + 'py') as Ch], w[(k + 'pz') as Ch]);
    pz.addScaledVector(fy, -pz.dot(fy)).normalize(); const px = X.crossVectors(fy, pz);
    m1.makeBasis(px, fy, pz); ha.quaternion.copy(q1.invert()).multiply(q2.setFromRotationMatrix(m1));
  }
  private leg(s: 'L' | 'R', w: Record<Ch, number>) {
    const k = s === 'L' ? 'fl' : 'fr', b = this.bones['leg' + s], f = this.bones['foot' + s];
    const T = v1.set(w[(k + 'x') as Ch], w[(k + 'y') as Ch] + .10, w[(k + 'z') as Ch] + .03);
    this.bones.hips.updateMatrix(); T.applyMatrix4(m1.copy(this.bones.hips.matrix).invert()).sub(b.position);
    const L = this.rest['foot' + s].length(), D = Math.max(.12, Math.min(T.length(), L * 1.7));
    b.quaternion.setFromUnitVectors(this.dir['leg' + s], T.normalize()); f.position.copy(this.rest['foot' + s]).multiplyScalar(D / L);
    q1.copy(this.bones.hips.quaternion).multiply(b.quaternion).invert(); f.quaternion.copy(q1).multiply(q2.setFromAxisAngle(v2.set(1, 0, 0), w[(k + 'p') as Ch]));
  }

  /** Kanallarni suyak va shader'ga yozadi. `add` — animatsiyaning prujinadan tashqari qo'shimchasi. */
  apply(add: Pose, t: number) {
    const w = {} as Record<Ch, number>; for (const c of CH) w[c] = this.val[c] + (add[c] ?? 0);
    const b = this.bones, sq = Math.max(-.35, Math.min(.35, w.sq));
    this.root.rotation.y = w.turn; this.root.scale.set(1 - sq * .5, 1 + sq, 1 - sq * .5);
    b.hips.position.set(w.hx, this.rest.hips.y + w.hy, w.hz); b.hips.rotation.set(w.hrx, w.hry, w.hrz);
    b.chest.rotation.set(w.crx, w.cry, w.crz);
    b.head.position.copy(this.rest.head); b.head.position.y += w.nup + .035; b.head.rotation.set(w.nx, w.ny, w.nz, 'YXZ');
    b.earL.rotation.set(w.earF, 0, -w.earL); b.earR.rotation.set(w.earF, 0, w.earR);
    this.arm('L', w); this.arm('R', w); this.leg('L', w); this.leg('R', w);
    for (let i = 0; i < 6; i++) { const k = i / 5; b['tail' + i].rotation.set(-w.tl * .22 + Math.sin(t * 2.1 - i * .7) * .03, w.ts * (.18 + k * .16) + Math.sin(t * 1.7 - i * .62) * (.05 + k * .09), w.tc * .25 * k); }
    const u = this.mats.head.uniforms, cl = (x: number, a = 0, c = 1) => Math.max(a, Math.min(c, x));
    u.uEyeL.value.set(cl(w.eL), w.cvL, w.wide, w.lid); u.uEyeR.value.set(cl(w.eR), w.cvR, w.wide, w.lid);
    u.uBrow.value.set(w.bLy, w.bLa, w.bRy, w.bRa); u.uMouth.value.set(cl(w.mo, 0, 1.2), w.ms, w.mw, cl(w.mr));
    u.uGaze.value.set(cl(w.gx, -1, 1), cl(w.gy, -1, 1)); u.uPupil.value = w.pup; u.uBlush.value = cl(w.blush); u.uTear.value = cl(w.tear); u.uTongue.value = w.tng;
  }
}
