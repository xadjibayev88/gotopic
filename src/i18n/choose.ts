// Foydalanuvchi ilova tilini tanlaganda: faqat interfeys o'zgaradi. Hori doim o'zbekcha tushuntiradi (egasi 2026-12-27).
import { setLang, type Lang } from './index';

export const chooseLanguage = (lang: Lang): Promise<void> => setLang(lang);
