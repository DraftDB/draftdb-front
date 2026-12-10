import { createContext } from 'react';
import type { UseCoherence } from '@/hooks/use-coherence';

/**
 * Résultat de la vérification de cohérence (CU 2.5), partagé par l'éditeur.
 * Il vit au-dessus du panneau latéral : changer d'onglet ne l'efface pas, il
 * reste affiché (et marqué périmé si le schéma a changé) au retour.
 */
export const coherenceContext = createContext<UseCoherence | undefined>(
    undefined
);
