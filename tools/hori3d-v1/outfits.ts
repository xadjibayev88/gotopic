// Hori'ning liboslari: model bir xil, faqat kiyim, bosma va bezaklar almashadi.
import type { Object3D } from 'three';
import type { Print } from './print';
import { cape, hem, type PropName } from './props';

export type OutfitName = 'default' | 'hanbok' | 'uniform' | 'graduation' | 'detective' | 'space' | 'winter' | 'summer' | 'champion' | 'royal';
export type Outfit = { hood: boolean; base: string; trim: string; string?: string; print: Print; pack?: string; props?: PropName[]; extra?: () => { at: 'hips' | 'chest'; o: Object3D }[] };
export const OUTFITS: Record<OutfitName, Outfit> = {
  default: { hood: true, base: '#5B2FE0', trim: '#4B22CC', string: '#EDE8FF', print: 'gotopic', pack: '#2B2738' },
  hanbok: { hood: false, base: '#FF9CCB', trim: '#FFF7FB', print: 'hanbok', props: ['gat'], extra: () => [{ at: 'hips', o: hem('#7B5CF0', .20, .50) }] },
  uniform: { hood: false, base: '#2A2F62', trim: '#FFD23F', print: 'uniform', pack: '#8B4A2F', extra: () => [{ at: 'hips', o: hem('#3B4180', .30, .42) }] },
  graduation: { hood: false, base: '#2A2150', trim: '#B49CFF', print: 'gown', props: ['gradcap'], extra: () => [{ at: 'hips', o: hem('#2A2150', .15, .47) }] },
  detective: { hood: false, base: '#B98C55', trim: '#8B6338', print: 'coat', props: ['detective'], extra: () => [{ at: 'hips', o: hem('#B98C55', .22, .46) }] },
  space: { hood: true, base: '#F1EEFF', trim: '#B49CFF', string: '#F1EEFF', print: 'space', pack: '#C9C2EE', props: ['helmet'] },
  winter: { hood: false, base: '#3E8DEB', trim: '#EAF4FF', print: 'winter', props: ['scarf', 'earmuffs'] },
  summer: { hood: false, base: '#22B8A6', trim: '#FFD23F', print: 'summer', props: ['strawhat'] },
  champion: { hood: true, base: '#F2A91B', trim: '#FFF1B8', string: '#FFFFFF', print: 'champion', props: ['medal'], extra: () => [{ at: 'chest', o: cape('#E0479E', '#FF8FD0') }] },
  royal: { hood: false, base: '#8E1F4F', trim: '#FFD23F', print: 'royal', props: ['crown'], extra: () => [{ at: 'hips', o: hem('#8E1F4F', .16, .49) }, { at: 'chest', o: cape('#5B2FE0', '#FFD23F') }] },
};
export const OUTFIT_NAMES = Object.keys(OUTFITS) as OutfitName[];
/** Boshga kiyiladigan buyumlar bir-biriga urilmasin: hissiyot buyumi libosnikidan ustun. */
export const HEADGEAR: PropName[] = ['gat', 'gradcap', 'crown', 'partyhat', 'detective', 'helmet', 'santa', 'earmuffs', 'strawhat', 'nightcap', 'headphones'];
