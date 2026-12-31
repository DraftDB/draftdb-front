import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { toast } from '@/components/toast/use-toast';
import { ApiError } from '@/lib/api/http-client';
import { patchDisposition } from '@/lib/api/disposition-api';
import { ouvrirProjet, toLocalDiagram } from '@/lib/api/projets-api';
import { describeTableApiError } from '@/lib/api/tables-api';
import type { DBDependency } from '@/lib/domain/db-dependency';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import type { DBTable } from '@/lib/domain/db-table';
import type { Diagram } from '@/lib/domain/diagram';
import {
    changementsDisposition,
    creerDispositions,
    dispositionDe,
} from '@/lib/temps-reel/dispositions';
import type { Dispositions } from '@/lib/temps-reel/dispositions';
import {
    dependancesApres,
    fusionnerProjet,
    lireEffet,
    relationsApres,
    tablesApres,
} from '@/lib/temps-reel/schema';
import type { Effet } from '@/lib/temps-reel/schema';
import { creerSuivi } from '@/lib/temps-reel/suivi';
import type { Relecture, Suivi } from '@/lib/temps-reel/suivi';
import type { StorageContext } from '../storage-context/storage-context';
import type { ChartDBContext } from './chartdb-context';

interface Options {
    /** Diagramme affiché. */
    diagramme: Diagram;
    /** Aperçu DBML affiché : les opérations attendent sa fin. */
    apercu: boolean;
    storage: StorageContext;
    setTables: Dispatch<SetStateAction<DBTable[]>>;
    setRelationships: Dispatch<SetStateAction<DBRelationship[]>>;
    setDependencies: Dispatch<SetStateAction<DBDependency[]>>;
    remplacer: (diagramme: Diagram) => void;
    /** Comme `remplacer`, mais garde l'historique d'annulation. */
    afficherDiagramme: (diagramme: Diagram) => void;
    viderHistorique: () => void;
    events: ChartDBContext['events'];
}

interface SchemaEnDirect extends Pick<
    ChartDBContext,
    | 'suivreSchema'
    | 'mettreSchemaEnPause'
    | 'appliquerOperation'
    | 'synchroniserSchema'
    | 'schemaEnPause'
    | 'numeroSchema'
    | 'numeroDisposition'
> {
    /** Modifie une table à l'écran et dans la copie locale, sans le serveur. */
    modifierTable: (id: string, modifier: (table: DBTable) => DBTable) => void;
    /**
     * Affiche un état qui n'est pas la dernière version du serveur (retour en
     * arrière, dump analysé ici), puis relit le projet.
     */
    afficherPuisRelire: (diagramme: Diagram) => void;
    /**
     * Enregistre sur le serveur les positions, largeurs et couleurs changées,
     * déjà affichées. false : le schéma n'est pas suivi, rien n'est envoyé.
     */
    enregistrerDisposition: (avant: DBTable[], apres: DBTable[]) => boolean;
    /** Change quand l'historique est vidé : l'état lu avant est périmé. */
    generation: number;
    /** Attend que ce qui est affiché soit dans la copie locale. */
    attendreCopie: () => Promise<void>;
}

/** Ce qui reste à reporter dans la copie locale, une fois affiché. */
interface ACopier {
    projet: boolean;
    /** Relations et dépendances, comparées à celles de la copie. */
    elements: boolean;
    tables: Set<string>;
    relations: Set<string>;
    /** Tables que l'éditeur ne connaissait pas. */
    nouvelles: string[];
}

const rienACopier = (): ACopier => ({
    projet: false,
    elements: false,
    tables: new Set(),
    relations: new Set(),
    nouvelles: [],
});

const idsAffiches = ({ tables }: Diagram): Set<string> =>
    new Set(tables?.map(({ id }) => id));

/**
 * Redimensionner, choisir une couleur ou garder une flèche enfoncée émettent
 * beaucoup de changements.
 */
const DELAI_CALME_MS = 400;

const superposerTout = (
    dispositions: Dispositions,
    tables: DBTable[]
): DBTable[] => {
    const vues = tables.map(dispositions.superposer);
    return vues.every((vue, i) => vue === tables[i]) ? tables : vues;
};

/** Refus définitif : insister ne servirait à rien. */
const estRefus = (error: unknown): boolean =>
    error instanceof ApiError &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 408 &&
    error.status !== 429;

/**
 * Schéma tenu à jour depuis le serveur (EX-02) : applique une seule fois, dans
 * l'ordre, les opérations du canal et celles de l'éditeur.
 */
export const useSchemaEnDirect = (options: Options): SchemaEnDirect => {
    const { t } = useTranslation();
    // Changer de langue ne doit pas recréer le suivi.
    const tRef = useRef(t);
    tRef.current = t;
    // Dernier rendu : le suivi vit plus longtemps qu'un rendu.
    const optionsRef = useRef(options);
    optionsRef.current = options;

    const suiviRef = useRef<{
        id: string;
        suivi: Suivi;
        dispositions: Dispositions;
    } | null>(null);
    const [schemaEnPause, setSchemaEnPause] = useState(false);

    const aCopierRef = useRef<ACopier>(rienACopier());
    const copieRef = useRef<Promise<void>>(Promise.resolve());
    const [version, setVersion] = useState(0);
    const [generation, setGeneration] = useState(0);

    /**
     * Affiche aussitôt : une écriture de l'éditeur retrouve sa table à l'écran
     * dès la réponse, et la copie locale part d'un état complet.
     */
    const afficher = useCallback((modifier: (aCopier: ACopier) => void) => {
        flushSync(() => {
            modifier(aCopierRef.current);
            setVersion((precedente) => precedente + 1);
        });
    }, []);

    const appliquerEffet = useCallback(
        (
            effet: Effet,
            numero: number,
            { dispositions }: { dispositions: Dispositions }
        ) => {
            if (effet.type === 'table') {
                dispositions.poser(effet.table.id, dispositionDe(effet.table));
            } else if (effet.type === 'table_retiree') {
                dispositions.retirer(effet.id);
            } else if (effet.type === 'disposition') {
                effet.tables.forEach(({ id, ...disposition }) =>
                    dispositions.poser(id, disposition, numero)
                );
            }
            const liberees = dispositions.liberer(numero);
            afficher((aCopier) => {
                const { setTables, setRelationships, setDependencies } =
                    optionsRef.current;
                setTables((tables) =>
                    superposerTout(dispositions, tablesApres(tables, effet))
                );
                setRelationships((relations) =>
                    relationsApres(relations, effet)
                );
                setDependencies((dependances) =>
                    dependancesApres(dependances, effet)
                );
                aCopier.elements = true;
                liberees.forEach((id) => aCopier.tables.add(id));
                if (effet.type === 'disposition') {
                    effet.tables.forEach(({ id }) => aCopier.tables.add(id));
                    return;
                }
                if (effet.type === 'table') {
                    const { id } = effet.table;
                    aCopier.tables.add(id);
                    if (!idsAffiches(optionsRef.current.diagramme).has(id)) {
                        aCopier.nouvelles.push(id);
                    }
                } else if (effet.type === 'table_retiree') {
                    aCopier.tables.add(effet.id);
                } else if (effet.type === 'relation') {
                    aCopier.relations.add(effet.relation.id);
                }
                // Une annulation remettrait un état d'avant cette opération.
                optionsRef.current.viderHistorique();
                setGeneration((precedente) => precedente + 1);
            });
        },
        [afficher]
    );

    // La copie locale part de l'état affiché : elle ne peut pas en diverger.
    useEffect(() => {
        const aCopier = aCopierRef.current;
        aCopierRef.current = rienACopier();
        const { diagramme, storage } = optionsRef.current;
        const { id: diagramId } = diagramme;
        const tables = diagramme.tables ?? [];
        const relations = diagramme.relationships ?? [];
        const dependances = diagramme.dependencies ?? [];

        const copierElements = async () => {
            const [relationsCopiees, dependancesCopiees] = await Promise.all([
                storage.listRelationships(diagramId),
                storage.listDependencies(diagramId),
            ]);
            const idsRelations = new Set(relations.map(({ id }) => id));
            const idsDependances = new Set(dependances.map(({ id }) => id));
            const idsCopies = new Set(relationsCopiees.map(({ id }) => id));
            await Promise.all([
                storage.updateDiagram({
                    id: diagramId,
                    attributes: { updatedAt: new Date() },
                }),
                ...[...aCopier.tables].map((id) => {
                    const table = tables.find((table) => table.id === id);
                    return table
                        ? storage.putTable({ diagramId, table })
                        : storage.deleteTable({ diagramId, id });
                }),
                ...relationsCopiees
                    .filter(({ id }) => !idsRelations.has(id))
                    .map(({ id }) =>
                        storage.deleteRelationship({ diagramId, id })
                    ),
                ...relations
                    .filter(({ id }) => aCopier.relations.has(id))
                    .map((relationship) =>
                        idsCopies.has(relationship.id)
                            ? storage.updateRelationship({
                                  id: relationship.id,
                                  attributes: relationship,
                              })
                            : storage.addRelationship({
                                  diagramId,
                                  relationship,
                              })
                    ),
                ...dependancesCopiees
                    .filter(({ id }) => !idsDependances.has(id))
                    .map(({ id }) =>
                        storage.deleteDependency({ diagramId, id })
                    ),
            ]);
        };

        if (!aCopier.projet && !aCopier.elements) {
            return;
        }
        copieRef.current = copieRef.current
            .then(() =>
                aCopier.projet
                    ? storage.replaceDiagram({ diagram: diagramme })
                    : copierElements()
            )
            .catch((error: unknown) => {
                // L'écran reste juste ; la prochaine ouverture relit tout.
                console.error('Copie locale du schéma impossible', error);
            })
            .then(() => {
                const { diagramme: affiche, events } = optionsRef.current;
                if (affiche.id !== diagramId) {
                    return;
                }
                const nouvelles = (affiche.tables ?? []).filter(({ id }) =>
                    aCopier.nouvelles.includes(id)
                );
                if (nouvelles.length > 0) {
                    // Visibles même si un filtre est actif.
                    events.emit({
                        action: 'add_tables',
                        data: { tables: nouvelles },
                    });
                }
                // Le canevas recalcule les tables qui se chevauchent.
                events.emit({
                    action: 'load_diagram',
                    data: { diagram: affiche },
                });
            });
    }, [version]);

    const arreter = useCallback(() => {
        suiviRef.current?.suivi.arreter();
        suiviRef.current?.dispositions.arreter();
        suiviRef.current = null;
    }, []);

    const mettreSchemaEnPause = useCallback(() => {
        if (!suiviRef.current) {
            return;
        }
        arreter();
        setSchemaEnPause(true);
        toast({
            title: t('temps_reel.schema_en_pause.title'),
            description: t('temps_reel.schema_en_pause.description'),
        });
    }, [arreter, t]);

    const relire = useCallback(
        async (id: string, dispositions: Dispositions): Promise<Relecture> => {
            try {
                const reponse = await ouvrirProjet(id);
                const numero = reponse.numero_sequence;
                const serveur = toLocalDiagram(reponse);
                return {
                    numero,
                    appliquer: () => {
                        dispositions.initialiser(serveur.tables ?? [], numero);
                        dispositions.liberer(numero);
                        afficher((aCopier) => {
                            const {
                                diagramme,
                                afficherDiagramme,
                                viderHistorique,
                            } = optionsRef.current;
                            const connues = idsAffiches(diagramme);
                            const fusion = fusionnerProjet(diagramme, serveur);
                            // Comme pour une opération reçue : les déplacements
                            // restent annulables.
                            viderHistorique();
                            afficherDiagramme({
                                ...fusion,
                                tables: superposerTout(
                                    dispositions,
                                    fusion.tables ?? []
                                ),
                            });
                            aCopier.projet = true;
                            aCopier.nouvelles.push(
                                ...[...idsAffiches(fusion)].filter(
                                    (table) => !connues.has(table)
                                )
                            );
                        });
                    },
                };
            } catch (error) {
                if (estRefus(error) && suiviRef.current?.id === id) {
                    mettreSchemaEnPause();
                }
                throw error;
            }
        },
        [afficher, mettreSchemaEnPause]
    );

    /** Remet ces tables à la disposition enregistrée. */
    const revenir = useCallback(
        (dispositions: Dispositions, ids: string[]) => {
            // Après un aperçu, le projet est relu de toute façon.
            if (ids.length === 0 || optionsRef.current.apercu) {
                return;
            }
            afficher((aCopier) => {
                optionsRef.current.setTables((tables) =>
                    superposerTout(dispositions, tables)
                );
                aCopier.elements = true;
                ids.forEach((id) => aCopier.tables.add(id));
            });
        },
        [afficher]
    );

    const suivreSchema: SchemaEnDirect['suivreSchema'] = useCallback(
        (id, version) => {
            arreter();
            setSchemaEnPause(version === undefined);
            if (version === undefined) {
                return;
            }
            const suivi = creerSuivi({
                numero: version.numero,
                relire: () => relire(id, dispositions),
            });
            const dispositions = creerDispositions({
                envoyer: (changements) => patchDisposition(id, changements),
                surReponse: ({ numero, tables }) => {
                    suivi.recevoir(numero, () =>
                        appliquerEffet(
                            { type: 'disposition', tables },
                            numero,
                            {
                                dispositions,
                            }
                        )
                    );
                    revenir(dispositions, dispositions.liberer(suivi.numero()));
                },
                surEchec: (error, ids) => {
                    revenir(dispositions, ids);
                    const { titleKey, descriptionKey, serverMessage } =
                        describeTableApiError(error, 'update');
                    toast({
                        variant: 'destructive',
                        title: tRef.current(titleKey),
                        description:
                            serverMessage ?? tRef.current(descriptionKey),
                    });
                    if (!estRefus(error)) {
                        // Le serveur a pu écrire sans que la réponse arrive.
                        suivi.actualiser();
                    }
                },
            });
            dispositions.initialiser(version.tables, version.numero);
            if (optionsRef.current.apercu) {
                suivi.suspendre();
            }
            suiviRef.current = { id, suivi, dispositions };
        },
        [arreter, relire, appliquerEffet, revenir]
    );

    const appliquerOperation: SchemaEnDirect['appliquerOperation'] =
        useCallback(
            (idProjet, operation) => {
                if (optionsRef.current.diagramme.id !== idProjet) {
                    // Réponse tardive d'un projet quitté : rien à afficher.
                    return true;
                }
                const suivi = suiviRef.current;
                if (!suivi) {
                    return false;
                }
                if (suivi.id !== idProjet) {
                    return true;
                }
                const effet = lireEffet(operation);
                if (!effet) {
                    suivi.suivi.synchroniser(operation.numero);
                    return true;
                }
                suivi.suivi.recevoir(operation.numero, () =>
                    appliquerEffet(effet, operation.numero, suivi)
                );
                return true;
            },
            [appliquerEffet]
        );

    const synchroniserSchema: SchemaEnDirect['synchroniserSchema'] =
        useCallback((numero) => {
            suiviRef.current?.suivi.synchroniser(numero);
        }, []);

    const modifierTable: SchemaEnDirect['modifierTable'] = useCallback(
        (id, modifier) =>
            afficher((aCopier) => {
                optionsRef.current.setTables((tables) =>
                    tables.map((table) =>
                        table.id === id ? modifier(table) : table
                    )
                );
                aCopier.elements = true;
                aCopier.tables.add(id);
            }),
        [afficher]
    );

    const dernierEnvoiRef = useRef(-Infinity);
    useEffect(() => {
        const partir = () => suiviRef.current?.dispositions.envoyerMaintenant();
        window.addEventListener('pagehide', partir);
        return () => window.removeEventListener('pagehide', partir);
    }, []);

    const enregistrerDisposition: SchemaEnDirect['enregistrerDisposition'] =
        useCallback((avant, apres) => {
            const { apercu, diagramme } = optionsRef.current;
            const suivi = suiviRef.current;
            if (!suivi || apercu || suivi.id !== diagramme.id) {
                return false;
            }
            const changements = changementsDisposition(avant, apres);
            if (changements.length > 0) {
                const rapproche =
                    Date.now() - dernierEnvoiRef.current < DELAI_CALME_MS;
                dernierEnvoiRef.current = Date.now();
                suivi.dispositions.enregistrer(
                    changements,
                    rapproche ||
                        changements.some(
                            ({ width, color }) =>
                                width !== undefined || color !== undefined
                        )
                        ? DELAI_CALME_MS
                        : 0
                );
            }
            return true;
        }, []);

    const numeroSchema = useCallback(
        () =>
            optionsRef.current.apercu
                ? undefined
                : suiviRef.current?.suivi.numero(),
        []
    );
    const numeroDisposition = useCallback(
        (idTable: string) =>
            suiviRef.current?.dispositions.numeroDe(idTable) ?? 0,
        []
    );

    const afficherPuisRelire = useCallback((diagramme: Diagram) => {
        optionsRef.current.remplacer(diagramme);
        if (suiviRef.current?.id === diagramme.id) {
            suiviRef.current.suivi.actualiser();
        }
    }, []);

    const attendreCopie = useCallback(() => copieRef.current, []);

    const { apercu } = options;
    useEffect(() => {
        const suivi = suiviRef.current?.suivi;
        if (apercu) {
            suivi?.suspendre();
        } else {
            // Hors de l'effet : React n'affiche rien pendant qu'il tourne.
            queueMicrotask(() => suivi?.reprendre());
        }
    }, [apercu]);

    // Autre diagramme affiché : le suivi de l'ancien s'arrête.
    const { id: diagramId } = options.diagramme;
    useEffect(() => {
        if (suiviRef.current && suiviRef.current.id !== diagramId) {
            arreter();
        }
    }, [diagramId, arreter]);
    useEffect(() => arreter, [arreter]);

    return {
        suivreSchema,
        mettreSchemaEnPause,
        appliquerOperation,
        synchroniserSchema,
        schemaEnPause,
        modifierTable,
        afficherPuisRelire,
        generation,
        enregistrerDisposition,
        numeroSchema,
        numeroDisposition,
        attendreCopie,
    };
};
