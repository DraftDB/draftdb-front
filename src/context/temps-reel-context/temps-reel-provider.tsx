import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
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
import type {
    Connecte,
    MessageTempsReel,
    Operation,
} from '@/lib/temps-reel/messages';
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
    type !== 'connexion_ouverte' &&
    type !== 'connexion_fermee' &&
    type !== 'operation_appliquee';

/**
 * Ce que quelqu'un d'autre vient de changer dans les droits de ce compte, en
 * direct ou pendant une coupure. Le responsable est le seul à modifier les
 * rôles : les changements d'un compte responsable viennent de lui-même.
 */
const droitsChanges = (
    avant: Connecte | undefined,
    apres: Connecte | undefined
): 'roles_modifies' | 'nouveau_responsable' | undefined => {
    if (!avant || !apres || avant.estResponsable) {
        return undefined;
    }
    if (apres.estResponsable) {
        return 'nouveau_responsable';
    }
    return avant.estConcepteur !== apres.estConcepteur ||
        avant.estRelecteur !== apres.estRelecteur
        ? 'roles_modifies'
        : undefined;
};

/** Canal temps réel du projet ouvert dans l'éditeur (EX-02). */
export const TempsReelProvider: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    // En mode API, l'UUID du projet est l'identifiant du diagramme.
    const { diagramId, getTable, appliquerOperation, synchroniserSchema } =
        useChartDB();
    const { compte } = useAuth();
    const { t } = useTranslation();
    const navigate = useNavigate();
    const idCompte = compte?.id;
    // Pendant l'ouverture d'un autre projet, l'éditeur garde l'ancien : on n'y
    // est plus en ligne, et sa fin ne doit pas interrompre l'ouverture.
    const { diagramId: idDemande = diagramId } = useParams();
    const actif =
        isApiConfigured() &&
        isUuid(diagramId) &&
        idDemande.toLowerCase() === diagramId.toLowerCase() &&
        !!idCompte;
    const cle = actif ? `${idCompte}/${diagramId}` : undefined;

    const [vue, setVue] = useState<{ cle?: string; seance: Seance }>({
        seance: DEBUT,
    });

    // Lus par une ref : changer de langue ne doit pas refaire la connexion.
    const surConnexionsRef = useRef<
        (avant: Connecte[], apres: Connecte[]) => void
    >(() => {});
    surConnexionsRef.current = (avant, apres) => {
        const moi = ({ id }: Connecte) => id === idCompte;
        const cas = droitsChanges(avant.find(moi), apres.find(moi));
        if (cas) {
            toast({
                title: t(`temps_reel.${cas}.title`),
                description: t(`temps_reel.${cas}.description`),
            });
        }
    };
    const surSchemaRef = useRef<
        (message: MessageTempsReel, connexions: Connecte[]) => void
    >(() => {});
    surSchemaRef.current = (message, connexions) => {
        if (message.type === 'auth_ok') {
            synchroniserSchema(message.numero);
        } else if (message.type === 'operation_appliquee') {
            const { operation } = message;
            // Lue avant : l'opération peut retirer la table.
            const table = getTable(operation.idEntite ?? '')?.name;
            if (
                appliquerOperation(diagramId, operation) &&
                operation.idAuteur !== idCompte
            ) {
                annoncer(operation, table, connexions);
            }
        }
    };
    /** Seulement ce qui fait disparaître le travail affiché. */
    const annoncer = (
        { cible, action, idAuteur }: Operation,
        table: string | undefined,
        connexions: Connecte[]
    ) => {
        const cas =
            cible === 'table' && action === 'suppression' && table !== undefined
                ? 'table_supprimee'
                : cible === 'projet' && action === 'import'
                  ? 'schema_importe'
                  : undefined;
        if (!cas) {
            return;
        }
        const login = connexions.find(({ id }) => id === idAuteur)?.login;
        toast({
            title:
                cas === 'table_supprimee'
                    ? t('temps_reel.table_supprimee.title', { table })
                    : t('temps_reel.schema_importe.title'),
            description: login
                ? t(`temps_reel.${cas}.description`, { login })
                : t(`temps_reel.${cas}.description_anonyme`),
        });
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
        let connexions: Connecte[] = [];
        return ouvrirCanal({
            idProjet: diagramId,
            surEtat: (etat) => modifier((seance) => ({ ...seance, etat })),
            surMessage: (message) => {
                const avant = connexions;
                const apres = appliquerMessage(avant, message);
                connexions = apres;
                modifier((seance) => ({
                    ...seance,
                    connexions: apres,
                    versionParticipants:
                        seance.versionParticipants +
                        (changeLesParticipants(message) ? 1 : 0),
                }));
                surConnexionsRef.current(avant, apres);
                surSchemaRef.current(message, apres);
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
