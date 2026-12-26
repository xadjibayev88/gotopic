// Qo'lda yozishning GoTopic'ga ulanishi: Hangul harflari, o'rganilgan so'zlar, ovoz, natija va XP.
import { useMemo, type ReactNode } from 'react';
import { Head } from '../../components/gt';
import { ALL_LESSONS } from '../../data/course';
import { playSfx, speak } from '../../engine/audio';
import { grantOnce, wordRecall } from '../../engine/game';
import { haptic } from '../../engine/haptic';
import { dueToday } from '../../engine/memory';
import { reducedMotion } from '../../engine/reduce-motion';
import { useStore } from '../../state/store';
import { strokesOf } from './hangul';

export { Seg } from '../../components/gt';
export { charData } from './hangul';
export const LANG = 'ko';
export const CREDIT: string | null = null;

export interface Item { id: string; chars: string[]; hint: string; say: string }
export interface Group { id: string; label: string; items: Item[] }

// Yozuv — rasmiy Revised Romanization.
const CONSONANTS: Record<string, string> = {
  ㄱ: 'g / k', ㄴ: 'n', ㄷ: 'd / t', ㄹ: 'r / l', ㅁ: 'm', ㅂ: 'b / p', ㅅ: 's', ㅇ: '– / ng', ㅈ: 'j', ㅊ: 'ch', ㅋ: 'k', ㅌ: 't', ㅍ: 'p', ㅎ: 'h',
  ㄲ: 'kk', ㄸ: 'tt', ㅃ: 'pp', ㅆ: 'ss', ㅉ: 'jj',
};
const VOWELS: Record<string, string> = {
  ㅏ: 'a', ㅑ: 'ya', ㅓ: 'eo', ㅕ: 'yeo', ㅗ: 'o', ㅛ: 'yo', ㅜ: 'u', ㅠ: 'yu', ㅡ: 'eu', ㅣ: 'i',
  ㅐ: 'ae', ㅒ: 'yae', ㅔ: 'e', ㅖ: 'ye', ㅘ: 'wa', ㅙ: 'wae', ㅚ: 'oe', ㅝ: 'wo', ㅞ: 'we', ㅟ: 'wi', ㅢ: 'ui',
};
const letters = (t: Record<string, string>): Item[] => Object.entries(t).map(([c, hint]) => ({ id: c, chars: [c], hint, say: c }));
const writable = (w: string) => /^[가-힣]{1,5}$/.test(w) && [...w].every((c) => strokesOf(c));
const STARTERS = ALL_LESSONS.flatMap((l) => l.words).filter((w) => writable(w.fr) && w.fr.length > 1).slice(0, 10);
const MAX_WORDS = 30;
const LETTER_XP = 2;

export function useWriteHost() {
  const { state, update } = useStore();
  const wrote = state.wrote ?? {};
  const groups = useMemo<Group[]>(() => {
    const now = Date.now(), seen = new Set<string>();
    const learned = [...ALL_LESSONS.filter((l) => state.lessonsDone[l.id]).flatMap((l) => l.words), ...state.customWords]
      .filter((w) => writable(w.fr) && !seen.has(w.fr) && !!seen.add(w.fr))
      .map((w) => { const s = state.words[w.fr]; return { w, due: dueToday(s, now), r: s ? wordRecall(s, now) : 0 }; })
      .sort((a, b) => Number(b.due) - Number(a.due) || a.r - b.r).map((x) => x.w);
    const words = [...learned, ...(learned.length < 6 ? STARTERS.filter((w) => !seen.has(w.fr)) : [])].slice(0, MAX_WORDS);
    return [
      { id: 'c', label: 'Undoshlar', items: letters(CONSONANTS) },
      { id: 'v', label: 'Unlilar', items: letters(VOWELS) },
      { id: 'w', label: "So'zlar", items: words.map((w) => ({ id: w.fr, chars: [...w.fr], hint: w.uz, say: w.fr })) },
    ];
    // Ro'yxat ochilganda tuziladi: mashq paytida tartibi o'zgarib ketmaydi.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const { sound, ttsRate } = state.settings;
  return {
    groups,
    theme: document.documentElement.dataset.theme ?? '',
    level: (id: string) => wrote[id] ?? 0,
    save: (id: string, level: 1 | 2) => update((s) => {
      if ((s.wrote?.[id] ?? 0) >= level) return s;
      const next = { ...s, wrote: { ...s.wrote, [id]: level } };
      return level === 2 && id.length === 1 ? grantOnce(next, `write-${id}`, LETTER_XP).state : next;
    }),
    say: (t: string) => speak(t, ttsRate),
    tick: () => { playSfx('tap', sound); haptic('light'); },
    calm: reducedMotion,
    miss: () => haptic('error'),
    win: () => { playSfx('correct', sound); haptic('success'); },
  };
}

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return <div className="page gt-page gt-stagger hw"><Head art="key" title={title} />{children}</div>;
}
