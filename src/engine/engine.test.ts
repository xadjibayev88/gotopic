import { describe, expect, it } from 'vitest';
import { ALL_LESSONS, COURSE } from '../data/course';
import { buildLesson, buildPractice, clozeOf, makeSentenceExercise, withoutNotes } from './exercises';
import { evaluate } from './evaluate';
import { checkAnswer, normalize, tokenize } from './text';
import { rng } from './random';
import {
  applySession,
  grantOnce,
  libraryOf,
  patchBook,
  patchClip,
  pendingLevel,
  saveWord,
  xpLevel,
  buyFreeze,
  buyHeartRefill,
  HEART_REGEN_MS,
  initialState,
  leagueStandings,
  loseHeart,
  MAX_HEARTS,
  nodeState,
  buildPath,
  reconcileStreak,
  regenHearts,
  rolloverLeague,
  type SessionResult,
} from './game';
import { weekId } from './time';

const lessonResult = (lessonId: string, mistakes = 0): SessionResult => ({
  kind: 'lesson',
  lessonId,
  total: 12,
  firstTryCorrect: 12 - mistakes,
  mistakesCount: mistakes,
  bestCombo: 12 - mistakes,
  durationMs: 120_000,
  wordResults: [{ fr: 'bonjour', correct: true }],
  mistakeRefs: [],
  fixedRefs: [],
});

describe('text', () => {
  it("normalizes Uzbek apostrophes and punctuation", () => {
    expect(normalize("Yo‘q, rahmat!")).toBe(normalize("yo'q rahmat"));
    expect(normalize('Quel âge as-tu ?')).toBe('quel âge as tu');
  });
  it('accepts accent-less French as accent verdict', () => {
    expect(checkAnswer('je suis etudiant', ['Je suis étudiant.']).verdict).toBe('accent');
  });
  it('accepts single typos in longer answers', () => {
    expect(checkAnswer('Men talabamn', ['Men talabaman.']).verdict).toBe('typo');
    expect(checkAnswer('Men oqituvchi', ['Men talabaman.']).verdict).toBe('wrong');
  });
  it('accepts alternatives', () => {
    expect(checkAnswer('Ismim Ali', ['Mening ismim Ali.', 'Ismim Ali.']).verdict).toBe('correct');
  });
  it('accepts any meaning of a multi-meaning answer ("tish; ikki")', () => {
    expect(checkAnswer('Ikki', ['tish; ikki']).verdict).toBe('correct');
    expect(checkAnswer('tish', ['tish; ikki']).verdict).toBe('correct');
    expect(checkAnswer('tish ikki', ['tish; ikki']).verdict).toBe('correct');
    expect(checkAnswer('ng', ['– / ng']).verdict).toBe('correct');
    expect(checkAnswer('ikki', ['ikki (2)']).verdict).toBe('correct');
    expect(checkAnswer('uch', ['tish; ikki']).verdict).toBe('wrong');
  });
});

describe('course content', () => {
  it('has unique lesson ids and enough material', () => {
    const ids = ALL_LESSONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of ALL_LESSONS) {
      expect(l.words.length).toBeGreaterThanOrEqual(4);
      expect(l.sentences.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('every sentence can be built from its word bank in both directions', () => {
    const r = rng(1);
    for (const u of COURSE) {
      const pool = u.lessons.flatMap((l) => l.sentences);
      const vocab = u.lessons.flatMap((l) => l.words);
      for (const s of pool) {
        for (const kind of ['build-fr2uz', 'build-uz2fr', 'listen'] as const) {
          const ex = makeSentenceExercise(kind, s, pool, vocab, r);
          if (ex.kind !== 'build' && ex.kind !== 'listen') throw new Error('kind');
          const target = ex.kind === 'build' && ex.dir === 'fr2uz' ? withoutNotes(s.uz) : s.fr;
          const needed = tokenize(target);
          const bank = ex.tokens.slice();
          for (const t of needed) {
            const i = bank.indexOf(t);
            expect(i, `${t} missing in bank for "${target}"`).toBeGreaterThanOrEqual(0);
            bank.splice(i, 1);
          }
          expect(evaluate(ex, { kind: 'tokens', text: needed.join(' ') }).correct).toBe(true);
          // Distraktorlar javob so'zlarini takrorlamasligi kerak
          expect(ex.tokens.length).toBeGreaterThan(needed.length);
        }
      }
    }
  });

  it('generates valid lessons for every lesson and level', () => {
    for (const u of COURSE)
      for (const l of u.lessons)
        for (const level of [0, 1, 3]) {
          const exs = buildLesson(l, u, { level, tts: true, rand: rng(level + 7) });
          expect(exs.length).toBeGreaterThanOrEqual(10);
          for (const ex of exs) {
            expect(ex).toBeTruthy();
            if (ex.kind === 'pick') {
              expect(ex.options.map((o) => o.fr)).toContain(ex.word.fr);
              expect(new Set(ex.options.map((o) => o.uz)).size).toBe(ex.options.length);
              expect(evaluate(ex, { kind: 'pick', fr: ex.word.fr }).correct).toBe(true);
            }
            if (ex.kind === 'choose') {
              expect(ex.options).toContain(ex.answer);
              expect(new Set(ex.options.map(normalize)).size).toBe(ex.options.length);
            }
            if (ex.kind === 'match') {
              expect(ex.pairs.length).toBeGreaterThanOrEqual(4);
              expect(new Set(ex.pairs.map((p) => p.uz)).size).toBe(ex.pairs.length);
            }
            if (ex.kind === 'type') expect(evaluate(ex, { kind: 'type', text: ex.accepted[0] }).correct).toBe(true);
          }
        }
  });

  it('builds practice sessions', () => {
    const words = COURSE[0].lessons.flatMap((l) => l.words);
    const sents = COURSE[0].lessons.flatMap((l) => l.sentences);
    const exs = buildPractice(words.slice(0, 5), sents.slice(0, 6), words, sents, { rand: rng(3), tts: false });
    expect(exs.length).toBeGreaterThanOrEqual(10);
    expect(exs.some((e) => e.kind === 'listen')).toBe(false);
  });
});

describe('game', () => {
  it('hearts regenerate over time', () => {
    let s = initialState(0);
    s = loseHeart(loseHeart(s, 0), 0);
    expect(s.hearts).toBe(MAX_HEARTS - 2);
    s = regenHearts(s, HEART_REGEN_MS + 10);
    expect(s.hearts).toBe(MAX_HEARTS - 1);
    s = regenHearts(s, HEART_REGEN_MS * 5);
    expect(s.hearts).toBe(MAX_HEARTS);
  });

  it('streak continues on consecutive days and resets after a gap', () => {
    let s = initialState();
    s = applySession(s, lessonResult('u1l1'), new Date(2026, 10, 2, 10)).state;
    expect(s.streak).toBe(1);
    s = applySession(s, lessonResult('u1l2'), new Date(2026, 10, 2, 18)).state;
    expect(s.streak).toBe(1);
    s = applySession(s, lessonResult('u1l3'), new Date(2026, 10, 3, 9)).state;
    expect(s.streak).toBe(2);
    expect(reconcileStreak(s, new Date(2026, 10, 6)).streak).toBe(0);
  });

  it('streak freeze covers a missed day', () => {
    let s = initialState();
    s = applySession(s, lessonResult('u1l1'), new Date(2026, 10, 2, 10)).state;
    s = { ...s, gems: 1000 };
    s = buyFreeze(s)!;
    const r = reconcileStreak(s, new Date(2026, 10, 4, 8));
    expect(r.streak).toBe(1);
    expect(r.streakFreezes).toBe(0);
    expect(applySession(r, lessonResult('u1l2'), new Date(2026, 10, 4, 9)).state.streak).toBe(2);
  });

  it('rewards perfect lessons and tracks daily goal', () => {
    const s = initialState();
    const { state, reward } = applySession({ ...s, dailyGoal: 10 }, lessonResult('u1l1'), new Date(2026, 10, 2));
    expect(reward.perfect).toBe(true);
    expect(reward.xp).toBeGreaterThanOrEqual(15);
    expect(reward.goalReachedNow).toBe(true);
    expect(state.lessonsDone.u1l1).toBe(1);
    expect(reward.newAchievements).toContain('first');
  });

  it('unlocks the path sequentially', () => {
    let s = initialState();
    const path = buildPath(0);
    expect(nodeState(s, path[0])).toBe('active');
    expect(nodeState(s, path[1])).toBe('locked');
    s = applySession(s, lessonResult('u1l1')).state;
    expect(nodeState(s, path[0])).toBe('done');
    expect(nodeState(s, path[1])).toBe('active');
  });

  it('league promotes winners at week rollover', () => {
    const mon = new Date(2026, 10, 2, 12);
    let s = initialState(mon.getTime());
    s = { ...s, league: { tier: 0, weekId: weekId(mon), weeklyXp: 100000 } };
    const next = rolloverLeague(s, new Date(2026, 10, 10, 12));
    expect(next.league.tier).toBe(1);
    expect(next.league.lastResult?.rank).toBe(1);
    expect(next.league.weeklyXp).toBe(0);
    expect(leagueStandings(next.league, new Date(2026, 10, 10, 12), 'Siz', '🐯', [{ id: 'u1', name: 'Ali', avatar: '🦊', xp: 5, isMe: false }]).map((r) => r.name)).toEqual(['Ali', 'Siz']);
  });

  it('shop purchases spend gems', () => {
    const s = loseHeart(initialState());
    const r = buyHeartRefill({ ...s, gems: 400 })!;
    expect(r.hearts).toBe(MAX_HEARTS);
    expect(r.gems).toBe(50);
    expect(buyHeartRefill({ ...s, gems: 10 })).toBeNull();
  });
});

import { buyXpBoost, canRepairStreak, claimQuest, dailyQuests, repairStreak, todayDaily, STREAK_REPAIR_COST } from './game';

describe('daily quests, boost and streak repair', () => {
  it('picks 3 stable quests per day, xp first', () => {
    const a = dailyQuests('2026-11-22', 30);
    expect(a).toHaveLength(3);
    expect(a[0].id).toBe('xp');
    expect(a[0].goal).toBeGreaterThanOrEqual(30);
    expect(dailyQuests('2026-11-22', 30).map((q) => q.id)).toEqual(a.map((q) => q.id));
    expect(new Set(a.map((q) => q.id)).size).toBe(3);
  });

  it('tracks progress and pays each quest once, plus the all-done bonus', () => {
    const day = new Date(2026, 10, 22, 12);
    let s = initialState(day.getTime());
    for (const id of ['u1l1', 'u1l2', 'u1l3']) s = applySession(s, lessonResult(id), day).state;
    const d = todayDaily(s, day);
    expect(d.lessons).toBe(3);
    expect(d.xp).toBeGreaterThan(0);
    const quests = dailyQuests(d.day, s.dailyGoal);
    const before = s.gems;
    const xpQ = claimQuest(s, 'xp', day);
    expect(xpQ.gems).toBe(quests[0].reward);
    expect(claimQuest(xpQ.state, 'xp', day).gems).toBe(0);
    expect(claimQuest(xpQ.state, 'all', day).gems).toBe(0); // hali hammasi bajarilmagan
    expect(xpQ.state.gems).toBe(before + quests[0].reward);
  });

  it('doubles XP while a boost is active', () => {
    const day = new Date(2026, 10, 22, 12);
    const s = { ...initialState(day.getTime()), gems: 500 };
    const boosted = buyXpBoost(s, day.getTime())!;
    expect(boosted.gems).toBe(400);
    const normal = applySession(s, lessonResult('u1l1'), day).reward.xp;
    const doubled = applySession(boosted, lessonResult('u1l1'), day).reward.xp;
    expect(doubled).toBe(normal * 2);
    expect(buyXpBoost({ ...s, gems: 10 })).toBeNull();
  });

  it('repairs a lost streak within 2 days', () => {
    let s = initialState();
    s = applySession(s, lessonResult('u1l1'), new Date(2026, 10, 1, 10)).state;
    s = applySession(s, lessonResult('u1l2'), new Date(2026, 10, 2, 10)).state;
    s = applySession(s, lessonResult('u1l3'), new Date(2026, 10, 3, 10)).state;
    s = reconcileStreak(s, new Date(2026, 10, 6, 9));
    expect(s.streak).toBe(0);
    expect(s.lostStreak?.value).toBe(3);
    expect(canRepairStreak(s, new Date(2026, 10, 7))).toBe(true);
    expect(canRepairStreak(s, new Date(2026, 10, 10))).toBe(false);
    const paid = repairStreak({ ...s, gems: 1000 }, false, new Date(2026, 10, 6, 10))!;
    expect(paid.streak).toBe(3);
    expect(paid.gems).toBe(1000 - STREAK_REPAIR_COST);
    expect(applySession(paid, lessonResult('u1l4'), new Date(2026, 10, 6, 11)).state.streak).toBe(4);
    expect(repairStreak({ ...s, gems: 0 }, false, new Date(2026, 10, 6))).toBeNull();
    expect(repairStreak({ ...s, gems: 0 }, true, new Date(2026, 10, 6))?.streak).toBe(3); // Super — bepul
  });
});

import { claimStreakGoal, grantSuperFreeze, markRecapSeen, MAX_FREEZES, pendingRecap, setStreakGoal } from './game';
describe('super monthly freeze', () => {
  it('grants one freeze per month, capped', () => {
    const s = initialState();
    const a = grantSuperFreeze(s, new Date(2026, 10, 5));
    expect(a.streakFreezes).toBe(1);
    expect(grantSuperFreeze(a, new Date(2026, 10, 28)).streakFreezes).toBe(1);
    const b = grantSuperFreeze(a, new Date(2026, 11, 1));
    expect(b.streakFreezes).toBe(2);
    expect(grantSuperFreeze(b, new Date(2027, 0, 1)).streakFreezes).toBe(MAX_FREEZES);
  });
});

describe('qiyin mashqlar', () => {
  it("bo'sh joy: fe'l yashiriladi, ism yashirilmaydi", () => {
    const c = clozeOf('Quand Malika était petite, elle jouait dans le jardin.', () => 0.99)!;
    expect(c.display).toContain('_____');
    expect(c.display).toContain('Malika');
    expect('Quand Malika était petite, elle jouait dans le jardin.').toBe(c.display.replace('_____', c.answer));
  });
  it('yuqori darajada cloze va diktant chiqadi', () => {
    const base = COURSE.find((x) => x.lessons.length >= 4)!;
    const u = { ...base, level: 'B2' as const };
    const exs = buildLesson(u.lessons[3], u, { level: 1, tts: true, rand: rng(5) });
    const modes = exs.filter((e) => e.kind === 'type').map((e) => (e as { mode?: string }).mode ?? 'translate');
    expect(modes.some((m) => m === 'cloze' || m === 'dictation')).toBe(true);
    expect(exs.length).toBeGreaterThanOrEqual(13);
  });
});

describe('mukofot ikki marta berilmaydi', () => {
  const day = new Date(2026, 10, 2, 10);
  it("dars qayta o'tilsa XP ham, tanga ham qo'shilmaydi, lekin yulduz va so'zlar yangilanadi", () => {
    const first = applySession(initialState(), lessonResult('u1l1'), day);
    const again = applySession(first.state, lessonResult('u1l1'), day);
    expect(first.reward.xp).toBeGreaterThan(0);
    expect(again.reward).toMatchObject({ xp: 0, gems: 0, repeat: true });
    expect(again.state.xp).toBe(first.state.xp);
    expect(again.state.gems).toBe(first.state.gems);
    expect(again.state.league.weeklyXp).toBe(first.state.league.weeklyXp);
    expect(again.state.lessonsDone.u1l1).toBe(2);
  });
  it('2x XP ham takroriy darsga ball bermaydi', () => {
    const first = applySession(initialState(), lessonResult('u1l1'), day).state;
    expect(applySession({ ...first, xpBoostUntil: day.getTime() + 1e6 }, lessonResult('u1l1'), day).reward).toMatchObject({ xp: 0, bonus: [] });
  });
  it("test bilan ochilgan dars birinchi haqiqiy o'tishda mukofot beradi, keyin yo'q", () => {
    const s = { ...initialState(), lessonsDone: { u1l1: 1 }, skipped: ['u1l1'] };
    const a = applySession(s, lessonResult('u1l1'), day);
    expect(a.reward.xp).toBeGreaterThan(0);
    expect(a.state.skipped).toEqual([]);
    expect(applySession(a.state, lessonResult('u1l1'), day).reward.xp).toBe(0);
  });
  it('grantOnce: kalit faqat bir marta', () => {
    const a = grantOnce(initialState(), 'clip:x', 10, 5, day);
    const b = grantOnce(a.state, 'clip:x', 10, 5, day);
    expect(a.granted).toBe(true);
    expect(a.state.xp).toBe(10);
    expect(b).toEqual({ state: a.state, granted: false });
  });
});

describe('Hori darajasi', () => {
  it('chegaralar', () => {
    expect([0, 49, 50, 149, 150, 300, 500].map((x) => xpLevel(x).level)).toEqual([1, 1, 2, 2, 3, 4, 5]);
    expect(xpLevel(100).progress).toBeCloseTo(0.5);
  });
  it("eski foydalanuvchiga orqaga qarab nishonlanmaydi, yangi darajada — bir marta", () => {
    expect(pendingLevel({ ...initialState(), xp: 900 })).toBeNull();
    const s = { ...initialState(), xp: 60, levelSeen: 1 };
    expect(pendingLevel(s)).toBe(2);
    expect(pendingLevel({ ...s, levelSeen: 2 })).toBeNull();
  });
});

describe('kutubxona', () => {
  it("progress qo'shiladi, boshqa kitobga tegmaydi, so'z takrorlanmaydi", () => {
    let s = patchBook(initialState(), 'a', () => ({ chapter: 1 }), 1);
    s = patchBook(s, 'b', (b) => ({ done: [...b.done, 'b1'] }), 2);
    s = patchClip(s, 'c', () => ({ fav: true }), 3);
    expect(libraryOf(s).books).toEqual({ a: { chapter: 1, done: [], at: 1 }, b: { chapter: 0, done: ['b1'], at: 2 } });
    expect(libraryOf(s).clips.c.fav).toBe(true);
    s = saveWord(saveWord(s, '별', 'yulduz'), '별', 'yulduz');
    expect(s.customWords).toHaveLength(1);
  });
});

describe('streak goals and weekly recap', () => {
  const now = new Date(2026, 11, 22, 12);
  it('pays a streak goal once', () => {
    const base = { ...initialState(), streak: 7, gems: 0 };
    expect(claimStreakGoal(setStreakGoal({ ...base, streak: 6 }, 7), now).gems).toBe(0);
    const paid = claimStreakGoal(setStreakGoal(base, 7), now);
    expect(paid.gems).toBe(40);
    expect(paid.streakGoal).toBeUndefined();
    expect(claimStreakGoal(setStreakGoal(paid, 7), now).gems).toBe(40);
  });
  it('summarises the previous Monday-Sunday week once', () => {
    const s = { ...initialState(), xpByDay: { '2026-12-14': 20, '2026-12-20': 50, '2026-12-21': 99, '2026-12-10': 30 } };
    const r = pendingRecap(s, now);
    expect(r).toMatchObject({ id: '2026-12-14', xp: 70, prevXp: 30, activeDays: 2, best: { day: '2026-12-20', xp: 50 } });
    expect(pendingRecap(markRecapSeen(s, r!.id), now)).toBeNull();
    expect(pendingRecap(initialState(), now)).toBeNull();
  });
});
