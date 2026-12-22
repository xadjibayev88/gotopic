// Hori'ning liboslari. `tint` — kofta rangi (chiziqli emas, 0..1 RGB): hamma animatsiyada shu rang ko'rinadi.
// Bosh kiyimli to'liq ko'rinish — alohida klip: src/mascot/clips/w_<nom>.
export type OutfitName = 'default' | 'hanbok' | 'uniform' | 'graduation' | 'detective' | 'space' | 'winter' | 'summer' | 'champion' | 'royal';
type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
export const OUTFITS: Record<OutfitName, { tint: Rgb | null }> = {
  default: { tint: null }, hanbok: { tint: rgb('#F07FB6') }, uniform: { tint: rgb('#2F3775') }, graduation: { tint: rgb('#33285F') }, detective: { tint: rgb('#B98C55') },
  space: { tint: rgb('#DAD5F2') }, winter: { tint: rgb('#3E8DEB') }, summer: { tint: rgb('#22B8A6') }, champion: { tint: rgb('#F2A91B') }, royal: { tint: rgb('#8E1F4F') },
};
export const OUTFIT_NAMES = Object.keys(OUTFITS) as OutfitName[];
