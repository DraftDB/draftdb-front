import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { DBTable } from '@/lib/domain/db-table';
import type { DBField } from '@/lib/domain/db-field';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import type { Diagram } from '@/lib/domain/diagram';
import { DatabaseType } from '@/lib/domain/database-type';
import type * as HttpClient from '@/lib/api/http-client';
import type * as TablesApi from '@/lib/api/tables-api';
import type * as RelationsApi from '@/lib/api/relations-api';

const mocks = vi.hoisted(() => ({
    isApiConfiguredMock: vi.fn(() => true),
    postRelation: vi.fn(),
    deleteRelation: vi.fn(),
    patchTable: vi.fn(),
    toast: vi.fn(),
}));

vi.mock('@/lib/env', () => ({
    API_URL: 'http://api.test',
}));
vi.mock('@/lib/api/http-client', async (importOriginal) => ({
    ...(await importOriginal<typeof HttpClient>()),
    isApiConfigured: mocks.isApiConfiguredMock,
}));
vi.mock('@/lib/api/tables-api', async (importOriginal) => ({
    ...(await importOriginal<typeof TablesApi>()),
    patchTable: mocks.patchTable,
}));
vi.mock('@/lib/api/relations-api', async (importOriginal) => ({
    ...(await importOriginal<typeof RelationsApi>()),
    postRelation: mocks.postRelation,
    deleteRelation: mocks.deleteRelation,
}));
vi.mock('@/components/toast/use-toast', () => ({ toast: mocks.toast }));
// i18next n'est pas initialisé dans les tests : `t` renvoie la clé.
vi.mock('i18next', () => ({ default: { t: (key: string) => key } }));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

import { ApiError } from '@/lib/api/http-client';
import { DiffProvider } from '@/context/diff-context/diff-provider';
import type { StorageContext } from '@/context/storage-context/storage-context';
import {
    storageContext,
    storageInitialValue,
} from '@/context/storage-context/storage-context';
import { redoUndoStackContext } from '@/context/history-context/redo-undo-stack-context';
import { ChartDBProvider } from '../chartdb-provider';
import { useChartDB } from '@/hooks/use-chartdb';

const DIAGRAM_ID = 'diagram_1';

const makeField = (overrides: Partial<DBField> = {}): DBField => ({
    id: 'f1',
    name: 'id',
    type: { id: 'integer', name: 'integer' },
    primaryKey: true,
    unique: true,
    nullable: false,
    createdAt: 1,
    ...overrides,
});

const makeTable = (overrides: Partial<DBTable> = {}): DBTable => ({
    id: 'users',
    name: 'users',
    schema: 'public',
    x: 0,
    y: 0,
    fields: [makeField()],
    indexes: [],
    color: '#000000',
    isView: false,
    createdAt: 1,
    ...overrides,
});

const makeOrders = (overrides: Partial<DBTable> = {}): DBTable =>
    makeTable({
        id: 'orders',
        name: 'orders',
        fields: [
            makeField({ id: 'o_id', name: 'id' }),
            makeField({
                id: 'o_user',
                name: 'user_id',
                primaryKey: false,
                unique: false,
                nullable: true,
            }),
        ],
        ...overrides,
    });

const storage: StorageContext = {
    ...storageInitialValue,
    updateDiagram: vi.fn().mockResolvedValue(undefined),
    updateTable: vi.fn().mockResolvedValue(undefined),
    getTable: vi.fn(),
    addRelationship: vi.fn().mockResolvedValue(undefined),
    deleteRelationship: vi.fn().mockResolvedValue(undefined),
};

const addUndoAction = vi.fn();
const undoStack = {
    redoStack: [],
    undoStack: [],
    addRedoAction: vi.fn(),
    addUndoAction,
    resetRedoStack: vi.fn(),
    resetUndoStack: vi.fn(),
    filtrer: vi.fn(),
    hasRedo: false,
    hasUndo: false,
};

const Wrapper: React.FC<React.PropsWithChildren> = ({ children }) => (
    <DiffProvider>
        <storageContext.Provider value={storage}>
            <redoUndoStackContext.Provider value={undoStack}>
                <ChartDBProvider>{children}</ChartDBProvider>
            </redoUndoStackContext.Provider>
        </storageContext.Provider>
    </DiffProvider>
);

const RELATIONSHIP: DBRelationship = {
    id: 'rel',
    name: 'orders_user_id_fk',
    sourceTableId: 'orders',
    sourceFieldId: 'o_user',
    targetTableId: 'users',
    targetFieldId: 'f1',
    sourceCardinality: 'many',
    targetCardinality: 'one',
    createdAt: 1,
};

const setup = (tables: DBTable[] = [makeTable(), makeOrders()]) => {
    const hook = renderHook(() => useChartDB(), { wrapper: Wrapper });
    const diagram: Diagram = {
        id: DIAGRAM_ID,
        name: 'Test',
        databaseType: DatabaseType.GENERIC,
        tables,
        relationships: [RELATIONSHIP],
        createdAt: new Date(),
        updatedAt: new Date(),
    };
    act(() => hook.result.current.loadDiagramFromData(diagram));
    vi.mocked(storage.getTable).mockImplementation(async ({ id }) =>
        structuredClone(hook.result.current.getTable(id) ?? undefined)
    );
    return hook;
};

const apiError = (status: number) =>
    new ApiError({ status, message: `HTTP ${status}` });

const deferred = <T,>() => {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((res) => {
        resolve = res;
    });
    return { promise, resolve };
};

const flush = () => act(async () => {});

const relationIds = (hook: ReturnType<typeof setup>) =>
    hook.result.current.relationships.map((relationship) => relationship.id);

beforeEach(() => {
    vi.clearAllMocks();
    mocks.isApiConfiguredMock.mockReturnValue(true);
    mocks.deleteRelation.mockResolvedValue({
        id_relation: 'rel',
        numero_sequence: 6,
    });
});

describe('removeRelationship (mode API)', () => {
    it('appelle DELETE sur le projet puis retire la relation', async () => {
        const hook = setup();

        await act(() => hook.result.current.removeRelationship('rel'));

        expect(mocks.deleteRelation).toHaveBeenCalledTimes(1);
        expect(mocks.deleteRelation).toHaveBeenCalledWith(DIAGRAM_ID, 'rel');
        expect(relationIds(hook)).toEqual([]);
        // La copie locale suit : pas de conflit au rechargement du projet.
        expect(storage.deleteRelationship).toHaveBeenCalledWith({
            diagramId: DIAGRAM_ID,
            id: 'rel',
        });
        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it("ne retire la relation qu'après la réponse du serveur", async () => {
        const reponse = deferred<{
            id_relation: string;
            numero_sequence: number;
        }>();
        mocks.deleteRelation.mockReturnValue(reponse.promise);
        const hook = setup();

        let suppression: Promise<void> = Promise.resolve();
        act(() => {
            suppression = hook.result.current.removeRelationship('rel');
        });
        await flush();
        expect(relationIds(hook)).toEqual(['rel']);
        expect(storage.deleteRelationship).not.toHaveBeenCalled();

        reponse.resolve({ id_relation: 'rel', numero_sequence: 6 });
        await act(() => suppression);
        expect(relationIds(hook)).toEqual([]);
    });

    it("n'ajoute pas d'action à l'historique", async () => {
        const hook = setup();

        await act(() => hook.result.current.removeRelationship('rel'));

        expect(addUndoAction).not.toHaveBeenCalled();
    });

    it.each([
        [403, 'forbidden'],
        [401, 'unauthenticated'],
        [0, 'network'],
        [500, 'unknown'],
    ] as const)(
        'refus %s : la relation reste et un message « %s » est affiché',
        async (status, kind) => {
            mocks.deleteRelation.mockRejectedValue(apiError(status));
            const hook = setup();

            await act(() => hook.result.current.removeRelationship('rel'));

            expect(relationIds(hook)).toEqual(['rel']);
            expect(storage.deleteRelationship).not.toHaveBeenCalled();
            expect(mocks.toast).toHaveBeenCalledWith({
                variant: 'destructive',
                title: 'api_errors.relation_delete.title',
                description: `api_errors.relation_delete.${kind}`,
            });
        }
    );

    it('404 avec un motif du back : la relation est déjà absente du serveur, elle est retirée sans message', async () => {
        mocks.deleteRelation.mockRejectedValue(
            new ApiError({
                status: 404,
                message: 'Relation introuvable dans ce projet.',
                details: { detail: 'Relation introuvable dans ce projet.' },
            })
        );
        const hook = setup();

        await act(() => hook.result.current.removeRelationship('rel'));

        expect(relationIds(hook)).toEqual([]);
        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it.each([
        [
            '404 par défaut de FastAPI (back sans la route)',
            new ApiError({
                status: 404,
                message: 'Not Found',
                details: { detail: 'Not Found' },
            }),
        ],
        ['404 sans corps JSON (proxy)', apiError(404)],
        [
            '405 (route sans DELETE)',
            new ApiError({
                status: 405,
                message: 'Method Not Allowed',
                details: { detail: 'Method Not Allowed' },
            }),
        ],
    ])(
        '%s : la relation reste, en local comme sur le serveur, avec un message',
        async (_cas, error) => {
            mocks.deleteRelation.mockRejectedValue(error);
            const hook = setup();

            await act(() => hook.result.current.removeRelationship('rel'));

            expect(relationIds(hook)).toEqual(['rel']);
            expect(storage.deleteRelationship).not.toHaveBeenCalled();
            expect(mocks.toast).toHaveBeenCalledWith({
                variant: 'destructive',
                title: 'api_errors.relation_delete.title',
                description: 'api_errors.relation_delete.unavailable',
            });
        }
    );

    it('deux demandes pour la même relation (panneau puis canevas) : un seul DELETE', async () => {
        const reponse = deferred<{
            id_relation: string;
            numero_sequence: number;
        }>();
        mocks.deleteRelation.mockReturnValue(reponse.promise);
        const hook = setup();

        let premiere: Promise<void> = Promise.resolve();
        let seconde: Promise<void> = Promise.resolve();
        act(() => {
            premiere = hook.result.current.removeRelationship('rel');
            seconde = hook.result.current.removeRelationships(['rel']);
        });
        reponse.resolve({ id_relation: 'rel', numero_sequence: 6 });
        await act(() => Promise.all([premiere, seconde]));

        expect(mocks.deleteRelation).toHaveBeenCalledTimes(1);
        expect(relationIds(hook)).toEqual([]);
    });

    it("une relation inconnue de l'éditeur n'est pas envoyée", async () => {
        const hook = setup();

        await act(() => hook.result.current.removeRelationship('inconnue'));

        expect(mocks.deleteRelation).not.toHaveBeenCalled();
    });
});

describe('removeRelationship (mode local)', () => {
    beforeEach(() => {
        mocks.isApiConfiguredMock.mockReturnValue(false);
    });

    it("n'appelle pas l'API, retire la relation et garde l'historique", async () => {
        const hook = setup();

        await act(() => hook.result.current.removeRelationship('rel'));

        expect(mocks.deleteRelation).not.toHaveBeenCalled();
        expect(relationIds(hook)).toEqual([]);
        expect(addUndoAction).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'removeRelationships' })
        );
    });
});
