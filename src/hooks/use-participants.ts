import { useCallback, useEffect, useRef, useState } from 'react';
import {
    describeParticipantsApiError,
    listerParticipants,
    modifierRoles as envoyerRoles,
    retirerParticipant,
    transmettreResponsable,
} from '@/lib/api/participants-api';
import type {
    Participant,
    ParticipantsApiErrorDescription,
    RolesParticipant,
} from '@/lib/api/participants-api';

export type EtatParticipants =
    | { statut: 'chargement' }
    | { statut: 'erreur'; error: ParticipantsApiErrorDescription }
    | { statut: 'pret'; participants: Participant[] };

export type ActionParticipantOutcome =
    | { status: 'done' }
    | { status: 'failed'; error: ParticipantsApiErrorDescription }
    | { status: 'busy' };

const CHARGEMENT: EtatParticipants = { statut: 'chargement' };

/**
 * Liste des participants d'un projet et écritures du responsable (CU 1.2 à 1.4).
 *
 * - la liste n'est lue que si `actif` (boîte ouverte) ; une seule lecture
 *   compte : la suivante, la fermeture ou un autre projet l'annulent ;
 * - une seule écriture à la fois, verrou tenu jusqu'à la fin de la relecture
 *   qui la suit, qu'elle ait réussi ou non ;
 * - une écriture partie n'est jamais annulée : le serveur l'appliquerait
 *   peut-être quand même.
 */
export function useParticipants(projectId: string, actif: boolean) {
    /** Projet de la boîte ouverte ; `null` si elle est fermée. */
    const projetOuvert = actif ? projectId : null;
    const [vue, setVue] = useState({
        projet: projetOuvert,
        etat: CHARGEMENT,
    });
    const [isPending, setIsPending] = useState(false);

    // Remise à zéro pendant le rendu, et non dans un effet : sinon l'ancienne
    // liste s'afficherait un instant.
    const vueAJour = vue.projet === projetOuvert;
    if (!vueAJour) {
        setVue({ projet: projetOuvert, etat: CHARGEMENT });
    }

    const projetOuvertRef = useRef<string | null>(null);
    const lectureRef = useRef<{
        controller: AbortController;
        fin: Promise<void>;
    } | null>(null);
    const busyRef = useRef(false);
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const recharger = useCallback((): Promise<void> => {
        // Boîte fermée, ou passée à un autre projet pendant une écriture.
        if (projetOuvertRef.current !== projectId) {
            return Promise.resolve();
        }
        lectureRef.current?.controller.abort();
        const controller = new AbortController();
        const { signal } = controller;

        const lire = async (): Promise<void> => {
            let etat: EtatParticipants;
            try {
                const participants = await listerParticipants(projectId, {
                    signal,
                });
                etat = { statut: 'pret', participants };
            } catch (error) {
                etat = {
                    statut: 'erreur',
                    error: describeParticipantsApiError(error),
                };
            }
            if (signal.aborted) {
                // Remplacée : on attend la lecture qui a pris le relais.
                return lectureRef.current?.fin;
            }
            setVue({ projet: projectId, etat });
        };

        // Une liste déjà affichée le reste ; une erreur laisse place au chargement.
        setVue((precedente) =>
            precedente.etat.statut === 'erreur'
                ? { ...precedente, etat: CHARGEMENT }
                : precedente
        );
        const fin = lire();
        lectureRef.current = { controller, fin };
        return fin;
    }, [projectId]);

    useEffect(() => {
        if (!actif) {
            return;
        }
        projetOuvertRef.current = projectId;
        void recharger();
        return () => {
            projetOuvertRef.current = null;
            lectureRef.current?.controller.abort();
            lectureRef.current = null;
        };
    }, [actif, projectId, recharger]);

    const ecrire = useCallback(
        async (
            envoyer: () => Promise<void>
        ): Promise<ActionParticipantOutcome> => {
            if (busyRef.current) {
                return { status: 'busy' };
            }
            busyRef.current = true;
            setIsPending(true);

            let outcome: ActionParticipantOutcome;
            try {
                await envoyer();
                outcome = { status: 'done' };
            } catch (error) {
                outcome = {
                    status: 'failed',
                    error: describeParticipantsApiError(error),
                };
            }
            // Ne rejette jamais : un échec de lecture devient l'état `erreur`.
            await recharger();

            busyRef.current = false;
            if (mountedRef.current) {
                setIsPending(false);
            }
            return outcome;
        },
        [recharger]
    );

    const modifierRoles = useCallback(
        (idUtilisateur: string, roles: RolesParticipant) =>
            ecrire(() => envoyerRoles(projectId, idUtilisateur, roles)),
        [ecrire, projectId]
    );
    const retirer = useCallback(
        (idUtilisateur: string) =>
            ecrire(() => retirerParticipant(projectId, idUtilisateur)),
        [ecrire, projectId]
    );
    const transmettre = useCallback(
        (idUtilisateur: string) =>
            ecrire(() => transmettreResponsable(projectId, idUtilisateur)),
        [ecrire, projectId]
    );

    return {
        etat: vueAJour ? vue.etat : CHARGEMENT,
        isPending,
        recharger,
        modifierRoles,
        retirer,
        transmettre,
    };
}
