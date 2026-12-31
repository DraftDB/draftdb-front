import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { flushSync } from 'react-dom';
import type { DBTable } from '@/lib/domain/db-table';
import { deepCopy, generateId } from '@/lib/utils';
import { defaultTableColor, defaultAreaColor, viewColor } from '@/lib/colors';
import type { ChartDBContext, ChartDBEvent } from './chartdb-context';
import { chartDBContext } from './chartdb-context';
import { DatabaseType } from '@/lib/domain/database-type';
import type { DBField } from '@/lib/domain/db-field';
import {
    getTableIndexesWithPrimaryKey,
    type DBIndex,
} from '@/lib/domain/db-index';
import type { DBCheckConstraint } from '@/lib/domain/db-check-constraint';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import { useStorage } from '@/hooks/use-storage';
import { useRedoUndoStack } from '@/hooks/use-redo-undo-stack';
import type { Diagram } from '@/lib/domain/diagram';
import type { DatabaseEdition } from '@/lib/domain/database-edition';
import type { DBSchema } from '@/lib/domain/db-schema';
import {
    databasesWithSchemas,
    schemaNameToSchemaId,
} from '@/lib/domain/db-schema';
import { defaultSchemas } from '@/lib/data/default-schemas';
import { useEventEmitter } from 'ahooks';
import type { DBDependency } from '@/lib/domain/db-dependency';
import type { Area } from '@/lib/domain/area';
import type { Note } from '@/lib/domain/note';
import { storageInitialValue } from '../storage-context/storage-context';
import { useDiff } from '../diff-context/use-diff';
import type { DiffCalculatedEvent } from '../diff-context/diff-context';
import {
    DBCustomTypeKind,
    type DBCustomType,
} from '@/lib/domain/db-custom-type';
import { getDefaultPrimaryKeyType } from '@/lib/data/data-types/data-types';
import {
    getDefaultTableName,
    getUniqueTableName,
} from '@/lib/domain/table-name';
import { isApiConfigured } from '@/lib/api/http-client';
import {
    defaultRelationName,
    deleteRelation,
    describeRelationApiError,
    describeRelationDeleteApiError,
    describeRelationUpdateApiError,
    isRelationBodyUnchanged,
    isRelationNotFound,
    orientRelationshipForServer,
    postRelation,
    putRelation,
    toRelationUpdateBody,
    uniqueRelationName,
    type PostRelationResponse,
    type PutRelationResponse,
} from '@/lib/api/relations-api';
import {
    deleteTable,
    describeTableApiError,
    FIELD_CHAMPS_KEYS,
    getTableLinksFromConfirmation,
    isConfirmationRequired,
    patchTable,
    postTable,
    type TableAvertissement,
} from '@/lib/api/tables-api';
import {
    planAddField,
    planFieldChanges,
    planRemoveField,
    planTableChanges,
    type PlannedChange,
} from '@/lib/api/table-changes';
import { toast } from '@/components/toast/use-toast';
import { useTranslation } from 'react-i18next';
import i18n from 'i18next';
import type { Operation } from '@/lib/temps-reel/messages';
import {
    actionModifierTables,
    survitAuServeur,
} from '../history-context/modifications-tables';
import { useSchemaEnDirect } from './use-schema-en-direct';

export interface ChartDBProviderProps {
    diagram?: Diagram;
    readonly?: boolean;
}

const warningsOf = (response: {
    avertissement?: TableAvertissement | null;
    avertissements?: TableAvertissement[];
}): TableAvertissement[] =>
    response.avertissements ??
    (response.avertissement ? [response.avertissement] : []);

/** Propriétés d'une colonne tenues par le serveur. */
const CHAMPS_DU_SERVEUR = new Set<string>([
    'name',
    'primaryKey',
    ...FIELD_CHAMPS_KEYS,
]);

/** Écriture acceptée par le serveur, sous la forme que le canal diffuse. */
const operationDe = (
    numero: number,
    cible: 'table' | 'relation' | 'projet',
    action: 'ajout' | 'modification' | 'suppression' | 'import',
    idEntite: string | null,
    apres: object | null = null
): Operation => ({
    numero,
    cible,
    action,
    idEntite,
    // Seul le canal connaît l'auteur ; l'éditeur n'en a pas besoin.
    idAuteur: '',
    recharger: action === 'import',
    apres: apres as Operation['apres'],
});

export const ChartDBProvider: React.FC<
    React.PropsWithChildren<ChartDBProviderProps>
> = ({ children, diagram, readonly: readonlyProp }) => {
    const { t } = useTranslation();
    const { hasDiff } = useDiff();
    const storageDB = useStorage();
    const events = useEventEmitter<ChartDBEvent>();
    const {
        addUndoAction: empilerAnnulation,
        resetRedoStack,
        resetUndoStack,
        filtrer: filtrerHistorique,
    } = useRedoUndoStack();

    const [diagramId, setDiagramId] = useState('');
    const [diagramName, setDiagramName] = useState('');
    const [diagramCreatedAt, setDiagramCreatedAt] = useState<Date>(new Date());
    const [diagramUpdatedAt, setDiagramUpdatedAt] = useState<Date>(new Date());
    const [databaseType, setDatabaseType] = useState<DatabaseType>(
        DatabaseType.GENERIC
    );
    const [databaseEdition, setDatabaseEdition] = useState<
        DatabaseEdition | undefined
    >();
    const [tables, setTables] = useState<DBTable[]>(diagram?.tables ?? []);
    const [relationships, setRelationships] = useState<DBRelationship[]>(
        diagram?.relationships ?? []
    );
    const [dependencies, setDependencies] = useState<DBDependency[]>(
        diagram?.dependencies ?? []
    );
    const [areas, setAreas] = useState<Area[]>(diagram?.areas ?? []);
    const [customTypes, setCustomTypes] = useState<DBCustomType[]>(
        diagram?.customTypes ?? []
    );
    const [notes, setNotes] = useState<Note[]>(diagram?.notes ?? []);

    const { events: diffEvents } = useDiff();

    const [highlightedCustomTypeId, setHighlightedCustomTypeId] =
        useState<string>();

    const diffCalculatedHandler = useCallback((event: DiffCalculatedEvent) => {
        const { tablesToAdd, fieldsToAdd, relationshipsToAdd, areasToAdd } =
            event.data;
        setTables((tables) =>
            [...tables, ...(tablesToAdd ?? [])].map((table) => {
                const fields = fieldsToAdd.get(table.id);
                return fields
                    ? { ...table, fields: [...table.fields, ...fields] }
                    : table;
            })
        );
        setRelationships((relationships) => [
            ...relationships,
            ...(relationshipsToAdd ?? []),
        ]);
        setAreas((areas) => [...areas, ...(areasToAdd ?? [])]);
    }, []);

    diffEvents.useSubscription(diffCalculatedHandler);

    const defaultSchemaName = useMemo(
        () => defaultSchemas[databaseType],
        [databaseType]
    );

    // Aperçu : rien n'est gardé. À ne pas confondre avec le verrou, sous lequel
    // la copie locale suit toujours le serveur.
    const apercu = readonlyProp ?? hasDiff ?? false;
    const [schemaVerrouille, verrouillerSchema] = useState(false);
    const readonly = apercu || schemaVerrouille;

    const schemas = useMemo(
        () =>
            databasesWithSchemas.includes(databaseType)
                ? [
                      ...new Set(
                          tables
                              .map((table) => table.schema)
                              .filter((schema) => !!schema) as string[]
                      ),
                  ]
                      .sort((a, b) => {
                          if (a === defaultSchemaName) return -1;
                          if (b === defaultSchemaName) return 1;
                          return a.localeCompare(b);
                      })
                      .map(
                          (schema): DBSchema => ({
                              id: schemaNameToSchemaId(schema),
                              name: schema,
                              tableCount: tables.filter(
                                  (table) => table.schema === schema
                              ).length,
                          })
                      )
                : [],
        [tables, defaultSchemaName, databaseType]
    );

    const db = useMemo(
        () => (apercu ? storageInitialValue : storageDB),
        [storageDB, apercu]
    );

    const currentDiagram: Diagram = useMemo(
        () => ({
            id: diagramId,
            name: diagramName,
            createdAt: diagramCreatedAt,
            updatedAt: diagramUpdatedAt,
            databaseType,
            databaseEdition,
            tables,
            relationships,
            dependencies,
            areas,
            customTypes,
            notes,
        }),
        [
            diagramId,
            diagramName,
            databaseType,
            databaseEdition,
            tables,
            relationships,
            dependencies,
            areas,
            customTypes,
            notes,
            diagramCreatedAt,
            diagramUpdatedAt,
        ]
    );

    /** Affiche ce diagramme, sans toucher à l'historique d'annulation. */
    const afficherDiagramme: ChartDBContext['loadDiagramFromData'] =
        useCallback(
            (diagram) => {
                setDiagramId(diagram.id);
                setDiagramName(diagram.name);
                setDatabaseType(diagram.databaseType);
                setDatabaseEdition(diagram.databaseEdition);
                setTables(diagram.tables ?? []);
                setRelationships(diagram.relationships ?? []);
                setDependencies(diagram.dependencies ?? []);
                setAreas(diagram.areas ?? []);
                setCustomTypes(diagram.customTypes ?? []);
                setDiagramCreatedAt(diagram.createdAt);
                setDiagramUpdatedAt(diagram.updatedAt);
                setHighlightedCustomTypeId(undefined);
                setNotes(diagram.notes ?? []);

                events.emit({ action: 'load_diagram', data: { diagram } });
            },
            [
                setDiagramId,
                setDiagramName,
                setDatabaseType,
                setDatabaseEdition,
                setTables,
                setRelationships,
                setDependencies,
                setAreas,
                setCustomTypes,
                setDiagramCreatedAt,
                setDiagramUpdatedAt,
                setHighlightedCustomTypeId,
                events,
                setNotes,
            ]
        );

    const loadDiagramFromData: ChartDBContext['loadDiagramFromData'] =
        useCallback(
            (diagram) => {
                afficherDiagramme(diagram);
                resetRedoStack();
                resetUndoStack();
            },
            [afficherDiagramme, resetRedoStack, resetUndoStack]
        );

    const viderHistorique = useCallback(
        () => filtrerHistorique(survitAuServeur),
        [filtrerHistorique]
    );

    const {
        suivreSchema,
        mettreSchemaEnPause,
        appliquerOperation,
        synchroniserSchema,
        schemaEnPause,
        modifierTable,
        afficherPuisRelire,
        enregistrerDisposition,
        numeroSchema,
        numeroDisposition,
        generation,
        attendreCopie,
    } = useSchemaEnDirect({
        diagramme: currentDiagram,
        apercu: hasDiff,
        storage: storageDB,
        setTables,
        setRelationships,
        setDependencies,
        remplacer: loadDiagramFromData,
        afficherDiagramme,
        viderHistorique,
        events,
    });

    // Une modification locale finit d'être écrite après l'arrivée d'une
    // opération : son état d'avant est périmé, l'annuler déferait l'opération.
    const generationRef = useRef(generation);
    generationRef.current = generation;
    const addUndoAction: typeof empilerAnnulation = useCallback(
        (action) => {
            if (generationRef.current === generation) {
                empilerAnnulation(action);
            }
        },
        [empilerAnnulation, generation]
    );
    /** Schéma suivi : n'empile que ce qui a changé. false : à empiler entier. */
    const empilerModification = useCallback(
        (avant: DBTable[], apres: DBTable[]): boolean => {
            const action = actionModifierTables(avant, apres);
            if (action) {
                empilerAnnulation(action);
                resetRedoStack();
            }
            return action !== undefined;
        },
        [empilerAnnulation, resetRedoStack]
    );

    const clearDiagramData: ChartDBContext['clearDiagramData'] =
        useCallback(async () => {
            // Le serveur garde le schéma : seul cet éditeur est vidé.
            mettreSchemaEnPause();
            const updatedAt = new Date();
            setTables([]);
            setRelationships([]);
            setDependencies([]);
            setAreas([]);
            setCustomTypes([]);
            setNotes([]);
            setDiagramUpdatedAt(updatedAt);

            resetRedoStack();
            resetUndoStack();

            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
                db.deleteDiagramTables(diagramId),
                db.deleteDiagramRelationships(diagramId),
                db.deleteDiagramDependencies(diagramId),
                db.deleteDiagramAreas(diagramId),
                db.deleteDiagramCustomTypes(diagramId),
                db.deleteDiagramNotes(diagramId),
            ]);
        }, [
            db,
            diagramId,
            resetRedoStack,
            resetUndoStack,
            mettreSchemaEnPause,
        ]);

    const deleteDiagram: ChartDBContext['deleteDiagram'] =
        useCallback(async () => {
            setDiagramId('');
            setDiagramName('');
            setDatabaseType(DatabaseType.GENERIC);
            setDatabaseEdition(undefined);
            setTables([]);
            setRelationships([]);
            setDependencies([]);
            setAreas([]);
            setCustomTypes([]);
            setNotes([]);
            resetRedoStack();
            resetUndoStack();

            await Promise.all([
                db.deleteDiagramTables(diagramId),
                db.deleteDiagramRelationships(diagramId),
                db.deleteDiagram(diagramId),
                db.deleteDiagramDependencies(diagramId),
                db.deleteDiagramAreas(diagramId),
                db.deleteDiagramCustomTypes(diagramId),
                db.deleteDiagramNotes(diagramId),
            ]);
        }, [db, diagramId, resetRedoStack, resetUndoStack]);

    const updateDiagramUpdatedAt: ChartDBContext['updateDiagramUpdatedAt'] =
        useCallback(async () => {
            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);
            await db.updateDiagram({
                id: diagramId,
                attributes: { updatedAt },
            });
        }, [db, diagramId, setDiagramUpdatedAt]);

    const updateDatabaseType: ChartDBContext['updateDatabaseType'] =
        useCallback(
            async (databaseType) => {
                setDatabaseType(databaseType);
                await db.updateDiagram({
                    id: diagramId,
                    attributes: {
                        databaseType,
                    },
                });
            },
            [db, diagramId, setDatabaseType]
        );

    const updateDatabaseEdition: ChartDBContext['updateDatabaseEdition'] =
        useCallback(
            async (databaseEdition) => {
                setDatabaseEdition(databaseEdition);
                await db.updateDiagram({
                    id: diagramId,
                    attributes: {
                        databaseEdition,
                    },
                });
            },
            [db, diagramId, setDatabaseEdition]
        );

    const updateDiagramId: ChartDBContext['updateDiagramId'] = useCallback(
        async (id) => {
            const prevId = diagramId;
            setDiagramId(id);
            await db.updateDiagram({ id: prevId, attributes: { id } });
        },
        [db, diagramId, setDiagramId]
    );

    const updateDiagramName: ChartDBContext['updateDiagramName'] = useCallback(
        async (name, options = { updateHistory: true }) => {
            const prevName = diagramName;
            setDiagramName(name);
            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);
            await db.updateDiagram({
                id: diagramId,
                attributes: { name, updatedAt },
            });

            if (options.updateHistory) {
                addUndoAction({
                    action: 'updateDiagramName',
                    redoData: { name },
                    undoData: { name: prevName },
                });
                resetRedoStack();
            }
        },
        [
            db,
            diagramId,
            setDiagramName,
            addUndoAction,
            diagramName,
            resetRedoStack,
        ]
    );

    const addTables: ChartDBContext['addTables'] = useCallback(
        async (tablesToAdd: DBTable[], options = { updateHistory: true }) => {
            // Import local : ces tables ne partent pas au serveur.
            if (tablesToAdd.length > 0) {
                mettreSchemaEnPause();
            }
            setTables((currentTables) => [...currentTables, ...tablesToAdd]);
            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);
            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
                ...tablesToAdd.map((table) =>
                    db.addTable({ diagramId, table })
                ),
            ]);

            events.emit({
                action: 'add_tables',
                data: { tables: tablesToAdd },
            });

            if (options.updateHistory) {
                addUndoAction({
                    action: 'addTables',
                    redoData: { tables: tablesToAdd },
                    undoData: { tableIds: tablesToAdd.map((t) => t.id) },
                });
                resetRedoStack();
            }
        },
        [
            db,
            diagramId,
            setTables,
            addUndoAction,
            resetRedoStack,
            events,
            mettreSchemaEnPause,
        ]
    );

    const addTable: ChartDBContext['addTable'] = useCallback(
        async (table: DBTable, options = { updateHistory: true }) => {
            return addTables([table], options);
        },
        [addTables]
    );

    // Garde anti double-clic : une seule création à la fois en mode API.
    const creatingTableRef = useRef(false);

    const createTable: ChartDBContext['createTable'] = useCallback(
        async (attributes) => {
            const apiMode = isApiConfigured();
            const isView = attributes?.isView ?? false;
            // Schéma de la table : celui de l'attribut, sinon celui par défaut
            // du type de base.
            const schema = attributes?.schema ?? defaultSchemas[databaseType];
            const table: DBTable = {
                id: generateId(),
                name: getDefaultTableName(tables, isView),
                x: 0,
                y: 0,
                fields: [
                    {
                        id: generateId(),
                        name: 'id',
                        type: getDefaultPrimaryKeyType(databaseType),
                        unique: true,
                        nullable: false,
                        primaryKey: true,
                        createdAt: Date.now(),
                    },
                ],
                indexes: [],
                color: attributes?.isView ? viewColor : defaultTableColor,
                createdAt: Date.now(),
                isView: false,
                order: tables.length,
                ...attributes,
                schema,
            };

            // Mode API : un nom passé en attribut (duplication…) est rendu
            // unique dans le schéma. En mode local, les doublons restent
            // acceptés comme dans ChartDB d'origine.
            if (apiMode && attributes?.name !== undefined) {
                table.name = getUniqueTableName({
                    tables,
                    baseName: attributes.name,
                    schema,
                });
            }

            table.indexes = getTableIndexesWithPrimaryKey({
                table,
            });

            if (!apiMode) {
                await addTable(table);
                return table;
            }

            if (creatingTableRef.current) {
                return null;
            }
            creatingTableRef.current = true;
            try {
                // Mode bloquant : la table n'apparaît qu'après le 201.
                const response = await postTable(diagramId, table);
                if (
                    appliquerOperation(
                        diagramId,
                        operationDe(
                            response.numero_sequence,
                            'table',
                            'ajout',
                            table.id,
                            table
                        )
                    )
                ) {
                    await attendreCopie();
                } else {
                    await addTable(table, { updateHistory: false });
                }

                if (response.avertissement) {
                    toast({
                        title: t('api_errors.table.warnings_title'),
                        description: response.avertissement.message,
                    });
                }
                return table;
            } catch (error) {
                const description = describeTableApiError(error);
                toast({
                    variant: 'destructive',
                    title: t(description.titleKey),
                    description:
                        description.serverMessage ??
                        t(description.descriptionKey),
                });
                return null;
            } finally {
                creatingTableRef.current = false;
            }
        },
        [
            addTable,
            tables,
            databaseType,
            diagramId,
            t,
            appliquerOperation,
            attendreCopie,
        ]
    );

    const getTable: ChartDBContext['getTable'] = useCallback(
        (id: string) => tables.find((table) => table.id === id) ?? null,
        [tables]
    );

    const removeTables: ChartDBContext['removeTables'] = useCallback(
        async (ids, options) => {
            const tables = ids.map((id) => getTable(id)).filter((t) => !!t);
            const relationshipsToRemove = relationships.filter(
                (relationship) =>
                    ids.includes(relationship.sourceTableId) ||
                    ids.includes(relationship.targetTableId)
            );

            const dependenciesToRemove = dependencies.filter(
                (dependency) =>
                    ids.includes(dependency.tableId) ||
                    ids.includes(dependency.dependentTableId)
            );

            setRelationships((relationships) =>
                relationships.filter(
                    (relationship) =>
                        !relationshipsToRemove.some(
                            (r) => r.id === relationship.id
                        )
                )
            );

            setDependencies((dependencies) =>
                dependencies.filter(
                    (dependency) =>
                        !dependenciesToRemove.some(
                            (d) => d.id === dependency.id
                        )
                )
            );

            setTables((tables) =>
                tables.filter((table) => !ids.includes(table.id))
            );

            events.emit({ action: 'remove_tables', data: { tableIds: ids } });

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);
            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
                ...relationshipsToRemove.map((relationship) =>
                    db.deleteRelationship({ diagramId, id: relationship.id })
                ),
                ...dependenciesToRemove.map((dependency) =>
                    db.deleteDependency({ diagramId, id: dependency.id })
                ),
                ...ids.map((id) => db.deleteTable({ diagramId, id })),
            ]);

            if (tables.length > 0 && options?.updateHistory) {
                addUndoAction({
                    action: 'removeTables',
                    redoData: {
                        tableIds: ids,
                    },
                    undoData: {
                        tables,
                        relationships: relationshipsToRemove,
                        dependencies: dependenciesToRemove,
                    },
                });
                resetRedoStack();
            }
        },
        [
            db,
            diagramId,
            setTables,
            addUndoAction,
            resetRedoStack,
            getTable,
            relationships,
            events,
            dependencies,
        ]
    );

    const removeTable: ChartDBContext['removeTable'] = useCallback(
        async (id: string, options = { updateHistory: true }) => {
            return removeTables([id], options);
        },
        [removeTables]
    );

    // Un seul parcours de suppression à la fois (double-clic, Suppr répété).
    const isDeletingTableRef = useRef(false);

    const deleteTableWithApi: ChartDBContext['deleteTableWithApi'] =
        useCallback(
            async (id, confirm) => {
                const table = getTable(id);
                if (!table || isDeletingTableRef.current) {
                    return 'cancelled';
                }
                isDeletingTableRef.current = true;

                const notifyError = (error: unknown) => {
                    const description = describeTableApiError(error, 'delete');
                    toast({
                        variant: 'destructive',
                        title: i18n.t(description.titleKey),
                        description:
                            description.serverMessage ??
                            i18n.t(description.descriptionKey),
                    });
                };

                try {
                    let numero: number | undefined;

                    // 1er appel, sans confirmation : le serveur n'écrit rien.
                    try {
                        // Garde-fou : un 2xx tient lieu d'accord du serveur.
                        const response = await deleteTable(diagramId, id, {
                            confirmation: false,
                        });
                        numero = response.numero_sequence;
                    } catch (error) {
                        if (!isConfirmationRequired(error)) {
                            notifyError(error);
                            return 'error';
                        }
                        const links = getTableLinksFromConfirmation(error);
                        if (!links) {
                            // 409 sans liste exploitable : réponse inattendue.
                            notifyError(error);
                            return 'error';
                        }
                        const confirmed = await confirm(table, links);
                        if (!confirmed) {
                            return 'cancelled';
                        }
                    }

                    // 2e appel, avec confirmation : seul appel qui écrit.
                    if (numero === undefined) {
                        try {
                            const response = await deleteTable(diagramId, id, {
                                confirmation: true,
                            });
                            numero = response.numero_sequence;
                        } catch (error) {
                            // Aucun traitement à part, 404 compris : la table
                            // reste dans le diagramme.
                            notifyError(error);
                            return 'error';
                        }
                    }

                    // Retrait local seulement après l'accord du serveur, sans
                    // undo (aucune route ne restaure une table). Les relations
                    // et dépendances liées partent avec la table via
                    // removeTables : voir RG-13, CU 2.4 et CU 2.5.
                    if (
                        appliquerOperation(
                            diagramId,
                            operationDe(numero, 'table', 'suppression', id)
                        )
                    ) {
                        await attendreCopie();
                    } else {
                        await removeTables([id], { updateHistory: false });
                    }
                    return 'deleted';
                } finally {
                    isDeletingTableRef.current = false;
                }
            },
            [
                diagramId,
                getTable,
                removeTables,
                appliquerOperation,
                attendreCopie,
            ]
        );

    // Les PATCH du CU 2.2 partent l'un après l'autre : le serveur numérote les
    // opérations dans l'ordre d'arrivée (RG-16), l'ordre des saisies est donc
    // conservé. Une tâche en échec ne bloque pas les suivantes.
    const patchQueueRef = useRef<Promise<unknown>>(Promise.resolve());
    const enqueuePatch = useCallback(
        <R,>(task: () => Promise<R>): Promise<R> => {
            const result = patchQueueRef.current.then(task, task);
            patchQueueRef.current = result.catch(() => undefined);
            return result;
        },
        []
    );

    const notifyUpdateError = useCallback((error: unknown) => {
        const description = describeTableApiError(error, 'update');
        toast({
            variant: 'destructive',
            title: i18n.t(description.titleKey),
            description:
                description.serverMessage ?? i18n.t(description.descriptionKey),
        });
    }, []);

    // Avertissements du serveur (EX-05) : ils préviennent, ils ne bloquent pas.
    const notifyWarnings = useCallback(
        (
            warnings: TableAvertissement[],
            titleKey = 'api_errors.table_update.warnings_title'
        ) => {
            const seen = new Set<string>();
            for (const warning of warnings) {
                const key = `${warning.code}|${warning.id_element ?? ''}|${warning.message}`;
                if (seen.has(key)) {
                    continue;
                }
                seen.add(key);
                toast({
                    title: t(titleKey),
                    description: warning.message,
                });
            }
        },
        [t]
    );

    /**
     * Envoie les changements un par un. S'arrête au premier refus (message
     * affiché) : `applied` liste ce que le serveur a accepté, à reporter dans
     * l'état local, sauf si `enDirect` : le schéma en direct s'en charge.
     */
    const sendChanges = useCallback(
        async <T extends object>(
            tableId: string,
            changes: PlannedChange<T>[]
        ): Promise<{
            applied: PlannedChange<T>[];
            failed: boolean;
            enDirect: boolean;
        }> => {
            const applied: PlannedChange<T>[] = [];
            const warnings: TableAvertissement[] = [];
            let failed = false;
            let enDirect = true;
            for (const change of changes) {
                try {
                    const response = await enqueuePatch(() =>
                        patchTable(diagramId, tableId, change.body)
                    );
                    warnings.push(...warningsOf(response));
                    applied.push(change);
                    enDirect =
                        appliquerOperation(
                            diagramId,
                            operationDe(
                                response.numero_sequence,
                                'table',
                                'modification',
                                tableId,
                                response.table
                            )
                        ) && enDirect;
                } catch (error) {
                    notifyUpdateError(error);
                    failed = true;
                    break;
                }
            }
            notifyWarnings(warnings);
            return { applied, failed, enDirect };
        },
        [
            diagramId,
            enqueuePatch,
            notifyUpdateError,
            notifyWarnings,
            appliquerOperation,
        ]
    );

    const updateTable: ChartDBContext['updateTable'] = useCallback(
        async (
            id: string,
            table: Partial<DBTable>,
            options = { updateHistory: true }
        ) => {
            let patch = table;
            let updateHistory = options.updateHistory;

            // Mode API (CU 2.2) : le renommage est accepté par le serveur
            // avant d'être appliqué ici. Le reste (position, couleur…) reste
            // local : ce ne sont pas des opérations numérotées.
            const current = getTable(id);
            if (isApiConfigured() && current) {
                const plan = planTableChanges(current, table);
                if (plan.changes.length > 0) {
                    const { applied, failed, enDirect } = await sendChanges(
                        id,
                        plan.changes
                    );
                    if (applied.length === 0) {
                        return;
                    }
                    if (enDirect) {
                        if (!failed) {
                            modifierTable(id, (table) => ({
                                ...table,
                                ...plan.localOnly,
                            }));
                            enregistrerDisposition(
                                [current],
                                [{ ...current, ...plan.localOnly }]
                            );
                        }
                        await attendreCopie();
                        return;
                    }
                    patch = Object.assign(
                        {},
                        ...applied.map((change) => change.local),
                        failed ? {} : plan.localOnly
                    );
                    // Pas d'annulation : aucune route ne défait une opération.
                    updateHistory = false;
                }
            }

            const prevTable = getTable(id);
            setTables((tables) =>
                tables.map((t) => (t.id === id ? { ...t, ...patch } : t))
            );
            const avant = prevTable ? [prevTable] : [];
            const apres = avant.map((t) => ({ ...t, ...patch }));
            const suivi = enregistrerDisposition(avant, apres);

            events.emit({
                action: 'update_table',
                data: { id, table: patch },
            });

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);
            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
                db.updateTable({ id, attributes: patch }),
            ]);

            if (
                !!prevTable &&
                updateHistory &&
                !(suivi && empilerModification(avant, apres))
            ) {
                addUndoAction({
                    action: 'updateTable',
                    redoData: { tableId: id, table: patch },
                    undoData: {
                        tableId: id,
                        // Le reste de la table a pu changer sur le serveur.
                        table: suivi
                            ? Object.fromEntries(
                                  Object.keys(patch).map((cle) => [
                                      cle,
                                      prevTable[cle as keyof DBTable],
                                  ])
                              )
                            : prevTable,
                    },
                });
                resetRedoStack();
            }
        },
        [
            db,
            setTables,
            empilerModification,
            enregistrerDisposition,
            addUndoAction,
            resetRedoStack,
            getTable,
            diagramId,
            events,
            sendChanges,
            modifierTable,
            attendreCopie,
        ]
    );

    const updateTablesState: ChartDBContext['updateTablesState'] = useCallback(
        async (
            updateFn: (tables: DBTable[]) => PartialExcept<DBTable, 'id'>[],
            options = { updateHistory: true, forceOverride: false }
        ) => {
            const updateTables = (prevTables: DBTable[]) => {
                const updatedTables = updateFn(prevTables);
                if (options.forceOverride) {
                    return updatedTables as DBTable[];
                }

                return prevTables
                    .map((prevTable) => {
                        const updatedTable = updatedTables.find(
                            (t) => t.id === prevTable.id
                        );
                        return updatedTable
                            ? { ...prevTable, ...updatedTable }
                            : prevTable;
                    })
                    .filter((prevTable) =>
                        updatedTables.some((t) => t.id === prevTable.id)
                    );
            };

            const prevTables = deepCopy(tables);
            const updatedTables = updateTables(tables);

            const tablesToDelete = prevTables.filter(
                (table) => !updatedTables.some((t) => t.id === table.id)
            );

            const relationshipsToRemove = relationships.filter((relationship) =>
                tablesToDelete.some(
                    (table) =>
                        table.id === relationship.sourceTableId ||
                        table.id === relationship.targetTableId
                )
            );

            const dependenciesToRemove = dependencies.filter((dependency) =>
                tablesToDelete.some(
                    (table) =>
                        table.id === dependency.tableId ||
                        table.id === dependency.dependentTableId
                )
            );

            setRelationships((relationships) =>
                relationships.filter(
                    (relationship) =>
                        !relationshipsToRemove.some(
                            (r) => r.id === relationship.id
                        )
                )
            );

            setDependencies((dependencies) =>
                dependencies.filter(
                    (dependency) =>
                        !dependenciesToRemove.some(
                            (d) => d.id === dependency.id
                        )
                )
            );

            setTables(updateTables);
            const suivi =
                tablesToDelete.length === 0 &&
                enregistrerDisposition(prevTables, updatedTables);

            events.emit({
                action: 'remove_tables',
                data: { tableIds: tablesToDelete.map((t) => t.id) },
            });

            const promises = [];
            for (const updatedTable of updatedTables) {
                promises.push(
                    db.putTable({
                        diagramId,
                        table: updatedTable,
                    })
                );
            }

            for (const table of tablesToDelete) {
                promises.push(db.deleteTable({ diagramId, id: table.id }));
            }

            for (const relationship of relationshipsToRemove) {
                promises.push(
                    db.deleteRelationship({ diagramId, id: relationship.id })
                );
            }

            for (const dependency of dependenciesToRemove) {
                promises.push(
                    db.deleteDependency({ diagramId, id: dependency.id })
                );
            }

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);
            promises.push(
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } })
            );

            await Promise.all(promises);

            if (
                options.updateHistory &&
                !(suivi && empilerModification(prevTables, updatedTables))
            ) {
                addUndoAction({
                    action: 'updateTablesState',
                    redoData: { tables: updatedTables },
                    undoData: {
                        tables: prevTables,
                        relationships: relationshipsToRemove,
                        dependencies: dependenciesToRemove,
                    },
                });
                resetRedoStack();
            }
        },
        [
            db,
            tables,
            setTables,
            diagramId,
            empilerModification,
            enregistrerDisposition,
            addUndoAction,
            resetRedoStack,
            relationships,
            events,
            dependencies,
        ]
    );

    const getField: ChartDBContext['getField'] = useCallback(
        (tableId: string, fieldId: string) => {
            const table = getTable(tableId);
            return table?.fields.find((f) => f.id === fieldId) ?? null;
        },
        [getTable]
    );

    const updateField: ChartDBContext['updateField'] = useCallback(
        async (
            tableId: string,
            fieldId: string,
            field: Partial<DBField>,
            options = { updateHistory: true }
        ) => {
            let patch = field;
            let updateHistory = options.updateHistory;

            // Mode API (CU 2.2) : un PATCH par changement (nom, propriétés,
            // clé primaire), appliqué ici une fois accepté par le serveur.
            const currentTable = getTable(tableId);
            const currentField = getField(tableId, fieldId);
            if (isApiConfigured() && currentTable && currentField) {
                const plan = planFieldChanges(
                    currentTable,
                    currentField,
                    field
                );
                if (plan.changes.length > 0) {
                    const { applied, failed, enDirect } = await sendChanges(
                        tableId,
                        plan.changes
                    );
                    if (applied.length === 0) {
                        return;
                    }
                    if (enDirect) {
                        // Le serveur vient de donner la valeur des autres.
                        const presentation = Object.fromEntries(
                            Object.entries(plan.localOnly).filter(
                                ([cle]) => !CHAMPS_DU_SERVEUR.has(cle)
                            )
                        );
                        if (!failed) {
                            modifierTable(tableId, (table) => ({
                                ...table,
                                fields: table.fields.map((f) =>
                                    f.id === fieldId
                                        ? { ...f, ...presentation }
                                        : f
                                ),
                            }));
                        }
                        await attendreCopie();
                        return;
                    }
                    patch = Object.assign(
                        {},
                        ...applied.map((change) => change.local),
                        failed ? {} : plan.localOnly
                    );
                    // Pas d'annulation : aucune route ne défait une opération.
                    updateHistory = false;
                }
            }

            const prevField = getField(tableId, fieldId);

            const updateTableFn = (table: DBTable) => {
                const updatedTable: DBTable = {
                    ...table,
                    fields: table.fields.map((f) =>
                        f.id === fieldId ? { ...f, ...patch } : f
                    ),
                } satisfies DBTable;

                updatedTable.indexes = getTableIndexesWithPrimaryKey({
                    table: updatedTable,
                });

                return updatedTable;
            };

            setTables((tables) =>
                tables.map((table) => {
                    if (table.id === tableId) {
                        return updateTableFn(table);
                    }

                    return table;
                })
            );

            const table = await db.getTable({ diagramId, id: tableId });
            if (!table) {
                return;
            }

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);
            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
                db.updateTable({
                    id: tableId,
                    attributes: {
                        ...updateTableFn(table),
                    },
                }),
            ]);

            if (!!prevField && updateHistory) {
                addUndoAction({
                    action: 'updateField',
                    redoData: {
                        tableId,
                        fieldId,
                        field: { ...prevField, ...patch },
                    },
                    undoData: { tableId, fieldId, field: prevField },
                });
                resetRedoStack();
            }
        },
        [
            db,
            diagramId,
            setTables,
            addUndoAction,
            resetRedoStack,
            getField,
            getTable,
            sendChanges,
            modifierTable,
            attendreCopie,
        ]
    );

    const removeField: ChartDBContext['removeField'] = useCallback(
        async (
            tableId: string,
            fieldId: string,
            options = { updateHistory: true }
        ) => {
            const updateTableFn = (table: DBTable) => {
                const updatedTable: DBTable = {
                    ...table,
                    fields: table.fields.filter((f) => f.id !== fieldId),
                } satisfies DBTable;

                updatedTable.indexes = getTableIndexesWithPrimaryKey({
                    table: updatedTable,
                });

                return updatedTable;
            };

            const fields = getTable(tableId)?.fields ?? [];
            const prevField = getField(tableId, fieldId);
            setTables((tables) =>
                tables.map((table) => {
                    if (table.id === tableId) {
                        return updateTableFn(table);
                    }

                    return table;
                })
            );

            events.emit({
                action: 'remove_field',
                data: {
                    tableId: tableId,
                    fieldId,
                    fields: fields.filter((f) => f.id !== fieldId),
                },
            });

            const table = await db.getTable({ diagramId, id: tableId });
            if (!table) {
                return;
            }

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);
            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
                db.updateTable({
                    id: tableId,
                    attributes: {
                        ...updateTableFn(table),
                    },
                }),
            ]);

            if (!!prevField && options.updateHistory) {
                addUndoAction({
                    action: 'removeField',
                    redoData: { tableId, fieldId },
                    undoData: { tableId, field: prevField },
                });
                resetRedoStack();
            }
        },
        [
            db,
            diagramId,
            setTables,
            addUndoAction,
            resetRedoStack,
            getField,
            getTable,
            events,
        ]
    );

    const addField: ChartDBContext['addField'] = useCallback(
        async (
            tableId: string,
            field: DBField,
            options = { updateHistory: true }
        ) => {
            let updateHistory = options.updateHistory;

            // Mode API (CU 2.2) : la colonne n'apparaît qu'après l'accord du
            // serveur ; en cas de refus, rien n'est ajouté.
            if (isApiConfigured()) {
                const { failed, enDirect } = await sendChanges(tableId, [
                    { body: planAddField(field), local: {} },
                ]);
                if (failed) {
                    return;
                }
                if (enDirect) {
                    await attendreCopie();
                    return;
                }
                updateHistory = false;
            }

            const fields = getTable(tableId)?.fields ?? [];
            setTables((tables) => {
                return tables.map((table) => {
                    if (table.id === tableId) {
                        db.updateTable({
                            id: tableId,
                            attributes: {
                                ...table,
                                fields: [...table.fields, field],
                            },
                        });

                        return { ...table, fields: [...table.fields, field] };
                    }

                    return table;
                });
            });

            events.emit({
                action: 'add_field',
                data: {
                    tableId: tableId,
                    field,
                    fields: [...fields, field],
                },
            });

            const table = await db.getTable({ diagramId, id: tableId });

            if (!table) {
                return;
            }

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);
            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
            ]);

            if (updateHistory) {
                addUndoAction({
                    action: 'addField',
                    redoData: { tableId, field },
                    undoData: { tableId, fieldId: field.id },
                });
                resetRedoStack();
            }
        },
        [
            db,
            diagramId,
            setTables,
            addUndoAction,
            resetRedoStack,
            events,
            getTable,
            sendChanges,
            attendreCopie,
        ]
    );

    const createField: ChartDBContext['createField'] = useCallback(
        async (tableId: string) => {
            const table = getTable(tableId);
            const field: DBField = {
                id: generateId(),
                name: `field_${(table?.fields?.length ?? 0) + 1}`,
                type: getDefaultPrimaryKeyType(databaseType),
                unique: false,
                nullable: true,
                primaryKey: false,
                createdAt: Date.now(),
            };

            await addField(tableId, field);

            return field;
        },
        [addField, getTable, databaseType]
    );

    const getIndex: ChartDBContext['getIndex'] = useCallback(
        (tableId: string, indexId: string) => {
            const table = getTable(tableId);
            return table?.indexes.find((i) => i.id === indexId) ?? null;
        },
        [getTable]
    );

    const addIndex: ChartDBContext['addIndex'] = useCallback(
        async (
            tableId: string,
            index: DBIndex,
            options = { updateHistory: true }
        ) => {
            setTables((tables) =>
                tables.map((table) =>
                    table.id === tableId
                        ? { ...table, indexes: [...table.indexes, index] }
                        : table
                )
            );

            const dbTable = await db.getTable({ diagramId, id: tableId });
            if (!dbTable) {
                return;
            }

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);
            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
                db.updateTable({
                    id: tableId,
                    attributes: {
                        ...dbTable,
                        indexes: [...dbTable.indexes, index],
                    },
                }),
            ]);

            if (options.updateHistory) {
                addUndoAction({
                    action: 'addIndex',
                    redoData: { tableId, index },
                    undoData: { tableId, indexId: index.id },
                });
                resetRedoStack();
            }
        },
        [db, diagramId, setTables, addUndoAction, resetRedoStack]
    );

    const removeIndex: ChartDBContext['removeIndex'] = useCallback(
        async (
            tableId: string,
            indexId: string,
            options = { updateHistory: true }
        ) => {
            const prevIndex = getIndex(tableId, indexId);
            setTables((tables) =>
                tables.map((table) =>
                    table.id === tableId
                        ? {
                              ...table,
                              indexes: table.indexes.filter(
                                  (i) => i.id !== indexId
                              ),
                          }
                        : table
                )
            );

            const dbTable = await db.getTable({
                diagramId,
                id: tableId,
            });

            if (!dbTable) {
                return;
            }

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);
            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
                db.updateTable({
                    id: tableId,
                    attributes: {
                        ...dbTable,
                        indexes: dbTable.indexes.filter(
                            (i) => i.id !== indexId
                        ),
                    },
                }),
            ]);

            if (!!prevIndex && options.updateHistory) {
                addUndoAction({
                    action: 'removeIndex',
                    redoData: { indexId, tableId },
                    undoData: { tableId, index: prevIndex },
                });
                resetRedoStack();
            }
        },
        [db, diagramId, setTables, addUndoAction, resetRedoStack, getIndex]
    );

    const createIndex: ChartDBContext['createIndex'] = useCallback(
        async (tableId: string) => {
            const table = getTable(tableId);
            const index: DBIndex = {
                id: generateId(),
                name: `index_${(table?.indexes?.length ?? 0) + 1}`,
                fieldIds: [],
                unique: false,
                createdAt: Date.now(),
            };

            await addIndex(tableId, index);

            return index;
        },
        [addIndex, getTable]
    );

    const updateIndex: ChartDBContext['updateIndex'] = useCallback(
        async (
            tableId: string,
            indexId: string,
            index: Partial<DBIndex>,
            options = { updateHistory: true }
        ) => {
            const prevIndex = getIndex(tableId, indexId);
            setTables((tables) =>
                tables.map((table) =>
                    table.id === tableId
                        ? {
                              ...table,
                              indexes: table.indexes.map((i) =>
                                  i.id === indexId ? { ...i, ...index } : i
                              ),
                          }
                        : table
                )
            );

            const dbTable = await db.getTable({ diagramId, id: tableId });

            if (!dbTable) {
                return;
            }

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);
            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
                db.updateTable({
                    id: tableId,
                    attributes: {
                        ...dbTable,
                        indexes: dbTable.indexes.map((i) =>
                            i.id === indexId ? { ...i, ...index } : i
                        ),
                    },
                }),
            ]);

            if (!!prevIndex && options.updateHistory) {
                addUndoAction({
                    action: 'updateIndex',
                    redoData: { tableId, indexId, index },
                    undoData: { tableId, indexId, index: prevIndex },
                });
                resetRedoStack();
            }
        },
        [db, diagramId, setTables, addUndoAction, resetRedoStack, getIndex]
    );

    const addCheckConstraint: ChartDBContext['addCheckConstraint'] =
        useCallback(
            async (
                tableId: string,
                constraint: DBCheckConstraint,
                options = { updateHistory: true }
            ) => {
                setTables((tables) =>
                    tables.map((t) =>
                        t.id === tableId
                            ? {
                                  ...t,
                                  checkConstraints: [
                                      ...(t.checkConstraints ?? []),
                                      constraint,
                                  ],
                              }
                            : t
                    )
                );

                const dbTable = await db.getTable({ diagramId, id: tableId });
                if (!dbTable) {
                    return;
                }

                const updatedAt = new Date();
                setDiagramUpdatedAt(updatedAt);
                await Promise.all([
                    db.updateDiagram({
                        id: diagramId,
                        attributes: { updatedAt },
                    }),
                    db.updateTable({
                        id: tableId,
                        attributes: {
                            ...dbTable,
                            checkConstraints: [
                                ...(dbTable.checkConstraints ?? []),
                                constraint,
                            ],
                        },
                    }),
                ]);

                if (options.updateHistory) {
                    addUndoAction({
                        action: 'addCheckConstraint',
                        redoData: { tableId, constraint },
                        undoData: { tableId, constraintId: constraint.id },
                    });
                    resetRedoStack();
                }
            },
            [db, diagramId, setTables, addUndoAction, resetRedoStack]
        );

    const createCheckConstraint: ChartDBContext['createCheckConstraint'] =
        useCallback(
            async (tableId: string) => {
                const constraint: DBCheckConstraint = {
                    id: generateId(),
                    expression: '',
                    createdAt: Date.now(),
                };

                await addCheckConstraint(tableId, constraint);

                return constraint;
            },
            [addCheckConstraint]
        );

    const removeCheckConstraint: ChartDBContext['removeCheckConstraint'] =
        useCallback(
            async (
                tableId: string,
                constraintId: string,
                options = { updateHistory: true }
            ) => {
                const table = getTable(tableId);
                const prevConstraint = table?.checkConstraints?.find(
                    (c) => c.id === constraintId
                );

                setTables((tables) =>
                    tables.map((t) =>
                        t.id === tableId
                            ? {
                                  ...t,
                                  checkConstraints: (
                                      t.checkConstraints ?? []
                                  ).filter((c) => c.id !== constraintId),
                              }
                            : t
                    )
                );

                const dbTable = await db.getTable({ diagramId, id: tableId });
                if (!dbTable) {
                    return;
                }

                const updatedAt = new Date();
                setDiagramUpdatedAt(updatedAt);
                await Promise.all([
                    db.updateDiagram({
                        id: diagramId,
                        attributes: { updatedAt },
                    }),
                    db.updateTable({
                        id: tableId,
                        attributes: {
                            ...dbTable,
                            checkConstraints: (
                                dbTable.checkConstraints ?? []
                            ).filter((c) => c.id !== constraintId),
                        },
                    }),
                ]);

                if (!!prevConstraint && options.updateHistory) {
                    addUndoAction({
                        action: 'removeCheckConstraint',
                        redoData: { tableId, constraintId },
                        undoData: { tableId, constraint: prevConstraint },
                    });
                    resetRedoStack();
                }
            },
            [db, diagramId, setTables, addUndoAction, resetRedoStack, getTable]
        );

    const updateCheckConstraint: ChartDBContext['updateCheckConstraint'] =
        useCallback(
            async (
                tableId: string,
                constraintId: string,
                constraint: Partial<DBCheckConstraint>,
                options = { updateHistory: true }
            ) => {
                const table = getTable(tableId);
                const prevConstraint = table?.checkConstraints?.find(
                    (c) => c.id === constraintId
                );

                setTables((tables) =>
                    tables.map((t) =>
                        t.id === tableId
                            ? {
                                  ...t,
                                  checkConstraints: (
                                      t.checkConstraints ?? []
                                  ).map((c) =>
                                      c.id === constraintId
                                          ? { ...c, ...constraint }
                                          : c
                                  ),
                              }
                            : t
                    )
                );

                const dbTable = await db.getTable({ diagramId, id: tableId });
                if (!dbTable) {
                    return;
                }

                const updatedAt = new Date();
                setDiagramUpdatedAt(updatedAt);
                await Promise.all([
                    db.updateDiagram({
                        id: diagramId,
                        attributes: { updatedAt },
                    }),
                    db.updateTable({
                        id: tableId,
                        attributes: {
                            ...dbTable,
                            checkConstraints: (
                                dbTable.checkConstraints ?? []
                            ).map((c) =>
                                c.id === constraintId
                                    ? { ...c, ...constraint }
                                    : c
                            ),
                        },
                    }),
                ]);

                if (!!prevConstraint && options.updateHistory) {
                    addUndoAction({
                        action: 'updateCheckConstraint',
                        redoData: { tableId, constraintId, constraint },
                        undoData: {
                            tableId,
                            constraintId,
                            constraint: prevConstraint,
                        },
                    });
                    resetRedoStack();
                }
            },
            [db, diagramId, setTables, addUndoAction, resetRedoStack, getTable]
        );

    const addRelationships: ChartDBContext['addRelationships'] = useCallback(
        async (
            relationships: DBRelationship[],
            options = { updateHistory: true }
        ) => {
            // Import local : ces relations ne partent pas au serveur.
            if (relationships.length > 0) {
                mettreSchemaEnPause();
            }
            setRelationships((currentRelationships) => [
                ...currentRelationships,
                ...relationships,
            ]);

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);

            await Promise.all([
                ...relationships.map((relationship) =>
                    db.addRelationship({ diagramId, relationship })
                ),
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
            ]);

            if (options.updateHistory) {
                addUndoAction({
                    action: 'addRelationships',
                    redoData: { relationships },
                    undoData: {
                        relationshipIds: relationships.map((r) => r.id),
                    },
                });
                resetRedoStack();
            }
        },
        [
            db,
            diagramId,
            setRelationships,
            addUndoAction,
            resetRedoStack,
            mettreSchemaEnPause,
        ]
    );

    const addRelationship: ChartDBContext['addRelationship'] = useCallback(
        async (
            relationship: DBRelationship,
            options = { updateHistory: true }
        ) => {
            return addRelationships([relationship], options);
        },
        [addRelationships]
    );

    const notifyRelationError = useCallback((error: unknown) => {
        const description = describeRelationApiError(error);
        toast({
            variant: 'destructive',
            title: i18n.t(description.titleKey),
            description:
                description.serverMessage ?? i18n.t(description.descriptionKey),
        });
    }, []);

    // Paires source>cible en cours d'envoi : un double clic ne crée qu'une relation.
    const creatingRelationshipsRef = useRef(new Set<string>());

    const createRelationship: ChartDBContext['createRelationship'] =
        useCallback(
            async ({
                sourceTableId,
                targetTableId,
                sourceFieldId,
                targetFieldId,
            }) => {
                const apiMode = isApiConfigured();
                const sourceTable = getTable(sourceTableId);
                const targetTable = getTable(targetTableId);

                // Nom par défaut : les deux bouts de la relation, clé étrangère
                // d'abord (même format en mode local et en mode API).
                const defaultName = defaultRelationName(
                    {
                        sourceTableId,
                        sourceFieldId,
                        targetTableId,
                        targetFieldId,
                        sourceCardinality: 'one',
                        targetCardinality: 'one',
                    },
                    (tableId, fieldId) => {
                        const table = getTable(tableId);
                        if (fieldId === undefined) {
                            return table?.name ?? '';
                        }
                        return (
                            table?.fields.find(
                                (field: { id: string }) => field.id === fieldId
                            )?.name ?? ''
                        );
                    }
                );
                const relationship: DBRelationship = {
                    id: generateId(),
                    // Le back refuse un nom déjà pris dans le projet (RG-10) :
                    // une 2e relation entre les mêmes colonnes reçoit _2.
                    name: apiMode
                        ? uniqueRelationName(
                              defaultName,
                              relationships.map(
                                  (relationship) => relationship.name
                              )
                          )
                        : defaultName,
                    sourceSchema: sourceTable?.schema,
                    sourceTableId,
                    targetSchema: targetTable?.schema,
                    targetTableId,
                    sourceFieldId,
                    targetFieldId,
                    sourceCardinality: 'one',
                    targetCardinality: 'one',
                    createdAt: Date.now(),
                };

                if (!apiMode) {
                    await addRelationship(relationship);
                    return relationship;
                }

                // Mode API (CU 2.4) : la relation n'apparaît qu'après le 201.
                const pair = `${sourceFieldId}>${targetFieldId}`;
                if (creatingRelationshipsRef.current.has(pair)) {
                    return null;
                }
                creatingRelationshipsRef.current.add(pair);
                try {
                    let response: PostRelationResponse;
                    try {
                        response = await enqueuePatch(() =>
                            postRelation(diagramId, relationship)
                        );
                    } catch (error) {
                        notifyRelationError(error);
                        return null;
                    }

                    // Pas d'annulation, comme les autres écritures du mode API.
                    // Une relation 1:1 est gardée dans le sens du serveur (clé
                    // étrangère en source) : le PUT du CU 2.4 compare les tables
                    // et colonnes à celles enregistrées.
                    const orientee =
                        relationship.sourceCardinality ===
                        relationship.targetCardinality
                            ? orientRelationshipForServer(relationship)
                            : relationship;
                    if (
                        appliquerOperation(
                            diagramId,
                            operationDe(
                                response.numero_sequence,
                                'relation',
                                'ajout',
                                relationship.id,
                                { ...orientee, ...response.relation }
                            )
                        )
                    ) {
                        await attendreCopie();
                    } else {
                        await addRelationship(orientee, {
                            updateHistory: false,
                        });
                    }
                    notifyWarnings(
                        warningsOf(response),
                        'api_errors.relation_create.warnings_title'
                    );
                    return relationship;
                } finally {
                    creatingRelationshipsRef.current.delete(pair);
                }
            },
            [
                addRelationship,
                getTable,
                relationships,
                diagramId,
                enqueuePatch,
                notifyRelationError,
                notifyWarnings,
                appliquerOperation,
                attendreCopie,
            ]
        );

    const getRelationship: ChartDBContext['getRelationship'] = useCallback(
        (id: string) =>
            relationships.find((relationship) => relationship.id === id) ??
            null,
        [relationships]
    );

    const removeRelationshipsLocally = useCallback(
        async (ids: string[], options = { updateHistory: true }) => {
            const prevRelationships = [
                ...relationships.filter((relationship) =>
                    ids.includes(relationship.id)
                ),
            ];

            setRelationships((relationships) =>
                relationships.filter(
                    (relationship) => !ids.includes(relationship.id)
                )
            );

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);
            await Promise.all([
                ...ids.map((id) => db.deleteRelationship({ diagramId, id })),
                db.updateDiagram({
                    id: diagramId,
                    attributes: { updatedAt },
                }),
            ]);

            if (prevRelationships.length > 0 && options.updateHistory) {
                addUndoAction({
                    action: 'removeRelationships',
                    redoData: { relationshipsIds: ids },
                    undoData: { relationships: prevRelationships },
                });
                resetRedoStack();
            }
        },
        [
            db,
            diagramId,
            setRelationships,
            relationships,
            addUndoAction,
            resetRedoStack,
        ]
    );

    const notifyRelationDeleteError = useCallback((error: unknown) => {
        const description = describeRelationDeleteApiError(error);
        toast({
            variant: 'destructive',
            title: i18n.t(description.titleKey),
            description:
                description.serverMessage ?? i18n.t(description.descriptionKey),
        });
    }, []);

    // Relations en cours de suppression côté serveur : le panneau latéral
    // retire aussi l'arête du canevas, ce qui redemande la même suppression.
    const deletingRelationshipsRef = useRef(new Set<string>());

    const removeRelationships: ChartDBContext['removeRelationships'] =
        useCallback(
            async (ids: string[], options = { updateHistory: true }) => {
                if (!isApiConfigured()) {
                    return removeRelationshipsLocally(ids, options);
                }

                // Mode API : la relation n'est retirée qu'après l'accord du
                // serveur, sinon elle reviendrait au rechargement du projet.
                const pending = ids.filter(
                    (id) =>
                        !deletingRelationshipsRef.current.has(id) &&
                        relationships.some(
                            (relationship) => relationship.id === id
                        )
                );
                if (pending.length === 0) {
                    return;
                }
                pending.forEach((id) =>
                    deletingRelationshipsRef.current.add(id)
                );
                try {
                    const removed: string[] = [];
                    for (const id of pending) {
                        try {
                            const response = await enqueuePatch(() =>
                                deleteRelation(diagramId, id)
                            );
                            if (
                                !appliquerOperation(
                                    diagramId,
                                    operationDe(
                                        response.numero_sequence,
                                        'relation',
                                        'suppression',
                                        id
                                    )
                                )
                            ) {
                                removed.push(id);
                            }
                        } catch (error) {
                            if (isRelationNotFound(error)) {
                                // Déjà absente du schéma du serveur.
                                removed.push(id);
                                continue;
                            }
                            notifyRelationDeleteError(error);
                        }
                    }
                    if (removed.length > 0) {
                        // Pas d'annulation, comme pour l'ajout d'une relation.
                        await removeRelationshipsLocally(removed, {
                            updateHistory: false,
                        });
                    }
                    // Marquées « en cours » jusqu'à leur retrait de l'écran.
                    await attendreCopie();
                } finally {
                    pending.forEach((id) =>
                        deletingRelationshipsRef.current.delete(id)
                    );
                }
            },
            [
                relationships,
                removeRelationshipsLocally,
                enqueuePatch,
                diagramId,
                notifyRelationDeleteError,
                appliquerOperation,
                attendreCopie,
            ]
        );

    const removeRelationship: ChartDBContext['removeRelationship'] =
        useCallback(
            async (id: string, options = { updateHistory: true }) => {
                return removeRelationships([id], options);
            },
            [removeRelationships]
        );

    // Un seul parcours de suppression de colonne à la fois.
    const isRemovingFieldRef = useRef(false);

    const removeFieldWithApi: ChartDBContext['removeFieldWithApi'] =
        useCallback(
            async (tableId, fieldId, confirm) => {
                const table = getTable(tableId);
                const field = getField(tableId, fieldId);
                if (!table || !field || isRemovingFieldRef.current) {
                    return 'cancelled';
                }
                isRemovingFieldRef.current = true;

                const send = (confirmation: boolean) =>
                    enqueuePatch(() =>
                        patchTable(
                            diagramId,
                            tableId,
                            planRemoveField(fieldId),
                            { confirmation }
                        )
                    );

                try {
                    let response: Awaited<ReturnType<typeof send>> | null =
                        null;

                    // 1er appel, sans confirmation : le serveur n'écrit rien
                    // si la colonne est liée à une clé étrangère ou à un index.
                    try {
                        response = await send(false);
                    } catch (error) {
                        if (!isConfirmationRequired(error)) {
                            notifyUpdateError(error);
                            return 'error';
                        }
                        const links = getTableLinksFromConfirmation(error);
                        if (!links) {
                            // 409 sans liste exploitable : réponse inattendue.
                            notifyUpdateError(error);
                            return 'error';
                        }
                        const confirmed = await confirm(table, field, links);
                        if (!confirmed) {
                            return 'cancelled';
                        }
                    }

                    // 2e appel, avec confirmation : seul appel qui écrit.
                    if (!response) {
                        try {
                            response = await send(true);
                        } catch (error) {
                            // La colonne reste dans la table, 404 compris.
                            notifyUpdateError(error);
                            return 'error';
                        }
                    }
                    notifyWarnings(warningsOf(response));

                    // En direct, la table reçue emporte relations et index.
                    if (
                        appliquerOperation(
                            diagramId,
                            operationDe(
                                response.numero_sequence,
                                'table',
                                'modification',
                                tableId,
                                response.table
                            )
                        )
                    ) {
                        await attendreCopie();
                        return 'deleted';
                    }

                    // Retrait local après l'accord du serveur, sans undo. Les
                    // relations et index qui dépendent de la colonne
                    // disparaissent avec elle (RG-15, comme côté serveur).
                    const dependentRelationships = relationships.filter(
                        (relationship) =>
                            (relationship.sourceTableId === tableId &&
                                relationship.sourceFieldId === fieldId) ||
                            (relationship.targetTableId === tableId &&
                                relationship.targetFieldId === fieldId)
                    );
                    if (dependentRelationships.length > 0) {
                        // Déjà retirées par le serveur : retrait local seul.
                        await removeRelationshipsLocally(
                            dependentRelationships.map((r) => r.id),
                            { updateHistory: false }
                        );
                    }
                    for (const index of table.indexes) {
                        if (
                            !index.isPrimaryKey &&
                            index.fieldIds.includes(fieldId)
                        ) {
                            await removeIndex(tableId, index.id, {
                                updateHistory: false,
                            });
                        }
                    }
                    await removeField(tableId, fieldId, {
                        updateHistory: false,
                    });
                    return 'deleted';
                } finally {
                    isRemovingFieldRef.current = false;
                }
            },
            [
                diagramId,
                getTable,
                getField,
                enqueuePatch,
                notifyUpdateError,
                notifyWarnings,
                relationships,
                removeRelationshipsLocally,
                removeIndex,
                removeField,
                appliquerOperation,
                attendreCopie,
            ]
        );

    // Dernier état des relations confirmé par l'état React ou par le serveur.
    // Le PUT envoie la relation entière : il part de cet état au moment où la
    // tâche s'exécute, pas de celui du clic, pour que deux modifications
    // successives ne s'écrasent pas (CU 2.4, P2).
    const confirmedRelationshipsRef = useRef<DBRelationship[]>(relationships);
    useEffect(() => {
        confirmedRelationshipsRef.current = relationships;
    }, [relationships]);

    const notifyRelationUpdateError = useCallback((error: unknown) => {
        const description = describeRelationUpdateApiError(error);
        toast({
            variant: 'destructive',
            title: i18n.t(description.titleKey),
            description:
                description.serverMessage ?? i18n.t(description.descriptionKey),
        });
    }, []);

    // Champs que le serveur connaît : le reste (schémas, date) reste local.
    const hasServerFields = (patch: Partial<DBRelationship>): boolean =>
        [
            'name',
            'sourceCardinality',
            'targetCardinality',
            'sourceTableId',
            'sourceFieldId',
            'targetTableId',
            'targetFieldId',
        ].some((key) => key in patch);

    // Mode API (CU 2.4, suite) : la relation ne change qu'après le 200.
    const updateRelationshipWithApi = useCallback(
        async (
            id: string,
            patch: Partial<DBRelationship>
        ): Promise<boolean> => {
            let response: PutRelationResponse | undefined;
            let applied: DBRelationship | undefined;
            let enDirect = false;
            try {
                const outcome = await enqueuePatch(async () => {
                    const prev = confirmedRelationshipsRef.current.find(
                        (r) => r.id === id
                    );
                    if (!prev) {
                        return 'missing' as const;
                    }
                    const next: DBRelationship = { ...prev, ...patch };
                    const body = toRelationUpdateBody(prev, next);
                    if (isRelationBodyUnchanged(prev, body)) {
                        return 'unchanged' as const;
                    }
                    const result = await putRelation(diagramId, id, body);
                    applied = {
                        ...next,
                        name: result.relation?.name ?? next.name,
                    };
                    const appliedRelationship = applied;
                    response = result;
                    enDirect = appliquerOperation(
                        diagramId,
                        operationDe(
                            result.numero_sequence,
                            'relation',
                            'modification',
                            id,
                            { ...appliedRelationship, ...result.relation }
                        )
                    );
                    // En direct, une version plus récente est peut-être affichée.
                    if (!enDirect) {
                        confirmedRelationshipsRef.current =
                            confirmedRelationshipsRef.current.map((r) =>
                                r.id === id ? appliedRelationship : r
                            );
                        setRelationships((current) =>
                            current.map((r) =>
                                r.id === id ? appliedRelationship : r
                            )
                        );
                    }
                    return 'applied' as const;
                });
                if (outcome === 'missing' || outcome === 'unchanged') {
                    return false;
                }
            } catch (error) {
                if (isRelationNotFound(error)) {
                    // Absente du schéma du serveur : retirée aussi ici.
                    confirmedRelationshipsRef.current =
                        confirmedRelationshipsRef.current.filter(
                            (r) => r.id !== id
                        );
                    await removeRelationshipsLocally([id], {
                        updateHistory: false,
                    });
                }
                notifyRelationUpdateError(error);
                return false;
            }

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);
            if (enDirect) {
                await attendreCopie();
            } else if (applied) {
                const { id: appliedId, ...attributes } = applied;
                void appliedId;
                await Promise.all([
                    db.updateDiagram({
                        id: diagramId,
                        attributes: { updatedAt },
                    }),
                    db.updateRelationship({ id, attributes }),
                ]);
            }
            if (response) {
                notifyWarnings(
                    warningsOf(response),
                    'api_errors.relation_update.warnings_title'
                );
            }
            return true;
        },
        [
            db,
            diagramId,
            enqueuePatch,
            notifyRelationUpdateError,
            notifyWarnings,
            removeRelationshipsLocally,
            setRelationships,
            appliquerOperation,
            attendreCopie,
        ]
    );

    const updateRelationship: ChartDBContext['updateRelationship'] =
        useCallback(
            async (
                id: string,
                relationship: Partial<DBRelationship>,
                options = { updateHistory: true }
            ): Promise<boolean> => {
                // Mode API : le serveur accepte avant l'application locale,
                // sans historique (aucune route ne défait une modification).
                if (isApiConfigured() && hasServerFields(relationship)) {
                    return updateRelationshipWithApi(id, relationship);
                }

                const prevRelationship = getRelationship(id);
                setRelationships((relationships) =>
                    relationships.map((r) =>
                        r.id === id ? { ...r, ...relationship } : r
                    )
                );

                const updatedAt = new Date();
                setDiagramUpdatedAt(updatedAt);
                await Promise.all([
                    db.updateDiagram({
                        id: diagramId,
                        attributes: { updatedAt },
                    }),
                    db.updateRelationship({ id, attributes: relationship }),
                ]);

                if (!!prevRelationship && options.updateHistory) {
                    addUndoAction({
                        action: 'updateRelationship',
                        redoData: { relationshipId: id, relationship },
                        undoData: {
                            relationshipId: id,
                            relationship: prevRelationship,
                        },
                    });
                    resetRedoStack();
                }
                return true;
            },
            [
                updateRelationshipWithApi,
                db,
                setRelationships,
                addUndoAction,
                getRelationship,
                resetRedoStack,
                diagramId,
            ]
        );

    const addDependencies: ChartDBContext['addDependencies'] = useCallback(
        async (
            dependencies: DBDependency[],
            options = { updateHistory: true }
        ) => {
            setDependencies((currentDependencies) => [
                ...currentDependencies,
                ...dependencies,
            ]);

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);

            await Promise.all([
                ...dependencies.map((dependency) =>
                    db.addDependency({ diagramId, dependency })
                ),
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
            ]);

            if (options.updateHistory) {
                addUndoAction({
                    action: 'addDependencies',
                    redoData: { dependencies },
                    undoData: {
                        dependenciesIds: dependencies.map((r) => r.id),
                    },
                });
                resetRedoStack();
            }
        },
        [db, diagramId, setDependencies, addUndoAction, resetRedoStack]
    );

    const addDependency: ChartDBContext['addDependency'] = useCallback(
        async (dependency: DBDependency, options = { updateHistory: true }) => {
            return addDependencies([dependency], options);
        },
        [addDependencies]
    );

    const createDependency: ChartDBContext['createDependency'] = useCallback(
        async ({ tableId, dependentTableId }) => {
            const table = getTable(tableId);
            const dependentTable = getTable(dependentTableId);

            const dependency: DBDependency = {
                id: generateId(),
                tableId,
                dependentTableId,
                dependentSchema: dependentTable?.schema,
                schema: table?.schema,
                createdAt: Date.now(),
            };

            await addDependency(dependency);

            return dependency;
        },
        [addDependency, getTable]
    );

    const getDependency: ChartDBContext['getDependency'] = useCallback(
        (id: string) =>
            dependencies.find((dependency) => dependency.id === id) ?? null,
        [dependencies]
    );

    const removeDependencies: ChartDBContext['removeDependencies'] =
        useCallback(
            async (ids: string[], options = { updateHistory: true }) => {
                const prevDependencies = [
                    ...dependencies.filter((dependency) =>
                        ids.includes(dependency.id)
                    ),
                ];

                setDependencies((dependencies) =>
                    dependencies.filter(
                        (dependency) => !ids.includes(dependency.id)
                    )
                );

                const updatedAt = new Date();
                setDiagramUpdatedAt(updatedAt);
                await Promise.all([
                    ...ids.map((id) => db.deleteDependency({ diagramId, id })),
                    db.updateDiagram({
                        id: diagramId,
                        attributes: { updatedAt },
                    }),
                ]);

                if (prevDependencies.length > 0 && options.updateHistory) {
                    addUndoAction({
                        action: 'removeDependencies',
                        redoData: { dependenciesIds: ids },
                        undoData: { dependencies: prevDependencies },
                    });
                    resetRedoStack();
                }
            },
            [
                db,
                diagramId,
                setDependencies,
                addUndoAction,
                resetRedoStack,
                dependencies,
            ]
        );

    const removeDependency: ChartDBContext['removeDependency'] = useCallback(
        async (id: string, options = { updateHistory: true }) => {
            return removeDependencies([id], options);
        },
        [removeDependencies]
    );

    const updateDependency: ChartDBContext['updateDependency'] = useCallback(
        async (
            id: string,
            dependency: Partial<DBDependency>,
            options = { updateHistory: true }
        ) => {
            const prevDependency = getDependency(id);
            setDependencies((dependencies) =>
                dependencies.map((d) =>
                    d.id === id ? { ...d, ...dependency } : d
                )
            );

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);
            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
                db.updateDependency({ id, attributes: dependency }),
            ]);

            if (!!prevDependency && options.updateHistory) {
                addUndoAction({
                    action: 'updateDependency',
                    redoData: { dependencyId: id, dependency },
                    undoData: { dependencyId: id, dependency: prevDependency },
                });
                resetRedoStack();
            }
        },
        [
            db,
            diagramId,
            setDependencies,
            addUndoAction,
            resetRedoStack,
            getDependency,
        ]
    );

    // Area operations
    const addAreas: ChartDBContext['addAreas'] = useCallback(
        async (areas: Area[], options = { updateHistory: true }) => {
            setAreas((currentAreas) => [...currentAreas, ...areas]);

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);

            await Promise.all([
                ...areas.map((area) => db.addArea({ diagramId, area })),
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
            ]);

            if (options.updateHistory) {
                addUndoAction({
                    action: 'addAreas',
                    redoData: { areas },
                    undoData: { areaIds: areas.map((a) => a.id) },
                });
                resetRedoStack();
            }
        },
        [db, diagramId, setAreas, addUndoAction, resetRedoStack]
    );

    const addArea: ChartDBContext['addArea'] = useCallback(
        async (area: Area, options = { updateHistory: true }) => {
            return addAreas([area], options);
        },
        [addAreas]
    );

    const createArea: ChartDBContext['createArea'] = useCallback(
        async (attributes) => {
            const area: Area = {
                id: generateId(),
                name: `Area ${areas.length + 1}`,
                x: 0,
                y: 0,
                width: 300,
                height: 200,
                color: defaultAreaColor,
                ...attributes,
            };

            await addArea(area);

            return area;
        },
        [areas, addArea]
    );

    const getArea: ChartDBContext['getArea'] = useCallback(
        (id: string) => areas.find((area) => area.id === id) ?? null,
        [areas]
    );

    const removeAreas: ChartDBContext['removeAreas'] = useCallback(
        async (ids: string[], options = { updateHistory: true }) => {
            const prevAreas = [
                ...areas.filter((area) => ids.includes(area.id)),
            ];

            setAreas((areas) => areas.filter((area) => !ids.includes(area.id)));

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);

            await Promise.all([
                ...ids.map((id) => db.deleteArea({ diagramId, id })),
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
            ]);

            if (prevAreas.length > 0 && options.updateHistory) {
                addUndoAction({
                    action: 'removeAreas',
                    redoData: { areaIds: ids },
                    undoData: { areas: prevAreas },
                });
                resetRedoStack();
            }
        },
        [db, diagramId, setAreas, areas, addUndoAction, resetRedoStack]
    );

    const removeArea: ChartDBContext['removeArea'] = useCallback(
        async (id: string, options = { updateHistory: true }) => {
            return removeAreas([id], options);
        },
        [removeAreas]
    );

    const updateArea: ChartDBContext['updateArea'] = useCallback(
        async (
            id: string,
            area: Partial<Area>,
            options = { updateHistory: true }
        ) => {
            const prevArea = getArea(id);

            setAreas((areas) =>
                areas.map((a) => (a.id === id ? { ...a, ...area } : a))
            );

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);

            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
                db.updateArea({ id, attributes: area }),
            ]);

            if (!!prevArea && options.updateHistory) {
                addUndoAction({
                    action: 'updateArea',
                    redoData: { areaId: id, area },
                    undoData: { areaId: id, area: prevArea },
                });
                resetRedoStack();
            }
        },
        [db, diagramId, setAreas, getArea, addUndoAction, resetRedoStack]
    );

    // Note operations
    const addNotes: ChartDBContext['addNotes'] = useCallback(
        async (notes: Note[], options = { updateHistory: true }) => {
            setNotes((currentNotes) => [...currentNotes, ...notes]);

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);

            await Promise.all([
                ...notes.map((note) => db.addNote({ diagramId, note })),
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
            ]);

            if (options.updateHistory) {
                addUndoAction({
                    action: 'addNotes',
                    redoData: { notes },
                    undoData: { noteIds: notes.map((n) => n.id) },
                });
                resetRedoStack();
            }
        },
        [db, diagramId, setNotes, addUndoAction, resetRedoStack]
    );

    const addNote: ChartDBContext['addNote'] = useCallback(
        async (note: Note, options = { updateHistory: true }) => {
            return addNotes([note], options);
        },
        [addNotes]
    );

    const createNote: ChartDBContext['createNote'] = useCallback(
        async (attributes) => {
            const note: Note = {
                id: generateId(),
                content: '',
                x: 0,
                y: 0,
                width: 200,
                height: 150,
                color: '#ffe374', // Default warm yellow
                ...attributes,
            };

            await addNote(note);

            return note;
        },
        [addNote]
    );

    const getNote: ChartDBContext['getNote'] = useCallback(
        (id: string) => notes.find((note) => note.id === id) ?? null,
        [notes]
    );

    const removeNotes: ChartDBContext['removeNotes'] = useCallback(
        async (ids: string[], options = { updateHistory: true }) => {
            const prevNotes = [
                ...notes.filter((note) => ids.includes(note.id)),
            ];

            setNotes((notes) => notes.filter((note) => !ids.includes(note.id)));

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);

            await Promise.all([
                ...ids.map((id) => db.deleteNote({ diagramId, id })),
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
            ]);

            if (prevNotes.length > 0 && options.updateHistory) {
                addUndoAction({
                    action: 'removeNotes',
                    redoData: { noteIds: ids },
                    undoData: { notes: prevNotes },
                });
                resetRedoStack();
            }
        },
        [db, diagramId, setNotes, notes, addUndoAction, resetRedoStack]
    );

    const removeNote: ChartDBContext['removeNote'] = useCallback(
        async (id: string, options = { updateHistory: true }) => {
            return removeNotes([id], options);
        },
        [removeNotes]
    );

    const updateNote: ChartDBContext['updateNote'] = useCallback(
        async (
            id: string,
            note: Partial<Note>,
            options = { updateHistory: true }
        ) => {
            const prevNote = getNote(id);

            setNotes((notes) =>
                notes.map((n) => (n.id === id ? { ...n, ...note } : n))
            );

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);

            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
                db.updateNote({ id, attributes: note }),
            ]);

            if (!!prevNote && options.updateHistory) {
                addUndoAction({
                    action: 'updateNote',
                    redoData: { noteId: id, note },
                    undoData: { noteId: id, note: prevNote },
                });
                resetRedoStack();
            }
        },
        [db, diagramId, setNotes, getNote, addUndoAction, resetRedoStack]
    );

    const highlightCustomTypeId = useCallback(
        (id?: string) => setHighlightedCustomTypeId(id),
        [setHighlightedCustomTypeId]
    );

    const highlightedCustomType = useMemo(() => {
        return highlightedCustomTypeId
            ? customTypes.find((type) => type.id === highlightedCustomTypeId)
            : undefined;
    }, [highlightedCustomTypeId, customTypes]);

    const updateDiagramData: ChartDBContext['updateDiagramData'] = useCallback(
        async (diagram, options) => {
            const numero = options?.numeroSequence;
            if (
                numero !== undefined &&
                appliquerOperation(
                    diagram.id,
                    operationDe(numero, 'projet', 'import', null)
                )
            ) {
                // Le dump analysé ici en dit plus que le serveur (tableaux…).
                flushSync(() => afficherPuisRelire(diagram));
                return;
            }
            // Sans numéro, le serveur n'a pas ce diagramme (DBML validé…).
            mettreSchemaEnPause();
            const st = options?.forceUpdateStorage ? storageDB : db;
            await st.deleteDiagram(diagram.id);
            await st.addDiagram({ diagram });
            loadDiagramFromData(diagram);
            if (numero !== undefined) {
                suivreSchema(diagram.id, {
                    numero,
                    tables: diagram.tables ?? [],
                });
            }
        },
        [
            db,
            storageDB,
            loadDiagramFromData,
            appliquerOperation,
            mettreSchemaEnPause,
            afficherPuisRelire,
            suivreSchema,
        ]
    );

    const loadDiagram: ChartDBContext['loadDiagram'] = useCallback(
        async (diagramId: string) => {
            const diagram = await storageDB.getDiagram(diagramId, {
                includeRelationships: true,
                includeTables: true,
                includeDependencies: true,
                includeAreas: true,
                includeCustomTypes: true,
                includeNotes: true,
            });

            if (diagram) {
                loadDiagramFromData(diagram);
            }

            return diagram;
        },
        [storageDB, loadDiagramFromData]
    );

    // Custom type operations
    const getCustomType: ChartDBContext['getCustomType'] = useCallback(
        (id: string) => customTypes.find((type) => type.id === id) ?? null,
        [customTypes]
    );

    const addCustomTypes: ChartDBContext['addCustomTypes'] = useCallback(
        async (
            customTypes: DBCustomType[],
            options = { updateHistory: true }
        ) => {
            setCustomTypes((currentTypes) => [...currentTypes, ...customTypes]);
            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);

            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
                ...customTypes.map((customType) =>
                    db.addCustomType({ diagramId, customType })
                ),
            ]);

            if (options.updateHistory) {
                addUndoAction({
                    action: 'addCustomTypes',
                    redoData: { customTypes },
                    undoData: { customTypeIds: customTypes.map((t) => t.id) },
                });
                resetRedoStack();
            }
        },
        [db, diagramId, setCustomTypes, addUndoAction, resetRedoStack]
    );

    const addCustomType: ChartDBContext['addCustomType'] = useCallback(
        async (customType: DBCustomType, options = { updateHistory: true }) => {
            return addCustomTypes([customType], options);
        },
        [addCustomTypes]
    );

    const createCustomType: ChartDBContext['createCustomType'] = useCallback(
        async (attributes) => {
            const customType: DBCustomType = {
                id: generateId(),
                name: `type_${customTypes.length + 1}`,
                kind: DBCustomTypeKind.enum,
                values: [],
                fields: [],
                ...attributes,
            };

            await addCustomType(customType);
            return customType;
        },
        [addCustomType, customTypes]
    );

    const removeCustomTypes: ChartDBContext['removeCustomTypes'] = useCallback(
        async (ids, options = { updateHistory: true }) => {
            const typesToRemove = ids
                .map((id) => getCustomType(id))
                .filter(Boolean) as DBCustomType[];

            setCustomTypes((types) =>
                types.filter((type) => !ids.includes(type.id))
            );

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);

            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
                ...ids.map((id) => db.deleteCustomType({ diagramId, id })),
            ]);

            if (typesToRemove.length > 0 && options.updateHistory) {
                addUndoAction({
                    action: 'removeCustomTypes',
                    redoData: {
                        customTypeIds: ids,
                    },
                    undoData: {
                        customTypes: typesToRemove,
                    },
                });
                resetRedoStack();
            }
        },
        [
            db,
            diagramId,
            setCustomTypes,
            addUndoAction,
            resetRedoStack,
            getCustomType,
        ]
    );

    const removeCustomType: ChartDBContext['removeCustomType'] = useCallback(
        async (id: string, options = { updateHistory: true }) => {
            return removeCustomTypes([id], options);
        },
        [removeCustomTypes]
    );

    const updateCustomType: ChartDBContext['updateCustomType'] = useCallback(
        async (
            id: string,
            customType: Partial<DBCustomType>,
            options = { updateHistory: true }
        ) => {
            const prevCustomType = getCustomType(id);
            setCustomTypes((types) =>
                types.map((t) => (t.id === id ? { ...t, ...customType } : t))
            );

            const updatedAt = new Date();
            setDiagramUpdatedAt(updatedAt);

            await Promise.all([
                db.updateDiagram({ id: diagramId, attributes: { updatedAt } }),
                db.updateCustomType({ id, attributes: customType }),
            ]);

            if (!!prevCustomType && options.updateHistory) {
                addUndoAction({
                    action: 'updateCustomType',
                    redoData: { customTypeId: id, customType },
                    undoData: { customTypeId: id, customType: prevCustomType },
                });
                resetRedoStack();
            }
        },
        [
            db,
            setCustomTypes,
            addUndoAction,
            resetRedoStack,
            getCustomType,
            diagramId,
        ]
    );

    return (
        <chartDBContext.Provider
            value={{
                diagramId,
                diagramName,
                databaseType,
                tables,
                relationships,
                dependencies,
                areas,
                notes,
                currentDiagram,
                schemas,
                events,
                readonly,
                verrouillerSchema,
                updateDiagramData,
                suivreSchema,
                mettreSchemaEnPause,
                appliquerOperation,
                numeroSchema,
                numeroDisposition,
                synchroniserSchema,
                schemaEnPause,
                updateDiagramId,
                updateDiagramName,
                loadDiagram,
                loadDiagramFromData: afficherPuisRelire,
                updateDatabaseType,
                updateDatabaseEdition,
                clearDiagramData,
                deleteDiagram,
                updateDiagramUpdatedAt,
                createTable,
                addTable,
                addTables,
                getTable,
                removeTable,
                removeTables,
                deleteTableWithApi,
                removeFieldWithApi,
                updateTable,
                updateTablesState,
                updateField,
                removeField,
                createField,
                addField,
                addIndex,
                createIndex,
                removeIndex,
                getField,
                getIndex,
                updateIndex,
                createCheckConstraint,
                addCheckConstraint,
                removeCheckConstraint,
                updateCheckConstraint,
                addRelationship,
                addRelationships,
                createRelationship,
                getRelationship,
                removeRelationship,
                removeRelationships,
                updateRelationship,
                addDependency,
                addDependencies,
                createDependency,
                getDependency,
                removeDependency,
                removeDependencies,
                updateDependency,
                createArea,
                addArea,
                addAreas,
                getArea,
                removeArea,
                removeAreas,
                updateArea,
                customTypes,
                createCustomType,
                addCustomType,
                addCustomTypes,
                getCustomType,
                removeCustomType,
                removeCustomTypes,
                updateCustomType,
                highlightCustomTypeId,
                highlightedCustomType,
                createNote,
                addNote,
                addNotes,
                getNote,
                removeNote,
                removeNotes,
                updateNote,
            }}
        >
            {children}
        </chartDBContext.Provider>
    );
};
