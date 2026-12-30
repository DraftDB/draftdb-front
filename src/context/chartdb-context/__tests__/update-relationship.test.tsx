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
    putRelation: vi.fn(),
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
    putRelation: mocks.putRelation,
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
    updateRelationship: vi.fn().mockResolvedValue(undefined),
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

const okResponse = (
    relation: Partial<DBRelationship> = {},
    avertissements: { code: string; message: string }[] = []
) => ({
    relation: { ...RELATIONSHIP, ...relation },
    numero_sequence: 8,
    avertissements,
});

const relationOf = (hook: ReturnType<typeof setup>, id = 'rel') =>
    hook.result.current.relationships.find((r) => r.id === id);

beforeEach(() => {
    vi.clearAllMocks();
    mocks.isApiConfiguredMock.mockReturnValue(true);
    mocks.putRelation.mockImplementation(
        async (_projet: string, _id: string, body: DBRelationship) => ({
            relation: body,
            numero_sequence: 8,
            avertissements: [],
        })
    );
});

describe('updateRelationship (mode API, CU 2.4 suite)', () => {
    it('envoie la relation entière par PUT puis applique le nom', async () => {
        const hook = setup();

        await act(() =>
            hook.result.current.updateRelationship('rel', { name: 'nouveau' })
        );

        expect(mocks.putRelation).toHaveBeenCalledTimes(1);
        const [projet, id, body] = mocks.putRelation.mock.calls[0];
        expect(projet).toBe(DIAGRAM_ID);
        expect(id).toBe('rel');
        expect(body).toEqual({
            id: 'rel',
            name: 'nouveau',
            sourceTableId: 'orders',
            sourceFieldId: 'o_user',
            targetTableId: 'users',
            targetFieldId: 'f1',
            sourceCardinality: 'many',
            targetCardinality: 'one',
        });
        expect(relationOf(hook)?.name).toBe('nouveau');
        expect(storage.updateRelationship).toHaveBeenCalledWith({
            id: 'rel',
            attributes: expect.objectContaining({ name: 'nouveau' }),
        });
        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it('ne change rien avant la réponse du serveur', async () => {
        const reponse = deferred<ReturnType<typeof okResponse>>();
        mocks.putRelation.mockReturnValue(reponse.promise);
        const hook = setup();

        let modification: Promise<boolean | void> = Promise.resolve();
        act(() => {
            modification = hook.result.current.updateRelationship('rel', {
                name: 'nouveau',
            });
        });
        await flush();
        expect(relationOf(hook)?.name).toBe('orders_user_id_fk');
        expect(storage.updateRelationship).not.toHaveBeenCalled();

        reponse.resolve(okResponse({ name: 'nouveau' }));
        await act(() => modification);
        expect(relationOf(hook)?.name).toBe('nouveau');
    });

    it('renommage et cardinalités ensemble : un seul PUT', async () => {
        const hook = setup();

        await act(() =>
            hook.result.current.updateRelationship('rel', {
                name: 'x',
                targetCardinality: 'many',
            })
        );

        expect(mocks.putRelation).toHaveBeenCalledTimes(1);
        expect(mocks.putRelation.mock.calls[0][2]).toMatchObject({
            name: 'x',
            sourceCardinality: 'many',
            targetCardinality: 'many',
        });
        expect(relationOf(hook)).toMatchObject({
            name: 'x',
            targetCardinality: 'many',
            sourceTableId: 'orders',
        });
    });

    it('les tables et colonnes ne sont jamais modifiées par une modification de cardinalités', async () => {
        const hook = setup();

        await act(() =>
            hook.result.current.updateRelationship('rel', {
                sourceCardinality: 'one',
                targetCardinality: 'one',
            })
        );

        expect(relationOf(hook)).toMatchObject({
            sourceTableId: 'orders',
            sourceFieldId: 'o_user',
            targetTableId: 'users',
            targetFieldId: 'f1',
        });
    });

    it("n'appelle pas le serveur quand les valeurs sont identiques", async () => {
        const hook = setup();

        await act(() =>
            hook.result.current.updateRelationship('rel', {
                name: 'orders_user_id_fk',
                sourceCardinality: 'many',
                targetCardinality: 'one',
            })
        );

        expect(mocks.putRelation).not.toHaveBeenCalled();
        expect(storage.updateRelationship).not.toHaveBeenCalled();
    });

    it("un champ seulement local (schéma) n'appelle pas le serveur", async () => {
        const hook = setup();

        await act(() =>
            hook.result.current.updateRelationship('rel', {
                sourceSchema: 'autre',
            })
        );

        expect(mocks.putRelation).not.toHaveBeenCalled();
        expect(relationOf(hook)?.sourceSchema).toBe('autre');
    });

    it("n'ajoute pas d'action à l'historique", async () => {
        const hook = setup();

        await act(() =>
            hook.result.current.updateRelationship('rel', { name: 'x' })
        );

        expect(addUndoAction).not.toHaveBeenCalled();
    });

    it('une relation inconnue ne déclenche aucun appel', async () => {
        const hook = setup();

        await act(() =>
            hook.result.current.updateRelationship('inconnue', { name: 'x' })
        );

        expect(mocks.putRelation).not.toHaveBeenCalled();
    });

    describe('refus du serveur', () => {
        it('un 422 affiche le motif exact et conserve l’ancien état', async () => {
            mocks.putRelation.mockRejectedValue(
                new ApiError({
                    status: 422,
                    message: 'HTTP 422',
                    details: { detail: 'Nom déjà utilisé.' },
                })
            );
            const hook = setup();

            let accepted: boolean | void = undefined;
            await act(async () => {
                accepted = await hook.result.current.updateRelationship('rel', {
                    name: 'pris',
                });
            });

            expect(accepted).toBe(false);
            expect(relationOf(hook)?.name).toBe('orders_user_id_fk');
            expect(storage.updateRelationship).not.toHaveBeenCalled();
            expect(mocks.toast).toHaveBeenCalledWith(
                expect.objectContaining({
                    variant: 'destructive',
                    title: 'api_errors.relation_update.title',
                    description: 'Nom déjà utilisé.',
                })
            );
        });

        it.each([
            [401, 'unauthenticated'],
            [403, 'forbidden'],
            [0, 'network'],
            [500, 'unknown'],
        ] as const)(
            'refus %s : message « %s », rien ne change',
            async (status, kind) => {
                mocks.putRelation.mockRejectedValue(apiError(status));
                const hook = setup();

                await act(() =>
                    hook.result.current.updateRelationship('rel', { name: 'x' })
                );

                expect(relationOf(hook)?.name).toBe('orders_user_id_fk');
                expect(mocks.toast).toHaveBeenCalledWith(
                    expect.objectContaining({
                        description: `api_errors.relation_update.${kind}`,
                    })
                );
            }
        );

        it('un 404 du back : la relation est retirée de l’éditeur, avec un message', async () => {
            mocks.putRelation.mockRejectedValue(
                new ApiError({
                    status: 404,
                    message: 'HTTP 404',
                    details: { detail: 'Relation introuvable dans ce projet.' },
                })
            );
            const hook = setup();

            await act(() =>
                hook.result.current.updateRelationship('rel', { name: 'x' })
            );

            expect(relationIds(hook)).toEqual([]);
            expect(storage.deleteRelationship).toHaveBeenCalled();
            expect(addUndoAction).not.toHaveBeenCalled();
            expect(mocks.toast).toHaveBeenCalledWith(
                expect.objectContaining({
                    description: 'api_errors.relation_update.not_found',
                })
            );
        });

        it('un 404 « route absente » garde la relation', async () => {
            mocks.putRelation.mockRejectedValue(
                new ApiError({
                    status: 404,
                    message: 'HTTP 404',
                    details: { detail: 'Not Found' },
                })
            );
            const hook = setup();

            await act(() =>
                hook.result.current.updateRelationship('rel', { name: 'x' })
            );

            expect(relationIds(hook)).toEqual(['rel']);
            expect(mocks.toast).toHaveBeenCalledWith(
                expect.objectContaining({
                    description: 'api_errors.relation_update.unavailable',
                })
            );
        });

        it('après un refus, une nouvelle modification part normalement', async () => {
            mocks.putRelation.mockRejectedValueOnce(apiError(422));
            const hook = setup();

            await act(() =>
                hook.result.current.updateRelationship('rel', { name: 'a' })
            );
            await act(() =>
                hook.result.current.updateRelationship('rel', { name: 'b' })
            );

            expect(mocks.putRelation).toHaveBeenCalledTimes(2);
            expect(relationOf(hook)?.name).toBe('b');
        });
    });

    describe('avertissements', () => {
        it('les affiche sans empêcher la modification', async () => {
            mocks.putRelation.mockResolvedValue(
                okResponse({ targetCardinality: 'many' }, [
                    {
                        code: 'CLE_ETRANGERE_RETIREE',
                        message: 'La clé étrangère disparaît du script SQL.',
                    },
                ])
            );
            const hook = setup();

            await act(() =>
                hook.result.current.updateRelationship('rel', {
                    targetCardinality: 'many',
                })
            );

            expect(relationOf(hook)?.targetCardinality).toBe('many');
            expect(mocks.toast).toHaveBeenCalledTimes(1);
            expect(mocks.toast).toHaveBeenCalledWith(
                expect.objectContaining({
                    title: 'api_errors.relation_update.warnings_title',
                    description: 'La clé étrangère disparaît du script SQL.',
                })
            );
        });

        it('tolère une réponse sans liste d’avertissements', async () => {
            mocks.putRelation.mockResolvedValue({
                relation: RELATIONSHIP,
                numero_sequence: 8,
            });
            const hook = setup();

            await act(() =>
                hook.result.current.updateRelationship('rel', { name: 'x' })
            );

            expect(mocks.toast).not.toHaveBeenCalled();
        });
    });

    describe('modifications successives', () => {
        it('le 2e PUT part après la réponse du 1er et contient le nom confirmé', async () => {
            const premiere = deferred<ReturnType<typeof okResponse>>();
            mocks.putRelation.mockReturnValueOnce(premiere.promise);
            const hook = setup();

            let a: Promise<boolean | void> = Promise.resolve();
            let b: Promise<boolean | void> = Promise.resolve();
            act(() => {
                a = hook.result.current.updateRelationship('rel', {
                    name: 'nouveau',
                });
                b = hook.result.current.updateRelationship('rel', {
                    targetCardinality: 'many',
                });
            });
            await flush();
            expect(mocks.putRelation).toHaveBeenCalledTimes(1);

            premiere.resolve(okResponse({ name: 'nouveau' }));
            await act(async () => {
                await a;
                await b;
            });

            expect(mocks.putRelation).toHaveBeenCalledTimes(2);
            expect(mocks.putRelation.mock.calls[1][2]).toMatchObject({
                name: 'nouveau',
                targetCardinality: 'many',
            });
            expect(relationOf(hook)).toMatchObject({
                name: 'nouveau',
                targetCardinality: 'many',
            });
        });
    });

    it('« échanger les tables » d’une 1:1 est envoyé tel quel (le serveur refuse)', async () => {
        const hook = setup();
        await act(() =>
            hook.result.current.updateRelationship('rel', {
                sourceCardinality: 'one',
                targetCardinality: 'one',
            })
        );
        mocks.putRelation.mockRejectedValue(apiError(422));

        await act(() =>
            hook.result.current.updateRelationship('rel', {
                sourceTableId: 'users',
                sourceFieldId: 'f1',
                targetTableId: 'orders',
                targetFieldId: 'o_user',
            })
        );

        const body = mocks.putRelation.mock.calls[1][2];
        expect(body.sourceTableId).toBe('users');
        expect(relationOf(hook)?.sourceTableId).toBe('orders');
    });
});

describe('updateRelationship (mode local)', () => {
    beforeEach(() => {
        mocks.isApiConfiguredMock.mockReturnValue(false);
    });

    it("n'appelle pas l'API et applique la modification", async () => {
        const hook = setup();

        await act(() =>
            hook.result.current.updateRelationship('rel', { name: 'local' })
        );

        expect(mocks.putRelation).not.toHaveBeenCalled();
        expect(relationOf(hook)?.name).toBe('local');
        expect(storage.updateRelationship).toHaveBeenCalledWith({
            id: 'rel',
            attributes: { name: 'local' },
        });
    });

    it("garde l'historique : la modification reste annulable", async () => {
        const hook = setup();

        await act(() =>
            hook.result.current.updateRelationship('rel', { name: 'local' })
        );

        expect(addUndoAction).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'updateRelationship' })
        );
    });

    it("n'affiche aucun message", async () => {
        const hook = setup();

        await act(() =>
            hook.result.current.updateRelationship('rel', {
                targetCardinality: 'many',
            })
        );

        expect(mocks.toast).not.toHaveBeenCalled();
    });
});
