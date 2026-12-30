import { useCallback, useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { toast } from '@/components/toast/use-toast';
import { ApiError } from '@/lib/api/http-client';
import { ouvrirProjet, toLocalDiagram } from '@/lib/api/projets-api';
import type { DBDependency } from '@/lib/domain/db-dependency';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import type { DBTable } from '@/lib/domain/db-table';
import type { Diagram } from '@/lib/domain/diagram';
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
> {
    /** Modifie une table à l'écran et dans la copie locale, sans le serveur. */
    modifierTable: (id: string, modifier: (table: DBTable) => DBTable) => void;
    /**
     * Affiche un état qui n'est pas la dernière version du serveur (retour en
     * arrière, dump analysé ici), puis relit le projet.
     */
    afficherPuisRelire: (diagramme: Diagram) => void;
    /** Change à chaque opération : ce qui a été lu avant est périmé. */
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
    // Dernier rendu : le suivi vit plus longtemps qu'un rendu.
    const optionsRef = useRef(options);
    optionsRef.current = options;

    const suiviRef = useRef<{ id: string; suivi: Suivi } | null>(null);
    const [schemaEnPause, setSchemaEnPause] = useState(false);

    const aCopierRef = useRef<ACopier>(rienACopier());
    const copieRef = useRef<Promise<void>>(Promise.resolve());
    const [version, setVersion] = useState(0);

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
        (effet: Effet) => {
            if (effet.type === 'rien') {
                return;
            }
            afficher((aCopier) => {
                const { setTables, setRelationships, setDependencies } =
                    optionsRef.current;
                setTables((tables) => tablesApres(tables, effet));
                setRelationships((relations) =>
                    relationsApres(relations, effet)
                );
                setDependencies((dependances) =>
                    dependancesApres(dependances, effet)
                );
                aCopier.elements = true;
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
        async (id: string): Promise<Relecture> => {
            try {
                const reponse = await ouvrirProjet(id);
                return {
                    numero: reponse.numero_sequence,
                    appliquer: () =>
                        afficher((aCopier) => {
                            const { diagramme, remplacer } = optionsRef.current;
                            const connues = idsAffiches(diagramme);
                            const fusion = fusionnerProjet(
                                diagramme,
                                toLocalDiagram(reponse)
                            );
                            remplacer(fusion);
                            aCopier.projet = true;
                            aCopier.nouvelles.push(
                                ...[...idsAffiches(fusion)].filter(
                                    (table) => !connues.has(table)
                                )
                            );
                        }),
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

    const suivreSchema: SchemaEnDirect['suivreSchema'] = useCallback(
        (id, numero) => {
            arreter();
            setSchemaEnPause(numero === undefined);
            if (numero === undefined) {
                return;
            }
            const suivi = creerSuivi({ numero, relire: () => relire(id) });
            if (optionsRef.current.apercu) {
                suivi.suspendre();
            }
            suiviRef.current = { id, suivi };
        },
        [arreter, relire]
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
                    appliquerEffet(effet)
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
        generation: version,
        attendreCopie,
    };
};
