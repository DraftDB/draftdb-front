import { createContext } from 'react';
import { creerSeanceDiscussions } from '@/lib/discussions/seance-discussions';
import type { SeanceDiscussions } from '@/lib/discussions/seance-discussions';
import { emptyFn } from '@/lib/utils';

/** La valeur ne change qu'avec le projet : les composants s'abonnent. */
export interface DiscussionsContext extends SeanceDiscussions {
    /** Faux en mode local : rien n'est montré. */
    actif: boolean;
    /** Faux pour les discussions d'une version, qu'on ne fait que lire. */
    peutEcrire: boolean;
}

export const discussionsNeutres: DiscussionsContext = {
    ...creerSeanceDiscussions({ idProjet: '', reveler: emptyFn }),
    charger: async () => {},
    recevoir: emptyFn,
    actif: false,
    peutEcrire: false,
};

export const discussionsContext =
    createContext<DiscussionsContext>(discussionsNeutres);
