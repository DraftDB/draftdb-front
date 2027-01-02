import { createContext } from 'react';
import type { Emission } from '@/lib/temps-reel/emission';
import { creerEphemeres, creerMagasin } from '@/lib/temps-reel/ephemeres';
import type { Ephemeres, Magasin } from '@/lib/temps-reel/ephemeres';
import { emptyFn } from '@/lib/utils';

/** Gestes, curseurs et sélections : les miens à envoyer, ceux des autres. */
export interface CollaborationContext
    extends
        Pick<Ephemeres, 'gestes' | 'curseurs' | 'selections'>,
        Pick<Emission, 'deplacer' | 'relacher' | 'pointer' | 'selectionner'> {
    /** Tables modifiées par la personne qui a la main, si c'est un autre. */
    modifiees: Magasin<ReadonlySet<string>>;
    /** Le serveur réserve la disposition aux concepteurs. */
    deplacementInterdit: boolean;
}

/** Sans personne d'autre : rien n'est envoyé ni montré. */
export const collaborationNeutre: CollaborationContext = {
    ...creerEphemeres(undefined),
    modifiees: creerMagasin<ReadonlySet<string>>(new Set()),
    deplacer: emptyFn,
    relacher: emptyFn,
    pointer: emptyFn,
    selectionner: emptyFn,
    deplacementInterdit: false,
};

export const collaborationContext =
    createContext<CollaborationContext>(collaborationNeutre);
