import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from '@/components/toast/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { useChartDB } from '@/hooks/use-chartdb';
import { useDiscussions } from '@/hooks/use-discussions';
import { useVersionText } from '@/hooks/use-version-text';
import { isApiConfigured, isUuid } from '@/lib/api/http-core';
import { ouvrirCanal } from '@/lib/temps-reel/canal';
import type { EtatCanal, MotifFin } from '@/lib/temps-reel/canal';
import { creerEmission } from '@/lib/temps-reel/emission';
import type { Emission } from '@/lib/temps-reel/emission';
import { creerEphemeres } from '@/lib/temps-reel/ephemeres';
import {
    appliquerMessage,
    regrouperParPersonne,
} from '@/lib/temps-reel/connectes';
import { annoncesMain, estVerrouille } from '@/lib/temps-reel/main';
import type {
    Connecte,
    EtatMain,
    MessageEphemere,
    MessageTempsReel,
    Operation,
} from '@/lib/temps-reel/messages';
import { collaborationContext } from '../collaboration-context/collaboration-context';
import type { CollaborationContext } from '../collaboration-context/collaboration-context';
import { tempsReelContext, tempsReelInitialValue } from './temps-reel-context';
import type { AccesPerduState } from './temps-reel-context';

interface Seance {
    etat: EtatCanal;
    connexions: Connecte[];
    versionParticipants: number;
    revisionVersions: number;
    main: EtatMain | null;
}

const DEBUT: Seance = {
    etat: 'connexion',
    connexions: [],
    versionParticipants: 0,
    revisionVersions: 0,
    main: null,
};

const estEphemere = (
    type: MessageTempsReel['type']
): type is MessageEphemere['type'] =>
    type === 'deplacement' || type === 'curseur' || type === 'presence';

/** `auth_ok` compris : les annonces faites pendant une coupure sont perdues. */
const changeLesParticipants = ({ type }: MessageTempsReel): boolean =>
    type !== 'connexion_ouverte' &&
    type !== 'connexion_fermee' &&
    type !== 'operation_appliquee' &&
    type !== 'main_modifiee' &&
    type !== 'main_liberee' &&
    type !== 'main_refusee' &&
    type !== 'version' &&
    type !== 'discussion' &&
    !estEphemere(type);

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
    const {
        diagramId,
        getTable,
        appliquerOperation,
        synchroniserSchema,
        numeroSchema,
        schemaEnPause,
        verrouillerSchema,
    } = useChartDB();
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
    const surMainRef = useRef<
        (
            message: MessageTempsReel,
            avant: EtatMain | null,
            connexions: Connecte[]
        ) => void
    >(() => {});
    surMainRef.current = (message, avant, connexions) => {
        const moi = connexions.find(({ id }) => id === idCompte);
        if (!moi) {
            return;
        }
        const perdue =
            message.type === 'main_liberee'
                ? message.id === idCompte &&
                  message.motif !== 'RENDUE' &&
                  // Le responsable vient de la donner lui-même.
                  !(moi.estResponsable && message.motif === 'RETIREE')
                : message.type === 'auth_ok' &&
                  avant?.detenteur?.id === idCompte &&
                  message.main?.detenteur?.id !== idCompte;
        if (perdue) {
            toast({
                title: t('prise_de_main.perdue.title'),
                description: t('prise_de_main.perdue.description'),
            });
        }
        if (message.type === 'main_refusee' && message.id === idCompte) {
            toast({
                title: t('prise_de_main.refusee.title'),
                description: t('prise_de_main.refusee.description'),
            });
        }
        if (
            (message.type === 'auth_ok' || message.type === 'main_modifiee') &&
            message.main
        ) {
            annoncesMain(avant, message.main, moi).forEach(({ cas, login }) =>
                toast({
                    title:
                        cas === 'obtenue'
                            ? t('prise_de_main.obtenue.title')
                            : t(`prise_de_main.${cas}.title`, { login }),
                    description: t(`prise_de_main.${cas}.description`),
                })
            );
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
    const versionText = useVersionText();
    const surVersionRef = useRef<
        (message: MessageTempsReel, connexions: Connecte[]) => void
    >(() => {});
    surVersionRef.current = (message, connexions) => {
        const moi = connexions.find(({ id }) => id === idCompte);
        if (message.type !== 'version' || !moi) {
            return;
        }
        const { version } = message;
        if (
            version.statut === 'EN_ATTENTE' &&
            moi.estRelecteur &&
            version.idSoumetteur !== idCompte
        ) {
            toast({
                title: t('version_workflow.request_toast.title', {
                    login: version.soumetteur ?? '?',
                }),
                description: `« ${versionText(version)} ». ${t('version_workflow.request_toast.description')}`,
            });
        }
        const { decision } = version;
        if (
            decision &&
            (moi.estConcepteur || moi.estResponsable) &&
            decision.idRelecteur !== idCompte
        ) {
            toast({
                title: t(
                    `version_workflow.decision_toast.${decision.verdict}`,
                    { login: decision.relecteur ?? '?' }
                ),
                description: `« ${versionText(version)} ». ${t('version_workflow.decision_toast.description')}`,
            });
        }
    };
    const { charger, recevoir } = useDiscussions();
    const surDiscussionsRef = useRef<(message: MessageTempsReel) => void>(
        () => {}
    );
    surDiscussionsRef.current = (message) => {
        if (message.type === 'auth_ok') {
            // Les messages d'une coupure sont perdus : tout est relu.
            void charger();
        } else if (message.type === 'discussion') {
            recevoir(message.discussion);
        }
    };
    const surFinRef = useRef<(motif: MotifFin) => void>(() => {});
    surFinRef.current = (accesPerdu) => {
        const state: AccesPerduState = { accesPerdu };
        navigate('/projets', { replace: true, state });
    };

    const ephemeres = useMemo(() => creerEphemeres(idCompte), [idCompte]);
    const emissionRef = useRef<Emission | null>(null);
    // Le canevas peut l'annoncer avant l'ouverture du canal.
    const selectionRef = useRef<string | null>(null);
    const seulRef = useRef(true);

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
        let main: EtatMain | null = null;
        const canal = ouvrirCanal({
            idProjet: diagramId,
            surEtat: (etat) => {
                if (etat !== 'en_direct') {
                    ephemeres.vider();
                }
                modifier((seance) => ({ ...seance, etat }));
            },
            surMessage: (message) => {
                if (estEphemere(message.type)) {
                    // Hors de l'état React : trop fréquents.
                    ephemeres.recevoir(message as MessageEphemere);
                    return;
                }
                const avant = connexions;
                const apres = appliquerMessage(avant, message);
                connexions = apres;
                const mainAvant = main;
                if (
                    message.type === 'auth_ok' ||
                    message.type === 'main_modifiee'
                ) {
                    main = message.main;
                }
                const mainApres = main;
                seulRef.current = apres.length < 2;
                if (message.type === 'auth_ok') {
                    ephemeres.reinitialiser(
                        apres.map(({ idConnexion, id, idElement }) => ({
                            idConnexion,
                            idUtilisateur: id,
                            idElement,
                        }))
                    );
                    emission.reprendre();
                } else if (message.type === 'connexion_fermee') {
                    ephemeres.retirer(message.idConnexion);
                }
                modifier((seance) => ({
                    ...seance,
                    connexions: apres,
                    main: mainApres,
                    versionParticipants:
                        seance.versionParticipants +
                        (changeLesParticipants(message) ? 1 : 0),
                    revisionVersions:
                        seance.revisionVersions +
                        (message.type === 'auth_ok' ||
                        message.type === 'version'
                            ? 1
                            : 0),
                }));
                surConnexionsRef.current(avant, apres);
                surMainRef.current(message, mainAvant, apres);
                surSchemaRef.current(message, apres);
                surVersionRef.current(message, apres);
                surDiscussionsRef.current(message);
            },
            surFin: (motif) => surFinRef.current(motif),
        });
        const emission = creerEmission({
            envoyer: canal.envoyer,
            numero: numeroSchema,
        });
        emission.selectionner(selectionRef.current);
        emissionRef.current = emission;
        return () => {
            emissionRef.current = null;
            seulRef.current = true;
            emission.arreter();
            canal.fermer();
            ephemeres.vider();
        };
    }, [cle, diagramId, ephemeres, numeroSchema]);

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
                      revisionVersions: seance.revisionVersions,
                      main: seance.main,
                  }
                : tempsReelInitialValue,
        [cle, seance, idCompte]
    );

    const moi = seance.connexions.find(({ id }) => id === idCompte);
    const verrouille = !!cle && estVerrouille(seance.main, idCompte);
    useEffect(() => {
        verrouillerSchema(verrouille);
        return () => verrouillerSchema(false);
    }, [verrouillerSchema, verrouille]);
    const deplacementInterdit =
        verrouille || (!!cle && !schemaEnPause && !!moi && !moi.estConcepteur);
    const collaboration = useMemo(
        (): CollaborationContext => ({
            gestes: ephemeres.gestes,
            curseurs: ephemeres.curseurs,
            selections: ephemeres.selections,
            deplacer: (tables) => {
                if (!seulRef.current) {
                    emissionRef.current?.deplacer(tables);
                }
            },
            relacher: () => emissionRef.current?.relacher(),
            pointer: (point) => {
                if (!seulRef.current) {
                    emissionRef.current?.pointer(point);
                }
            },
            selectionner: (idElement) => {
                selectionRef.current = idElement;
                emissionRef.current?.selectionner(idElement);
            },
            deplacementInterdit,
        }),
        [ephemeres, deplacementInterdit]
    );

    return (
        <tempsReelContext.Provider value={valeur}>
            <collaborationContext.Provider value={collaboration}>
                {children}
            </collaborationContext.Provider>
        </tempsReelContext.Provider>
    );
};
