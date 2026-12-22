// hori.glb ni bir marta yuklab, har maskotga alohida skelet beradi (to'r va xotira umumiy).
import { Skeleton, type Bone, type Mesh, type Object3D, type SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import url from './hori.glb?url';
import { Rig, type Parts } from './rig';

type Model = { parts: Parts; skeleton: Skeleton; hips: Bone };
let model: Promise<Model> | null = null;
export function loadHori(): Promise<Model> {
  return (model ??= new GLTFLoader().loadAsync(url).then((g) => {
    const parts: Parts = {}; let skeleton: Skeleton | null = null;
    g.scene.traverse((o: Object3D) => { const m = o as Mesh; if (m.isMesh) parts[m.name.replace(/^g_|_\d+$/g, '')] = m.geometry; if ((o as SkinnedMesh).isSkinnedMesh) skeleton ??= (o as SkinnedMesh).skeleton; });
    if (!skeleton) throw new Error('hori.glb: skelet topilmadi');
    return { parts, skeleton, hips: (skeleton as Skeleton).bones.find((b) => b.name === 'hips')! };
  }).catch((e) => { model = null; throw e; }));
}
export async function newRig(): Promise<Rig> {
  const m = await loadHori();
  const hips = m.hips.clone(true), all: Record<string, Bone> = {};
  hips.traverse((o) => { all[o.name] = o as Bone; });
  return new Rig(m.parts, new Skeleton(m.skeleton.bones.map((b) => all[b.name]), m.skeleton.boneInverses), hips);
}
