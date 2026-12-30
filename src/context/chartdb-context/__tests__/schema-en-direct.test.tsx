import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type * as HttpClient from '@/lib/api/http-client';
import type * as ProjetsApi from '@/lib/api/projets-api';
import type * as RelationsApi from '@/lib/api/relations-api';
import type * as TablesApi from '@/lib/api/tables-api';
import type { DBField } from '@/lib/domain/db-field';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import type { DBTable } from '@/lib/domain/db-table';
import type { Diagram } from '@/lib/domain/diagram';
import { DatabaseType } from '@/lib/domain/database-type';
import type { Operation } from '@/lib/temps-reel/messages';

const mocks = vi.hoisted(() => ({
    ouvrirProjet: vi.fn(),
    postTable: vi.fn(),
    patchTable: vi.fn(),
    deleteTable: vi.fn(),
    postRelation: vi.fn(),
    deleteRelation: vi.fn(),
    putRelation: vi.fn(),
    toast: vi.fn(),
    hasDiff: false,
}));
vi.mock('@/lib/env', () => ({ API_URL: 'http://api.test' }));
vi.mock('@/lib/api/http-client', async (original) => ({
    ...(await original<typeof HttpClient>()),
    isApiConfigured: () => true,
}));
vi.mock('@/lib/api/projets-api', async (original) => ({
    ...(await original<typeof ProjetsApi>()),
    ouvrirProjet: mocks.ouvrirProjet,
}));
vi.mock('@/lib/api/tables-api', async (original) => ({
    ...(await original<typeof TablesApi>()),
    postTable: mocks.postTable,
    patchTable: mocks.patchTable,
    deleteTable: mocks.deleteTable,
}));
vi.mock('@/lib/api/relations-api', async (original) => ({
    ...(await original<typeof RelationsApi>()),
    postRelation: mocks.postRelation,
    deleteRelation: mocks.deleteRelation,
    putRelation: mocks.putRelation,
}));
vi.mock('@/components/toast/use-toast', () => ({ toast: mocks.toast }));
vi.mock('i18next', () => ({ default: { t: (key: string) => key } }));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@/context/diff-context/use-diff', () => ({
    useDiff: () => ({
        hasDiff: mocks.hasDiff,
        events: { useSubscription: () => {} },
    }),
}));

import { redoUndoStackContext } from '@/context/history-context/redo-undo-stack-context';
import {
    storageContext,
    storageInitialValue,
} from '@/context/storage-context/storage-context';
import type { StorageContext } from '@/context/storage-context/storage-context';
import { ApiError } from '@/lib/api/http-client';
import { useChartDB } from '@/hooks/use-chartdb';
import { ChartDBProvider } from '../chartdb-provider';

const PROJET = '3f2b8c1e-0000-4000-8000-000000000001';

const colonne = (id: string, autres: Partial<DBField> = {}): DBField => ({
    id,
    name: id,
    type: { id: 'integer', name: 'integer' },
    primaryKey: false,
    unique: false,
    nullable: true,
    createdAt: 1,
    ...autres,
});
const table = (id: string, autres: Partial<DBTable> = {}): DBTable => ({
    id,
    name: id,
    x: 0,
    y: 0,
    fields: [colonne(`${id}_a`), colonne(`${id}_b`)],
    indexes: [],
    color: '#111111',
    isView: false,
    createdAt: 1,
    ...autres,
});
const RELATION: DBRelationship = {
    id: 'r',
    name: 'fk',
    sourceTableId: 'c',
    sourceFieldId: 'c_b',
    targetTableId: 't',
    targetFieldId: 't_a',
    sourceCardinality: 'many',
    targetCardinality: 'one',
    createdAt: 1,
};
const projet = (tables: DBTable[], relationships = [RELATION]): Diagram => ({
    id: PROJET,
    name: 'Projet',
    databaseType: DatabaseType.GENERIC,
    tables,
    relationships,
    createdAt: new Date(0),
    updatedAt: new Date(0),
});
const reponseOuverture = (numero: number, diagramme: Diagram) => ({
    id_projet: PROJET,
    nom: 'Projet',
    type_base: 'generic',
    numero_sequence: numero,
    diagramme,
});

/** Copie locale en mémoire, à la place de Dexie. */
let copie: Diagram;
const storage: StorageContext = {
    ...storageInitialValue,
    updateDiagram: async () => {},
    getDiagram: async () => structuredClone(copie),
    replaceDiagram: async ({ diagram }) => {
        copie = structuredClone(diagram);
    },
    getTable: async ({ id }) =>
        structuredClone(copie.tables?.find((t) => t.id === id)),
    addTable: async ({ table: t }) => {
        copie.tables?.push(structuredClone(t));
    },
    putTable: async ({ table: t }) => {
        copie.tables = [
            ...(copie.tables ?? []).filter(({ id }) => id !== t.id),
            structuredClone(t),
        ];
    },
    updateTable: async ({ id, attributes }) => {
        copie.tables = copie.tables?.map((t) =>
            t.id === id ? { ...t, ...structuredClone(attributes) } : t
        );
    },
    deleteTable: async ({ id }) => {
        copie.tables = copie.tables?.filter((t) => t.id !== id);
    },
    listRelationships: async () => structuredClone(copie.relationships ?? []),
    addRelationship: async ({ relationship }) => {
        copie.relationships?.push(structuredClone(relationship));
    },
    updateRelationship: async ({ id, attributes }) => {
        copie.relationships = copie.relationships?.map((r) =>
            r.id === id ? { ...r, ...attributes } : r
        );
    },
    deleteRelationship: async ({ id }) => {
        copie.relationships = copie.relationships?.filter((r) => r.id !== id);
    },
    listDependencies: async () => [],
};
const pile = {
    redoStack: [],
    undoStack: [],
    addRedoAction: vi.fn(),
    addUndoAction: vi.fn(),
    resetRedoStack: vi.fn(),
    resetUndoStack: vi.fn(),
    hasRedo: false,
    hasUndo: false,
};

const Wrapper: React.FC<React.PropsWithChildren> = ({ children }) => (
    <storageContext.Provider value={storage}>
        <redoUndoStackContext.Provider value={pile}>
            <ChartDBProvider>{children}</ChartDBProvider>
        </redoUndoStackContext.Provider>
    </storageContext.Provider>
);

const op = (numero: number, autres: Partial<Operation>): Operation => ({
    numero,
    cible: 'table',
    action: 'modification',
    idEntite: null,
    idAuteur: 'u2',
    recharger: false,
    apres: null,
    ...autres,
});
const enApres = (valeur: object) => valeur as Record<string, unknown>;
const renommage = (numero: number, name: string) =>
    op(numero, { idEntite: 't', apres: enApres(table('t', { name })) });

const monter = (numero: number | undefined = 10) => {
    const depart = projet([table('t', { x: 300 }), table('c')]);
    copie = structuredClone(depart);
    const { result, rerender, unmount } = renderHook(() => useChartDB(), {
        wrapper: Wrapper,
    });
    act(() => {
        result.current.loadDiagramFromData(depart);
        result.current.suivreSchema(PROJET, numero);
    });
    vi.clearAllMocks();
    return { result, rerender, unmount };
};
type Editeur = ReturnType<typeof monter>['result'];
const recevoir = (result: Editeur, operation: Operation) =>
    act(async () => {
        result.current.appliquerOperation(PROJET, operation);
    });
const noms = (result: Editeur) => result.current.tables.map(({ name }) => name);

beforeEach(() => {
    vi.resetAllMocks();
    mocks.hasDiff = false;
});
afterEach(() => vi.useRealTimers());

describe('modifications des autres', () => {
    it('ajout, renommage, suppression : à l’écran et dans la copie locale', async () => {
        const { result } = monter();
        await recevoir(
            result,
            op(11, { action: 'ajout', apres: enApres(table('n', { x: 9 })) })
        );
        await recevoir(result, renommage(12, 'client'));
        expect(noms(result)).toEqual(['client', 'c', 'n']);
        // La place de la table reste celle de cet éditeur.
        expect(result.current.getTable('t')?.x).toBe(300);
        expect(copie.tables?.find(({ id }) => id === 't')).toMatchObject({
            name: 'client',
            x: 300,
        });

        await recevoir(
            result,
            op(13, { action: 'suppression', idEntite: 't' })
        );
        expect(noms(result)).toEqual(['c', 'n']);
        expect(result.current.relationships).toEqual([]);
        expect(copie.tables?.map(({ id }) => id)).toEqual(['c', 'n']);
        expect(copie.relationships).toEqual([]);
    });

    it('relation ajoutée, modifiée, supprimée', async () => {
        const { result } = monter();
        const { createdAt, ...serveur } = RELATION;
        await recevoir(
            result,
            op(11, {
                cible: 'relation',
                action: 'ajout',
                apres: enApres({ ...serveur, id: 'r2' }),
            })
        );
        await recevoir(
            result,
            op(12, {
                cible: 'relation',
                apres: enApres({ ...serveur, name: 'autre' }),
            })
        );
        expect(result.current.relationships).toMatchObject([
            { id: 'r', name: 'autre', createdAt },
            { id: 'r2', name: 'fk' },
        ]);
        expect(copie.relationships).toMatchObject([
            { id: 'r', name: 'autre' },
            { id: 'r2' },
        ]);
        await recevoir(
            result,
            op(13, { cible: 'relation', action: 'suppression', idEntite: 'r' })
        );
        expect(result.current.relationships.map(({ id }) => id)).toEqual([
            'r2',
        ]);
        expect(copie.relationships?.map(({ id }) => id)).toEqual(['r2']);
    });

    it('l’historique d’annulation est vidé', async () => {
        const { result } = monter();
        await recevoir(result, renommage(11, 'client'));
        expect(pile.resetUndoStack).toHaveBeenCalled();
        expect(pile.resetRedoStack).toHaveBeenCalled();
    });

    it('import : le projet est relu et remplace tout', async () => {
        const { result } = monter();
        mocks.ouvrirProjet.mockResolvedValue(
            reponseOuverture(11, projet([table('neuve')], []))
        );
        await recevoir(
            result,
            op(11, {
                cible: 'projet',
                action: 'import',
                recharger: true,
                apres: { tables: 1 },
            })
        );
        expect(noms(result)).toEqual(['neuve']);
        expect(copie.tables?.map(({ id }) => id)).toEqual(['neuve']);
        expect(result.current.relationships).toEqual([]);
    });

    it('serveur en avance au retour du canal : relu, position gardée', async () => {
        const { result } = monter();
        mocks.ouvrirProjet.mockResolvedValue(
            reponseOuverture(
                15,
                projet([table('t', { name: 'client' }), table('c')])
            )
        );
        await act(async () => result.current.synchroniserSchema(10));
        expect(mocks.ouvrirProjet).not.toHaveBeenCalled();
        await act(async () => result.current.synchroniserSchema(15));
        expect(result.current.getTable('t')).toMatchObject({
            name: 'client',
            x: 300,
        });
        expect(copie.tables?.find(({ id }) => id === 't')).toMatchObject({
            name: 'client',
            x: 300,
        });
    });

    it('autre projet ouvert pendant une relecture : rien ne s’y applique', async () => {
        const { result } = monter();
        let repondre!: (reponse: unknown) => void;
        mocks.ouvrirProjet.mockReturnValue(
            new Promise((resolve) => {
                repondre = resolve;
            })
        );
        await act(async () => result.current.synchroniserSchema(11));
        const autre = {
            ...projet([table('autre')], []),
            id: PROJET.replace(/1$/, '2'),
        };
        act(() => result.current.loadDiagramFromData(autre));
        copie = structuredClone(autre);
        await act(async () =>
            repondre(reponseOuverture(11, projet([table('t')])))
        );
        expect(noms(result)).toEqual(['autre']);
        expect(copie.tables?.map(({ id }) => id)).toEqual(['autre']);
        // Une réponse tardive de l'ancien projet est écartée.
        expect(
            result.current.appliquerOperation(PROJET, renommage(12, 'x'))
        ).toBe(true);
        expect(noms(result)).toEqual(['autre']);
    });
});

describe('ses propres modifications', () => {
    it('création annoncée par le canal avant la réponse : une seule table', async () => {
        const { result } = monter();
        mocks.postTable.mockImplementation(async (_id, envoyee: DBTable) => {
            result.current.appliquerOperation(
                PROJET,
                op(11, { action: 'ajout', apres: enApres(envoyee) })
            );
            return {
                table: envoyee,
                numero_sequence: 11,
                avertissement: null,
            };
        });
        await act(async () => {
            await result.current.createTable({ name: 'neuve' });
        });
        expect(noms(result)).toEqual(['t', 'c', 'neuve']);
        expect(copie.tables).toHaveLength(3);
    });

    it('réponse seule (canal coupé) : appliquée, et l’écho est ignoré', async () => {
        const { result } = monter();
        mocks.patchTable.mockResolvedValue({
            table: table('t', { name: 'moi' }),
            numero_sequence: 11,
            avertissement: null,
            avertissements: [],
        });
        await act(async () => {
            await result.current.updateTable('t', { name: 'moi', x: 40 });
        });
        expect(result.current.getTable('t')).toMatchObject({
            name: 'moi',
            x: 40,
        });
        expect(copie.tables?.find(({ id }) => id === 't')).toMatchObject({
            name: 'moi',
            x: 40,
        });
        await recevoir(result, renommage(11, 'écho'));
        expect(noms(result)[0]).toBe('moi');
    });

    it('réponse lente dépassée par un autre : le plus récent reste', async () => {
        const { result } = monter();
        mocks.patchTable.mockImplementation(async () => {
            result.current.appliquerOperation(PROJET, renommage(11, 'moi'));
            result.current.appliquerOperation(PROJET, renommage(12, 'autre'));
            return {
                table: table('t', { name: 'moi' }),
                numero_sequence: 11,
                avertissement: null,
                avertissements: [],
            };
        });
        await act(async () => {
            await result.current.updateTable('t', { name: 'moi' });
        });
        expect(noms(result)[0]).toBe('autre');
    });

    it('colonne modifiée : contenu du serveur, commentaire local', async () => {
        const { result } = monter();
        mocks.patchTable.mockResolvedValue({
            table: table('t', {
                fields: [colonne('t_a', { name: 'nom' }), colonne('t_b')],
            }),
            numero_sequence: 11,
            avertissement: null,
            avertissements: [],
        });
        await act(async () => {
            await result.current.updateField('t', 't_a', {
                name: 'nom',
                comments: 'à moi',
            });
        });
        const attendu = { name: 'nom', comments: 'à moi' };
        expect(result.current.getField('t', 't_a')).toMatchObject(attendu);
        expect(
            copie.tables?.find(({ id }) => id === 't')?.fields[0]
        ).toMatchObject(attendu);
    });

    it('changement de type : la valeur par défaut posée par un autre reste', async () => {
        const { result } = monter();
        const type = { id: 'text', name: 'text' };
        mocks.patchTable.mockResolvedValue({
            table: table('t', {
                fields: [
                    colonne('t_a', { type, default: '0' }),
                    colonne('t_b'),
                ],
            }),
            numero_sequence: 11,
            avertissement: null,
            avertissements: [],
        });
        await act(async () => {
            await result.current.updateField('t', 't_a', {
                type,
                default: undefined,
            });
        });
        expect(result.current.getField('t', 't_a')).toMatchObject({
            type,
            default: '0',
        });
    });

    it('ajout et suppression de colonne, avec ses relations', async () => {
        const { result } = monter();
        const reponse = (numero: number, fields: DBField[]) => ({
            table: table('t', { fields }),
            numero_sequence: numero,
            avertissement: null,
            avertissements: [],
        });
        mocks.patchTable.mockResolvedValueOnce(
            reponse(11, [colonne('t_a'), colonne('t_b'), colonne('t_c')])
        );
        await act(() => result.current.addField('t', colonne('t_c')));
        expect(result.current.getTable('t')?.fields).toHaveLength(3);
        mocks.patchTable.mockResolvedValueOnce(
            reponse(12, [colonne('t_b'), colonne('t_c')])
        );
        await act(async () => {
            await result.current.removeFieldWithApi(
                't',
                't_a',
                async () => true
            );
        });
        expect(
            result.current.getTable('t')?.fields.map(({ id }) => id)
        ).toEqual(['t_b', 't_c']);
        expect(result.current.relationships).toEqual([]);
    });

    it('suppression de table ; création, modification et suppression de relation', async () => {
        const { result } = monter();
        mocks.putRelation.mockResolvedValue({
            relation: { ...RELATION, name: 'autre' },
            numero_sequence: 11,
            avertissements: [],
        });
        await act(async () => {
            await result.current.updateRelationship('r', { name: 'autre' });
        });
        expect(result.current.relationships[0].name).toBe('autre');
        mocks.deleteRelation.mockResolvedValue({
            id_relation: 'r',
            numero_sequence: 12,
        });
        await act(() => result.current.removeRelationship('r'));
        expect(result.current.relationships).toEqual([]);
        mocks.postRelation.mockImplementation(async (_id, envoyee) => {
            const relation = { ...envoyee };
            result.current.appliquerOperation(
                PROJET,
                op(13, {
                    cible: 'relation',
                    action: 'ajout',
                    apres: relation,
                })
            );
            return { relation, numero_sequence: 13, avertissements: [] };
        });
        await act(async () => {
            await result.current.createRelationship({
                sourceTableId: 't',
                sourceFieldId: 't_a',
                targetTableId: 'c',
                targetFieldId: 'c_b',
            });
        });
        expect(result.current.relationships).toHaveLength(1);
        mocks.deleteTable.mockResolvedValue({
            id_table: 't',
            numero_sequence: 14,
        });
        await act(async () => {
            await result.current.deleteTableWithApi('t', async () => true);
        });
        expect(noms(result)).toEqual(['c']);
        expect(result.current.relationships).toEqual([]);
        // Toutes passées par la porte : la suivante est la 15.
        await recevoir(
            result,
            op(15, { action: 'suppression', idEntite: 'c' })
        );
        expect(noms(result)).toEqual([]);
        expect(copie.tables).toEqual([]);
    });
});

describe('autre projet ouvert pendant une écriture', () => {
    const AUTRE = PROJET.replace(/1$/, '2');

    it('sa réponse ne touche pas le projet affiché', async () => {
        const { result } = monter();
        let repondre!: () => void;
        mocks.postTable.mockImplementation(
            (_id, envoyee: DBTable) =>
                new Promise((resolve) => {
                    repondre = () =>
                        resolve({
                            table: envoyee,
                            numero_sequence: 11,
                            avertissement: null,
                        });
                })
        );
        let creation!: Promise<unknown>;
        await act(async () => {
            creation = result.current.createTable({ name: 'neuve' });
        });
        const autre = { ...projet([table('autre')], []), id: AUTRE };
        copie = structuredClone(autre);
        act(() => {
            result.current.loadDiagramFromData(autre);
            result.current.suivreSchema(AUTRE, 10);
        });
        await act(async () => {
            repondre();
            await creation;
        });
        expect(noms(result)).toEqual(['autre']);
        expect(copie.tables).toHaveLength(1);
        expect(result.current.schemaEnPause).toBe(false);
    });
});

describe('annulation', () => {
    it('annuler un déplacement (aucune relation à remettre) garde le direct', async () => {
        const { result } = monter();
        await act(async () => {
            await result.current.addRelationships([], { updateHistory: false });
            await result.current.addTables([], { updateHistory: false });
        });
        expect(result.current.schemaEnPause).toBe(false);
        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it('déplacement encore en cours d’écriture : son état d’avant n’est pas empilé', async () => {
        const { result } = monter();
        await act(async () => {
            const deplacement = result.current.updateTablesState((tables) =>
                tables.map((t) => ({ ...t, x: 50 }))
            );
            result.current.appliquerOperation(PROJET, renommage(11, 'client'));
            await deplacement;
        });
        expect(result.current.getTable('t')).toMatchObject({
            name: 'client',
            x: 50,
        });
        expect(pile.addUndoAction).not.toHaveBeenCalled();
        await act(() =>
            result.current.updateTablesState((tables) =>
                tables.map((t) => ({ ...t, x: 60 }))
            )
        );
        expect(pile.addUndoAction).toHaveBeenCalledTimes(1);
    });
});

it('retour à un état d’avant (fin d’édition DBML) : le projet est relu', async () => {
    const { result } = monter();
    const avant = result.current.currentDiagram;
    const ajout = table('n');
    await recevoir(result, op(11, { action: 'ajout', apres: enApres(ajout) }));
    mocks.ouvrirProjet.mockResolvedValue(
        reponseOuverture(11, projet([table('t'), table('c'), ajout]))
    );
    await act(async () => result.current.loadDiagramFromData(avant));
    expect(noms(result)).toEqual(['t', 'c', 'n']);
    expect(result.current.getTable('t')?.x).toBe(300);
});

describe('son propre import', () => {
    const importe = projet([table('dump')], []);

    it('garde ce que le serveur ne renvoie pas (tableaux)', async () => {
        const { result } = monter();
        mocks.ouvrirProjet.mockResolvedValue(reponseOuverture(11, importe));
        const analyse = projet(
            [
                table('dump', {
                    fields: [
                        colonne('dump_a', { isArray: true }),
                        colonne('dump_b'),
                    ],
                }),
            ],
            []
        );
        await act(async () => {
            await result.current.updateDiagramData(analyse, {
                numeroSequence: 11,
            });
        });
        expect(result.current.getField('dump', 'dump_a')?.isArray).toBe(true);
        expect(copie.tables?.[0].fields[0].isArray).toBe(true);
    });

    it('en direct : le projet est relu, sans mise en pause', async () => {
        const { result } = monter();
        mocks.ouvrirProjet.mockResolvedValue(reponseOuverture(11, importe));
        await act(async () => {
            await result.current.updateDiagramData(importe, {
                numeroSequence: 11,
            });
        });
        expect(noms(result)).toEqual(['dump']);
        expect(result.current.schemaEnPause).toBe(false);
        expect(mocks.ouvrirProjet).toHaveBeenCalledTimes(1);
    });

    it('en pause : l’éditeur montre à nouveau le serveur, le direct reprend', async () => {
        const { result } = monter(undefined);
        act(() => result.current.suivreSchema(PROJET, undefined));
        await act(async () => {
            await result.current.updateDiagramData(importe, {
                numeroSequence: 11,
            });
        });
        expect(result.current.schemaEnPause).toBe(false);
        await recevoir(
            result,
            op(12, { action: 'suppression', idEntite: 'dump' })
        );
        expect(noms(result)).toEqual([]);
    });
});

describe('pause', () => {
    it('relecture refusée par le serveur : en pause, sans insister', async () => {
        const { result } = monter();
        vi.useFakeTimers();
        mocks.ouvrirProjet.mockRejectedValue(
            new ApiError({ status: 403, message: 'refusé' })
        );
        await act(async () => result.current.synchroniserSchema(11));
        await act(async () => {
            await vi.advanceTimersByTimeAsync(60_000);
        });
        expect(result.current.schemaEnPause).toBe(true);
        expect(mocks.ouvrirProjet).toHaveBeenCalledTimes(1);
    });

    it('copie locale : rien n’est appliqué, et c’est dit', async () => {
        const { result } = monter(undefined);
        act(() => result.current.suivreSchema(PROJET, undefined));
        expect(result.current.schemaEnPause).toBe(true);
        expect(
            result.current.appliquerOperation(PROJET, renommage(11, 'x'))
        ).toBe(false);
        await act(async () => result.current.synchroniserSchema(50));
        expect(mocks.ouvrirProjet).not.toHaveBeenCalled();
        expect(noms(result)[0]).toBe('t');
        act(() => result.current.suivreSchema(PROJET, 11));
        expect(result.current.schemaEnPause).toBe(false);
    });

    it.each<[string, (editeur: Editeur['current']) => Promise<unknown>]>([
        [
            'DBML validé',
            (editeur) =>
                editeur.updateDiagramData(projet([table('dbml')], []), {
                    forceUpdateStorage: true,
                }),
        ],
        ['import local', (editeur) => editeur.addTables([table('sql')])],
        ['diagramme effacé', (editeur) => editeur.clearDiagramData()],
    ])(
        '%s : absent du serveur, donc en pause avec un message',
        async (_cas, agir) => {
            const { result } = monter();
            await act(async () => {
                await agir(result.current);
            });
            expect(result.current.schemaEnPause).toBe(true);
            expect(mocks.toast).toHaveBeenCalledTimes(1);
            expect(mocks.ouvrirProjet).not.toHaveBeenCalled();
        }
    );

    it('aperçu DBML : les opérations attendent la fin', async () => {
        const { result, rerender } = monter();
        mocks.hasDiff = true;
        rerender();
        await recevoir(result, renommage(11, 'client'));
        expect(noms(result)[0]).toBe('t');
        mocks.hasDiff = false;
        await act(async () => rerender());
        expect(noms(result)[0]).toBe('client');
        expect(copie.tables?.find(({ id }) => id === 't')?.name).toBe('client');
    });
});
