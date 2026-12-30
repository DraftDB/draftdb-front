import { createContext } from 'react';
import type { Participant } from '@/lib/api/participants-api';
import type { EtatCanal, MotifFin } from '@/lib/temps-reel/canal';

export interface TempsReelContext {
    /** `inactif` : mode local, ou aucun projet du serveur ouvert. */
    etat: 'inactif' | EtatCanal;
    /** Personnes en ligne, le compte connecté d'abord. */
    personnes: Participant[];
    /**
     * Change quand la liste des participants a pu changer sur le serveur : une
     * liste affichée est alors à relire.
     */
    versionParticipants: number;
}

/** État de navigation vers « Mes projets » quand l'éditeur perd son projet. */
export interface AccesPerduState {
    accesPerdu?: MotifFin;
}

export const tempsReelInitialValue: TempsReelContext = {
    etat: 'inactif',
    personnes: [],
    versionParticipants: 0,
};

export const tempsReelContext = createContext<TempsReelContext>(
    tempsReelInitialValue
);
