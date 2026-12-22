import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { STREAK_MILESTONES } from '../components/RewardScene';
import { EMOTIONS } from './emotions';
import { initialState } from '../engine/game';
import { ON_COMBO, ON_CORRECT, ON_WRONG, ON_WRONG_AGAIN } from './names';
import { freshOutfits, OUTFIT_RULES, wornOutfit } from './unlock';

const dir = join(process.cwd(), 'src/hori');
describe('Hori', () => {
  const names = Object.keys(EMOTIONS);
  it('has at least 50 emotions, each with fallback pictures', () => {
    expect(names.length).toBeGreaterThanOrEqual(50);
    for (const n of names) for (const s of ['', '-b']) expect(existsSync(join(dir, 'stills', `${n}${s}.webp`)), n + s).toBe(true);
  });
  it('has no two identical emotions', () => {
    const seen = names.map((n) => JSON.stringify(EMOTIONS[n as keyof typeof EMOTIONS], (_, v) => (typeof v === 'function' ? String(v) : v)));
    expect(new Set(seen).size).toBe(names.length);
  });
  it('reacts to answers only with known emotions and never shames', () => {
    for (const n of [...ON_CORRECT, ...ON_COMBO, ...ON_WRONG, ...ON_WRONG_AGAIN]) expect(names).toContain(n);
    for (const n of ['crying', 'frustrated', 'disappointed']) expect([...ON_WRONG, ...ON_WRONG_AGAIN]).not.toContain(n);
  });
  it('model file is a valid GLB of sane size', () => {
    const b = readFileSync(join(dir, 'hori.glb'));
    expect(b.subarray(0, 4).toString()).toBe('glTF');
    expect(b.readUInt32LE(8)).toBe(b.length);
    expect(b.length).toBeLessThan(1_300_000);
  });
  it('outfits have pictures; milestones grow', () => {
    expect(readdirSync(join(dir, 'stills/wear')).length).toBe(20);
    expect([...STREAK_MILESTONES].sort((a, b) => a - b)).toEqual([...STREAK_MILESTONES]);
  });
  it('outfits open only from real progress; a locked one is never worn', () => {
    const s = initialState();
    expect(freshOutfits(s)).toEqual([]);
    for (const r of OUTFIT_RULES.slice(1)) expect(r.progress(s)).toBeLessThan(r.goal);
    expect(wornOutfit({ ...s, outfit: 'royal' })).toBe('default');
    expect(wornOutfit({ ...s, outfit: 'royal', xp: 5000 })).toBe('royal');
    expect(freshOutfits({ ...s, lessonsCompleted: 5 }).map((r) => r.id)).toEqual(['uniform']);
    expect(freshOutfits({ ...s, lessonsCompleted: 5, outfitsSeen: ['uniform'] })).toEqual([]);
  });
});
