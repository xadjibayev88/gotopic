// Yordamchi suhbati: qurilmada saqlanadi (oxirgi 40 xabar). Javobdagi {{go:id}} teglari tugmaga aylanadi.
export type Turn = { role: 'user' | 'bot'; text: string; ts: number; error?: boolean };
export type GoId = 'speak' | 'tutor' | 'learn' | 'practice';

const KEY = 'gotopic.ziyo.chat';
export const MAX = 40;
export const HISTORY = 20;
const GO: readonly string[] = ['speak', 'tutor', 'learn', 'practice'];

/** Teglarni ajratadi; matn oqib kelayotganda chala teg ko'rinmaydi. */
export function parseAnswer(raw: string): { text: string; go: GoId[] } {
  const go: GoId[] = [];
  const text = raw
    .replace(/\{\{\s*go:([a-z0-9_-]+)\s*\}\}/gi, (_, id: string) => {
      const k = id.toLowerCase();
      if (GO.includes(k) && !go.includes(k as GoId)) go.push(k as GoId);
      return '';
    })
    .replace(/\{\{?[^}]*$/, '')
    .replace(/[ \t]+$/gm, '')
    .trim();
  return { text, go };
}
export function loadTurns(): Turn[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    if (!Array.isArray(v)) return [];
    return v.filter((t): t is Turn => !!t && typeof t === 'object' && (t.role === 'user' || t.role === 'bot') && typeof t.text === 'string').slice(-MAX);
  } catch {
    return [];
  }
}
export function saveTurns(t: Turn[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(t.filter((x) => !x.error).slice(-MAX)));
  } catch {
    /* xotira to'la */
  }
}
/** Javobsiz qolgan savol: ilova javob kelguncha yopilgan yoki aloqa uzilgan. */
export const unanswered = (t: Turn[]): string | null => {
  const last = [...t].reverse().find((x) => !x.error);
  return last?.role === 'user' ? last.text : null;
};
/** Serverga ketadigan tarix: xato va javobsiz qolgan savollar qo'shilmaydi. */
export const historyOf = (t: Turn[]) =>
  t.filter((x, i, a) => !x.error && (x.role === 'bot' || a[i + 1]?.role === 'bot') && !a[i + 1]?.error).slice(-HISTORY).map((x) => ({ role: x.role === 'user' ? ('user' as const) : ('tutor' as const), text: x.text }));
