import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/components/toast/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { useChartDB } from '@/hooks/use-chartdb';
import { isApiConfigured, isUuid } from '@/lib/api/http-core';
import { ouvrirCanal } from '@/lib/temps-reel/canal';
import type { EtatCanal, MotifFin } from '@/lib/temps-reel/canal';
import {
    appliquerMessage,
    regrouperParPersonne,
} from '@/lib/temps-reel/connectes';
import type { Connecte, MessageTempsReel } from '@/lib/temps-reel/messages';
import { tempsReelContext, tempsReelInitialValue } from './temps-reel-context';
import type { AccesPerduState } from './temps-reel-context';

interface Seance {
    etat: EtatCanal;
    connexions: Connecte[];
    versionParticipants: number;
}

const DEBUT: Seance = {
    etat: 'connexion',
    connexions: [],
    versionParticipants: 0,
};

/** `auth_ok` compris : les annonces faites pendant une coupure sont perdues. */
const changeLesParticipants = ({ type }: MessageTempsReel): boolean =>
    type !== 'connexion_ouverte' && type !== 'connexion_fermee';

/**
 * Ce que quelqu'un d'autre vient de changer dans les droits de ce compte. Seul
 * le responsable modifie les rôles : s'il s'agit des siens, il le sait déjà.
 */
const droitsChanges = (
    message: MessageTempsReel,
    idCompte: string
): 'roles_modifies' | 'nouveau_responsable' | undefined => {
    if (
        message.type !== 'roles_modifies' &&
        message.type !== 'responsable_transmis'
    ) {
        return undefined;
    }
    const moi = message.participants.find(({ id }) => id === idCompte);
    if (!moi) {
        return undefined;
    }
    if (message.type === 'roles_modifies') {
        return moi.estResponsable ? undefined : 'roles_modifies';
    }
    return moi.estResponsable ? 'nouveau_responsable' : undefined;
};

/** Canal temps réel du projet ouvert dans l'éditeur (EX-02). */
export const TempsReelProvider: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    // En mode API, l'UUID du projet est l'identifiant du diagramme.
    const { diagramId } = useChartDB();
    const { compte } = useAuth();
    const { t } = useTranslation();
    const navigate = useNavigate();
    const idCompte = compte?.id;
    const actif = isApiConfigured() && isUuid(diagramId) && !!idCompte;
    const cle = actif ? `${idCompte}/${diagramId}` : undefined;

    const [vue, setVue] = useState<{ cle?: string; seance: Seance }>({
        seance: DEBUT,
    });

    // Lus par une ref : changer de langue ne doit pas refaire la connexion.
    const surDroitsRef = useRef<(message: MessageTempsReel) => void>(() => {});
    surDroitsRef.current = (message) => {
        const cas = idCompte ? droitsChanges(message, idCompte) : undefined;
        if (cas) {
            toast({
                title: t(`temps_reel.${cas}.title`),
                description: t(`temps_reel.${cas}.description`),
            });
        }
    };
    const surFinRef = useRef<(motif: MotifFin) => void>(() => {});
    surFinRef.current = (accesPerdu) => {
        const state: AccesPerduState = { accesPerdu };
        navigate('/projets', { replace: true, state });
    };

    useEffect(() => {
        if (!cle) {
            return;
        }
        const modifier = (suivante: (seance: Seance) => Seance) =>
            setVue((precedente) => ({
                cle,
                seance: suivante(
                    precedente.cle === cle ? precedente.seance : DEBUT
                ),
            }));
        return ouvrirCanal({
            idProjet: diagramId,
            surEtat: (etat) => modifier((seance) => ({ ...seance, etat })),
            surMessage: (message) => {
                modifier((seance) => ({
                    ...seance,
                    connexions: appliquerMessage(seance.connexions, message),
                    versionParticipants:
                        seance.versionParticipants +
                        (changeLesParticipants(message) ? 1 : 0),
                }));
                surDroitsRef.current(message);
            },
            surFin: (motif) => surFinRef.current(motif),
        });
    }, [cle, diagramId]);

    // La séance d'un autre projet ou d'un autre compte ne s'affiche jamais.
    const seance = vue.cle === cle ? vue.seance : DEBUT;
    const valeur = useMemo(
        () =>
            cle
                ? {
                      etat: seance.etat,
                      personnes: regrouperParPersonne(
                          seance.connexions,
                          idCompte
                      ),
                      versionParticipants: seance.versionParticipants,
                  }
                : tempsReelInitialValue,
        [cle, seance, idCompte]
    );

    return (
        <tempsReelContext.Provider value={valeur}>
            {children}
        </tempsReelContext.Provider>
    );
};
