// Har xarakterning birinchi gapi: suhbat ichida xarakter almashganda va «Ovozini eshitish» bosilganda o'quvchi tilida aytiladi.
// Tayyor matn — AI so'rovi ketmaydi. Murojaat xarakterga mos (server/personas.ts bilan bir xil).
import type { CharacterId, ExplainLang } from './characters';

const TARGET: Record<CharacterId, string> = {
  classic: '좋아요, 같이 해요!',
  strict: '자, 시작하겠습니다.',
  kind: '천천히 해도 괜찮아.',
  witty: '자, 준비됐어요?',
  adult: '야, 빨리 시작하자!',
};

const LINES: Record<CharacterId, Record<ExplainLang, string>> = {
  classic: {
    uz: 'Men klassik Horiman. Bemalol gapiring, xatoni birga tuzatamiz.',
  },
  strict: {
    uz: "Professor Hori. Javoblaringiz to'liq gap bilan bo'lsin.",
  },
  kind: {
    uz: "Jonim, men shu yerdaman. Shoshilma, har so'zing men uchun qadrli.",
  },
  witty: {
    uz: "Zerikish tugadi, men keldim! Qani, meni kuldiring — faqat koreyscha.",
  },
  adult: {
    uz: "Bo'ldi, darslik tugadi. Endi ko'chada qanday gaplashsa, shunday gaplashamiz.",
  },
};

/** Xarakterning birinchi gapi: tushuntirish tilida + shu xarakterga mos koreyscha ibora. */
export const personaLine = (c: CharacterId, lang: ExplainLang): string => `${LINES[c][lang]} [fr]${TARGET[c]}[/fr]`;
