import { useContext } from 'react';
import { tempsReelContext } from '@/context/temps-reel-context/temps-reel-context';

export const useTempsReel = () => useContext(tempsReelContext);
