import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STREAK_MILESTONES } from '../components/RewardScene';
import { initialState } from '../engine/game';
import { OUTFIT_NAMES } from '../hori/outfits';
import { freshOutfits, OUTFIT_RULES, seasonal, wornOutfit } from '../hori/unlock';
import { ALIAS, toEmotion } from './alias';
import { MascotController } from './controller';
import { EMOTION_META, isMoodClip, MASCOT_EMOTIONS, MascotEmotion as E } from './emotions';
import { EVENT_RULES, type MascotEvent } from './events';

const dir = join(process.cwd(), 'src/mascot/clips');
const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8')) as Record<string, { n: number; fps: number; lift: number[] }>;

describe('mascot assets', () => {
  it('every emotion has its own video in both formats, a poster and metadata', () => {
    for (const c of [...MASCOT_EMOTIONS.map((e) => EMOTION_META[e].clip), 'walk']) {
      for (const x of ['mp4', 'webm', 'webp']) expect(existsSync(join(dir, `${c}.${x}`)), `${c}.${x}`).toBe(true);
      expect(statSync(join(dir, `${c}.mp4`)).size, c).toBeLessThan(420_000);
      expect(meta[c].lift.length, c).toBe(meta[c].n);
    }
  });
  it('every outfit has a layer and a dressed poster for all clips, so clothes never swap between emotions', () => {
    const wear = join(process.cwd(), 'src/mascot/dress'), clips = [...new Set([...MASCOT_EMOTIONS.map((e) => EMOTION_META[e].clip), 'walk'])];
    for (const o of [...OUTFIT_NAMES.filter((n) => n !== 'default'), 'newyear']) {
      const sheet = (n: string) => { expect(statSync(join(wear, `${n}.webp`)).size, n).toBeLessThan(200_000); return JSON.parse(readFileSync(join(wear, `${n}.json`), 'utf8')) as Record<string, { r: number[]; o: number[]; m: number[][]; c?: unknown[] }[]>; };
      const all = sheet(o), mood = sheet(`${o}.mood`), map = { ...all, ...mood };
      expect(Object.keys(mood).sort(), o).toEqual(clips.filter(isMoodClip).sort());
      expect(Object.keys(all).filter(isMoodClip), o).toEqual([]);
      for (const c of clips) {
        expect(existsSync(join(wear, `${o}_${c}.webp`)), `${o}_${c}`).toBe(true);
        for (const l of map[c] ?? []) { expect(l.m.length, `${o} ${c}`).toBe(meta[c].n); if (l.c) expect(l.c.length).toBe(meta[c].n); }
      }
    }
  });
  it('old emotion names all lead to a real emotion', () => {
    for (const k of Object.keys(ALIAS)) expect(MASCOT_EMOTIONS).toContain(toEmotion(k as keyof typeof ALIAS));
  });
});

describe('MascotController', () => {
  let c: MascotController;
  beforeEach(() => { vi.useFakeTimers(); c = new MascotController(); });
  afterEach(() => { vi.useRealTimers(); });

  it('plays a reaction and returns to the context', () => {
    c.emit('readStart');
    c.emit('correct');
    expect(c.get()).toMatchObject({ emotion: E.Happy, reacting: true, say: EVENT_RULES.correct.say });
    vi.advanceTimersByTime(EMOTION_META.happy.ms);
    expect(c.get()).toMatchObject({ emotion: E.Reading, reacting: false });
  });
  it('a wrong answer is sad first, then encouraging, then calm', () => {
    c.emit('wrong');
    expect(c.get().emotion).toBe(E.Sad);
    vi.advanceTimersByTime(EMOTION_META.sad.ms);
    expect(c.get().emotion).toBe(E.Motivation);
    vi.advanceTimersByTime(EMOTION_META.motivation.ms);
    expect(c.get().emotion).toBe(E.Blinking);
  });
  it('a weaker event never interrupts a stronger one', () => {
    c.emit('levelUp');
    for (const e of ['correct', 'tap', 'returned', 'lessonComplete'] as MascotEvent[]) expect(c.emit(e)).toBe(false);
    expect(c.get()).toMatchObject({ emotion: E.LevelUp, say: EVENT_RULES.levelUp.say });
  });
  it('a context change waits for the reaction to finish', () => {
    c.emit('combo');
    c.emit('listenStart');
    expect(c.get().emotion).toBe(E.Excited);
    vi.advanceTimersByTime(EMOTION_META.excited.ms);
    expect(c.get().emotion).toBe(E.Listening);
  });
  it('bubble closes by itself; quiet events say nothing', () => {
    c.emit('correct', { quiet: true });
    expect(c.get().say).toBeNull();
    c.emit('correct');
    expect(c.get().say).not.toBeNull();
    vi.advanceTimersByTime(7000);
    expect(c.get().say).toBeNull();
  });
  it('does not notify when nothing changed', () => {
    const f = vi.fn();
    c.subscribe(f);
    c.setContext(E.Blinking); c.speak(null); c.emit('browse');
    expect(f).not.toHaveBeenCalled();
    c.emit('inactive');
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('reset stops the reaction, its follow-up and the bubble', () => {
    c.emit('wrong');
    c.reset();
    vi.advanceTimersByTime(20_000);
    expect(c.get()).toMatchObject({ emotion: E.Blinking, reacting: false, say: null });
  });
  it('mistakes never end in sadness', () => {
    for (const r of Object.values(EVENT_RULES)) if (r.emotion === E.Sad && r.then) expect(EVENT_RULES[r.then].emotion).toBe(E.Motivation);
    expect(EVENT_RULES.wrong.then).toBe('cheerUp');
  });
});

describe('outfits', () => {
  it('open only from real progress; a locked one is never worn', () => {
    const s = initialState();
    expect(freshOutfits(s)).toEqual([]);
    for (const r of OUTFIT_RULES.slice(1)) expect(r.progress(s)).toBeLessThan(r.goal);
    expect(wornOutfit({ ...s, outfit: 'royal' })).toBe('default');
    expect(wornOutfit({ ...s, outfit: 'royal', xp: 5000 })).toBe('royal');
    expect(freshOutfits({ ...s, lessonsCompleted: 5 }).map((r) => r.id)).toEqual(['uniform']);
    expect(freshOutfits({ ...s, lessonsCompleted: 5, outfitsSeen: ['uniform'] })).toEqual([]);
  });
  it('streak milestones grow and the season is picked by date', () => {
    expect([...STREAK_MILESTONES].sort((a, b) => a - b)).toEqual([...STREAK_MILESTONES]);
    expect(seasonal(new Date(2026, 11, 25))).toBe('newyear');
    expect(seasonal(new Date(2026, 5, 1))).toBeUndefined();
  });
});
