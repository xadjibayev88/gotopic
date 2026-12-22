// Hori'ning yagona boshqaruvchisi: joriy emotsiya, holat (kontekst), reaksiyalar ustuvorligi, davomiylik, gap va tinch holat.
// Ikki qatlam: context — sahifa yoki mashq holati (turadi), reaction — voqeaga javob (tugagach holatga qaytadi).
// Past ustuvorlikdagi reaksiya yuqorisini buzmaydi; holat o'zgarsa ham o'ynayotgan reaksiya oxirigacha boradi.
import { useSyncExternalStore } from 'react';
import { EMOTION_META, MascotEmotion } from './emotions';
import { EVENT_RULES, type MascotEvent } from './events';

export type MascotState = {
  emotion: MascotEmotion;
  /** Reaksiya o'ynayaptimi (false — turg'un holat). */
  reacting: boolean;
  say: string | null;
  sayId: number;
  /** Har yangi reaksiyada oshadi: bir xil emotsiya qayta kelsa ham animatsiya boshidan boshlanadi. */
  turn: number;
};
type Reaction = { emotion: MascotEmotion; priority: number; then?: MascotEvent };
export type PlayOptions = { ms?: number; priority?: number; say?: string | null; sayMs?: number; then?: MascotEvent };
export type EmitOptions = { quiet?: boolean; say?: string; ms?: number };

/** Pufakcha o'qib olinadigan vaqt: qisqa gap ham kamida 2.6 s turadi. */
const readMs = (text: string) => Math.min(6500, Math.max(2600, text.length * 75));

export class MascotController {
  private state: MascotState = { emotion: MascotEmotion.Blinking, reacting: false, say: null, sayId: 0, turn: 0 };
  private context = MascotEmotion.Blinking;
  private reaction: Reaction | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private sayTimer: ReturnType<typeof setTimeout> | undefined;
  private subs = new Set<() => void>();

  get = (): MascotState => this.state;
  /** Reaksiyalar ostidagi turg'un holat. */
  current = () => this.context;
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };

  /** Faqat haqiqatan o'zgargan bo'lsa xabar beradi — ortiqcha qayta chizish yo'q. */
  private put(p: Partial<MascotState>) {
    const keys = Object.keys(p) as (keyof MascotState)[];
    if (keys.every((k) => this.state[k] === p[k])) return;
    this.state = { ...this.state, ...p };
    this.subs.forEach((f) => f());
  }

  /** Turg'un holat. Reaksiya o'ynayotgan bo'lsa, u tugagach ko'rinadi. */
  setContext(e: MascotEmotion) {
    this.context = e;
    if (!this.reaction) this.put({ emotion: e, reacting: false });
  }

  /** Reaksiya. Ustuvorroq reaksiya o'ynayotgan bo'lsa — false va hech narsa o'zgarmaydi. */
  play(e: MascotEmotion, { ms, priority, say, sayMs, then }: PlayOptions = {}): boolean {
    const pr = priority ?? EMOTION_META[e].priority;
    if (this.reaction && pr < this.reaction.priority) return false;
    clearTimeout(this.timer);
    this.reaction = { emotion: e, priority: pr, then };
    this.timer = setTimeout(() => this.finish(), ms ?? EMOTION_META[e].ms);
    if (say !== undefined) this.speak(say, sayMs);
    this.put({ emotion: e, reacting: true, turn: this.state.turn + 1 });
    return true;
  }

  private finish() {
    const next = this.reaction?.then;
    this.reaction = null;
    if (next) { this.emit(next); return; }
    this.put({ emotion: this.context, reacting: false });
  }

  /** Ilova voqeasi: emotsiya va gap events.ts dan olinadi. */
  emit(event: MascotEvent, { quiet, say, ms }: EmitOptions = {}): boolean {
    const r = EVENT_RULES[event];
    const text = quiet ? undefined : say ?? r.say;
    if (r.as === 'reaction') return this.play(r.emotion, { ms: ms ?? r.ms, say: text, then: r.then });
    this.setContext(r.emotion);
    if (text) this.speak(text);
    return true;
  }

  /** Hori gap aytadi (pufakcha); null — pufakcha yopiladi. */
  speak(text: string | null, ms?: number) {
    clearTimeout(this.sayTimer);
    if (!text) { this.put({ say: null }); return; }
    this.put({ say: text, sayId: this.state.sayId + 1 });
    this.sayTimer = setTimeout(() => this.put({ say: null }), ms ?? readMs(text));
  }

  /** Ekran almashganda: reaksiya va gap to'xtaydi, holat tinch. */
  reset(context: MascotEmotion = MascotEmotion.Blinking) {
    clearTimeout(this.timer);
    this.reaction = null;
    this.context = context;
    this.speak(null);
    this.put({ emotion: context, reacting: false });
  }
}

/** Butun ilova uchun bitta Hori. */
export const mascot = new MascotController();
export const useMascot = () => useSyncExternalStore(mascot.subscribe, mascot.get, mascot.get);
