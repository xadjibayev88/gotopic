// Sahifa almashganda darsdagi va sahnadagi Hori kayfiyati yangilanadi. Burchakdagi maskot olib tashlangan (egasi 2026-12-27), Hori endi
// faqat o'z joyida: dars, natija, bayram sahnalari va yordamchi oynasida.
import { useEffect } from 'react';
import { startPalEyes } from '../components/pal/pal-store';
import { mascot } from './controller';
import type { MascotEvent } from './events';

const REST: Partial<Record<string, MascotEvent>> = { books: 'readStart', drama: 'listenStart' };

export function useMascotRoute(page: string): void {
  useEffect(() => { startPalEyes(); }, []);
  useEffect(() => { mascot.speak(null); mascot.emit(REST[page] ?? 'browse', { quiet: true }); }, [page]);
}
