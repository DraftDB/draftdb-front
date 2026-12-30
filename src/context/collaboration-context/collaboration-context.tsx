import { createContext } from 'react';
import type { Emission } from '@/lib/temps-reel/emission';
import { creerEphemeres } from '@/lib/temps-reel/ephemeres';
import type { Ephemeres } from '@/lib/temps-reel/ephemeres';
import { emptyFn } from '@/lib/utils';

/** Gestes, curseurs et sélections : les miens à envoyer, ceux des autres. */
export interface CollaborationContext
    extends
        Pick<Ephemeres, 'gestes' | 'curseurs' | 'selections'>,
        Pick<Emission, 'deplacer' | 'relacher' | 'pointer' | 'selectionner'> {
    /** Le serveur réserve la disposition aux concepteurs. */
    deplacementInterdit: boolean;
}

/** Sans personne d'autre : rien n'est envoyé ni montré. */
export const collaborationNeutre: CollaborationContext = {
    ...creerEphemeres(undefined),
    deplacer: emptyFn,
    relacher: emptyFn,
    pointer: emptyFn,
    selectionner: emptyFn,
    deplacementInterdit: false,
};

export const collaborationContext =
    createContext<CollaborationContext>(collaborationNeutre);
