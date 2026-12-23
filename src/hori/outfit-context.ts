import { createContext, useContext } from 'react';
import type { Look } from './outfits';
/** Foydalanuvchi kiydirgan libos — ilovadagi hamma Hori shuni kiyadi. */
export const HoriOutfit = createContext<Look>('default');
export const useHoriOutfit = () => useContext(HoriOutfit);
