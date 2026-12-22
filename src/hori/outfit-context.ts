import { createContext, useContext } from 'react';
import type { OutfitName } from './outfits';
/** Foydalanuvchi kiydirgan libos — ilovadagi hamma Hori shuni kiyadi. */
export const HoriOutfit = createContext<OutfitName>('default');
export const useHoriOutfit = () => useContext(HoriOutfit);
