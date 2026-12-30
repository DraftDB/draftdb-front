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
import type { PostRelationResponse } from '@/lib/api/relations-api';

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
            makeField({
                id: 'o_other',
                name: 'other_id',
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

const setup = (tables: DBTable[] = [makeTable(), makeOrders()]) => {
    const hook = renderHook(() => useChartDB(), { wrapper: Wrapper });
    const diagram: Diagram = {
        id: DIAGRAM_ID,
        name: 'Test',
        databaseType: DatabaseType.GENERIC,
        tables,
        relationships: [],
        createdAt: new Date(),
        updatedAt: new Date(),
    };
    act(() => hook.result.current.loadDiagramFromData(diagram));
    vi.mocked(storage.getTable).mockImplementation(async ({ id }) =>
        structuredClone(hook.result.current.getTable(id) ?? undefined)
    );
    return hook;
};

const ok = (
    overrides: Partial<PostRelationResponse> = {}
): PostRelationResponse => ({
    relation: {
        id: 'rel',
        name: 'orders_user_id_fk',
        sourceTableId: 'orders',
        sourceFieldId: 'o_user',
        targetTableId: 'users',
        targetFieldId: 'f1',
        sourceCardinality: 'one',
        targetCardinality: 'one',
    },
    numero_sequence: 5,
    avertissements: [],
    ...overrides,
});

const apiError = (status: number, details?: unknown) =>
    new ApiError({ status, message: `HTTP ${status}`, details });

const deferred = <T,>() => {
    let resolve!: (value: T) => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
};

const flush = () => act(async () => {});

const ORDERS_TO_USERS = {
    sourceTableId: 'orders',
    targetTableId: 'users',
    sourceFieldId: 'o_user',
    targetFieldId: 'f1',
};

const OTHER_TO_USERS = { ...ORDERS_TO_USERS, sourceFieldId: 'o_other' };

beforeEach(() => {
    vi.clearAllMocks();
    mocks.isApiConfiguredMock.mockReturnValue(true);
    mocks.postRelation.mockResolvedValue(ok());
    mocks.patchTable.mockResolvedValue({
        table: makeTable(),
        numero_sequence: 1,
        avertissement: null,
        avertissements: [],
    });
});

describe('createRelationship (mode API, CU 2.4)', () => {
    it('envoie la relation au projet avec ses colonnes et des cardinalités « one »', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.createRelationship(ORDERS_TO_USERS);
        });

        expect(mocks.postRelation).toHaveBeenCalledTimes(1);
        const [projetId, sent] = mocks.postRelation.mock
            .calls[0] as unknown as [string, DBRelationship];
        expect(projetId).toBe(DIAGRAM_ID);
        expect(sent).toMatchObject({
            ...ORDERS_TO_USERS,
            // one → one : la clé étrangère est du côté cible (users.id), en
            // premier dans le nom, puis la colonne référencée.
            name: 'users_id_orders_user_id_fk',
            sourceCardinality: 'one',
            targetCardinality: 'one',
            sourceSchema: 'public',
            targetSchema: 'public',
        });
        expect(typeof sent.id).toBe('string');
        expect(sent.id.length).toBeGreaterThan(0);
    });

    it("n'ajoute la relation qu'après la réponse du serveur", async () => {
        const pending = deferred<PostRelationResponse>();
        mocks.postRelation.mockReturnValue(pending.promise);
        const { result } = setup();

        let promise!: Promise<DBRelationship | null>;
        act(() => {
            promise = result.current.createRelationship(ORDERS_TO_USERS);
        });
        await flush();

        expect(mocks.postRelation).toHaveBeenCalledTimes(1);
        expect(result.current.relationships).toHaveLength(0);
        expect(storage.addRelationship).not.toHaveBeenCalled();

        await act(async () => {
            pending.resolve(ok());
            await promise;
        });

        expect(result.current.relationships).toHaveLength(1);
        expect(storage.addRelationship).toHaveBeenCalledTimes(1);
    });

    it('renvoie la relation envoyée, avec le même identifiant que dans la requête', async () => {
        const { result } = setup();

        let relationship: DBRelationship | null = null;
        await act(async () => {
            relationship =
                await result.current.createRelationship(ORDERS_TO_USERS);
        });

        const [, sent] = mocks.postRelation.mock.calls[0] as unknown as [
            string,
            DBRelationship,
        ];
        expect(relationship).not.toBeNull();
        expect((relationship as unknown as DBRelationship).id).toBe(sent.id);
        expect(result.current.relationships[0].id).toBe(sent.id);
    });

    it('garde la relation 1:1 dans le sens du serveur (clé étrangère en source), pour le PUT du CU 2.4', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.createRelationship(ORDERS_TO_USERS);
        });

        const [, sent] = mocks.postRelation.mock.calls[0] as unknown as [
            string,
            DBRelationship,
        ];
        const stored = result.current.relationships[0];
        // Le POST oriente la 1:1 (clé étrangère en source) : l'état local aussi.
        expect(stored.sourceTableId).toBe(sent.targetTableId);
        expect(stored.sourceFieldId).toBe(sent.targetFieldId);
        expect(stored.targetTableId).toBe(sent.sourceTableId);
    });

    it("n'ajoute pas d'action à l'historique : aucune route n'annule une relation", async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.createRelationship(ORDERS_TO_USERS);
        });

        expect(addUndoAction).not.toHaveBeenCalled();
    });

    it('un nom par défaut trop long est coupé à 63 octets, avec une empreinte avant _fk', async () => {
        const longName = 'T'.repeat(70);
        const { result } = setup([makeTable(), makeOrders({ name: longName })]);

        await act(async () => {
            await result.current.createRelationship(ORDERS_TO_USERS);
        });

        const [, sent] = mocks.postRelation.mock.calls[0] as unknown as [
            string,
            DBRelationship,
        ];
        expect(new TextEncoder().encode(sent.name).length).toBe(63);
        expect(sent.name).toMatch(/^users_id_T+_[0-9a-f]{8}_fk$/);
        expect(result.current.relationships[0].name).toBe(sent.name);
    });

    it('une 2e relation qui part de la même colonne reçoit un nom libre (RG-10)', async () => {
        const { result } = setup([
            makeTable(),
            makeOrders(),
            makeTable({
                id: 'posts',
                name: 'posts',
                fields: [
                    makeField({
                        id: 'p_user',
                        name: 'author_id',
                        primaryKey: false,
                        unique: false,
                        nullable: true,
                    }),
                ],
            }),
        ]);

        // Depuis users.id, vers orders.user_id puis vers posts.author_id.
        await act(async () => {
            await result.current.createRelationship({
                sourceTableId: 'users',
                sourceFieldId: 'f1',
                targetTableId: 'orders',
                targetFieldId: 'o_user',
            });
        });
        await act(async () => {
            await result.current.createRelationship({
                sourceTableId: 'users',
                sourceFieldId: 'f1',
                targetTableId: 'posts',
                targetFieldId: 'p_user',
            });
        });

        const names = mocks.postRelation.mock.calls.map(
            ([, sent]) => (sent as DBRelationship).name
        );
        // Les deux bouts sont dans le nom : plus de doublon refusé (RG-10).
        expect(names).toEqual([
            'orders_user_id_users_id_fk',
            'posts_author_id_users_id_fk',
        ]);
        expect(result.current.relationships.map((r) => r.name)).toEqual(names);
    });

    it('une 2e relation entre les mêmes colonnes reçoit _2', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.createRelationship(ORDERS_TO_USERS);
        });
        await act(async () => {
            await result.current.createRelationship(ORDERS_TO_USERS);
        });

        const names = mocks.postRelation.mock.calls.map(
            ([, sent]) => (sent as DBRelationship).name
        );
        expect(names).toEqual([
            'users_id_orders_user_id_fk',
            'users_id_orders_user_id_fk_2',
        ]);
    });

    it('compte les octets pour couper un nom accentué', async () => {
        const { result } = setup([
            makeTable(),
            makeOrders({ name: 'é'.repeat(40) }),
        ]);

        await act(async () => {
            await result.current.createRelationship(ORDERS_TO_USERS);
        });

        const [, sent] = mocks.postRelation.mock.calls[0] as unknown as [
            string,
            DBRelationship,
        ];
        expect(new TextEncoder().encode(sent.name).length).toBeLessThanOrEqual(
            63
        );
    });

    describe('refus du serveur', () => {
        it('un 422 affiche le motif exact du serveur et n’ajoute rien', async () => {
            mocks.postRelation.mockRejectedValue(
                apiError(422, {
                    detail: 'La colonne cible doit être clé primaire ou unique',
                })
            );
            const { result } = setup();

            let relationship: DBRelationship | null | undefined;
            await act(async () => {
                relationship =
                    await result.current.createRelationship(ORDERS_TO_USERS);
            });

            expect(relationship).toBeNull();
            expect(result.current.relationships).toHaveLength(0);
            expect(storage.addRelationship).not.toHaveBeenCalled();
            expect(mocks.toast).toHaveBeenCalledWith({
                variant: 'destructive',
                title: 'api_errors.relation_create.title',
                description:
                    'La colonne cible doit être clé primaire ou unique',
            });
        });

        it.each([
            [401, 'api_errors.relation_create.unauthenticated'],
            [403, 'api_errors.relation_create.forbidden'],
            [0, 'api_errors.relation_create.network'],
            [500, 'api_errors.relation_create.unknown'],
            [404, 'api_errors.relation_create.unknown'],
        ] as const)(
            'un statut %i affiche le message traduit',
            async (status, descriptionKey) => {
                mocks.postRelation.mockRejectedValue(apiError(status));
                const { result } = setup();

                await act(async () => {
                    await result.current.createRelationship(ORDERS_TO_USERS);
                });

                expect(mocks.toast).toHaveBeenCalledTimes(1);
                expect(mocks.toast).toHaveBeenCalledWith({
                    variant: 'destructive',
                    title: 'api_errors.relation_create.title',
                    description: descriptionKey,
                });
                expect(result.current.relationships).toHaveLength(0);
            }
        );

        it("une erreur qui n'est pas une ApiError est signalée comme inconnue", async () => {
            mocks.postRelation.mockRejectedValue(new Error('boom'));
            const { result } = setup();

            await act(async () => {
                await result.current.createRelationship(ORDERS_TO_USERS);
            });

            expect(mocks.toast).toHaveBeenCalledWith(
                expect.objectContaining({
                    description: 'api_errors.relation_create.unknown',
                })
            );
        });

        it('après un refus, on peut réessayer la même paire (la garde est levée)', async () => {
            mocks.postRelation
                .mockRejectedValueOnce(apiError(422, { detail: 'Refusé' }))
                .mockResolvedValueOnce(ok());
            const { result } = setup();

            await act(async () => {
                await result.current.createRelationship(ORDERS_TO_USERS);
            });
            await act(async () => {
                await result.current.createRelationship(ORDERS_TO_USERS);
            });

            expect(mocks.postRelation).toHaveBeenCalledTimes(2);
            expect(result.current.relationships).toHaveLength(1);
        });

        it("un refus ne bloque pas les envois suivants d'une autre paire", async () => {
            mocks.postRelation
                .mockRejectedValueOnce(apiError(403))
                .mockResolvedValueOnce(ok());
            const { result } = setup();

            await act(async () => {
                await result.current.createRelationship(ORDERS_TO_USERS);
            });
            await act(async () => {
                await result.current.createRelationship(OTHER_TO_USERS);
            });

            expect(result.current.relationships).toHaveLength(1);
            // La 1:1 est gardée dans le sens du serveur : la colonne de la
            // 2e paire est côté cible.
            expect(result.current.relationships[0].targetFieldId).toBe(
                'o_other'
            );
        });
    });

    describe('avertissements', () => {
        it('les affiche sans empêcher l’ajout', async () => {
            mocks.postRelation.mockResolvedValue(
                ok({
                    avertissements: [
                        {
                            code: 'RELATION_EN_DOUBLE',
                            message: 'Une relation existe déjà',
                            id_element: 'rel0',
                        },
                    ],
                })
            );
            const { result } = setup();

            await act(async () => {
                await result.current.createRelationship(ORDERS_TO_USERS);
            });

            expect(result.current.relationships).toHaveLength(1);
            expect(mocks.toast).toHaveBeenCalledTimes(1);
            expect(mocks.toast).toHaveBeenCalledWith({
                title: 'api_errors.relation_create.warnings_title',
                description: 'Une relation existe déjà',
            });
        });

        it('ne prévient pas quand il n’y en a aucun', async () => {
            const { result } = setup();

            await act(async () => {
                await result.current.createRelationship(ORDERS_TO_USERS);
            });

            expect(mocks.toast).not.toHaveBeenCalled();
        });

        it('n’affiche qu’une fois deux avertissements identiques', async () => {
            const warning = {
                code: 'NOM_A_PROTEGER',
                message: 'Nom à protéger',
                id_element: 'x',
            };
            mocks.postRelation.mockResolvedValue(
                ok({ avertissements: [warning, { ...warning }] })
            );
            const { result } = setup();

            await act(async () => {
                await result.current.createRelationship(ORDERS_TO_USERS);
            });

            expect(mocks.toast).toHaveBeenCalledTimes(1);
        });

        it('affiche chacun des avertissements différents', async () => {
            mocks.postRelation.mockResolvedValue(
                ok({
                    avertissements: [
                        { code: 'A', message: 'Premier', id_element: 'x' },
                        { code: 'B', message: 'Second', id_element: 'x' },
                    ],
                })
            );
            const { result } = setup();

            await act(async () => {
                await result.current.createRelationship(ORDERS_TO_USERS);
            });

            expect(mocks.toast).toHaveBeenCalledTimes(2);
        });

        it('tolère une réponse sans liste d’avertissements', async () => {
            mocks.postRelation.mockResolvedValue({
                relation: ok().relation,
                numero_sequence: 2,
            });
            const { result } = setup();

            await act(async () => {
                await result.current.createRelationship(ORDERS_TO_USERS);
            });

            expect(result.current.relationships).toHaveLength(1);
            expect(mocks.toast).not.toHaveBeenCalled();
        });
    });

    describe('envois simultanés', () => {
        it('un double clic sur la même paire ne crée qu’une relation', async () => {
            const pending = deferred<PostRelationResponse>();
            mocks.postRelation.mockReturnValue(pending.promise);
            const { result } = setup();

            let first!: Promise<DBRelationship | null>;
            let second!: Promise<DBRelationship | null>;
            act(() => {
                first = result.current.createRelationship(ORDERS_TO_USERS);
                second = result.current.createRelationship(ORDERS_TO_USERS);
            });
            await flush();

            await act(async () => {
                pending.resolve(ok());
                await Promise.all([first, second]);
            });

            expect(mocks.postRelation).toHaveBeenCalledTimes(1);
            expect(await second).toBeNull();
            expect(result.current.relationships).toHaveLength(1);
        });

        it('deux paires différentes partent l’une après l’autre, dans l’ordre', async () => {
            const firstCall = deferred<PostRelationResponse>();
            mocks.postRelation
                .mockReturnValueOnce(firstCall.promise)
                .mockResolvedValueOnce(ok());
            const { result } = setup();

            let first!: Promise<DBRelationship | null>;
            let second!: Promise<DBRelationship | null>;
            act(() => {
                first = result.current.createRelationship(ORDERS_TO_USERS);
                second = result.current.createRelationship(OTHER_TO_USERS);
            });
            await flush();

            // La seconde attend l'accord de la première (RG-16 : ordre d'arrivée).
            expect(mocks.postRelation).toHaveBeenCalledTimes(1);

            await act(async () => {
                firstCall.resolve(ok());
                await Promise.all([first, second]);
            });

            expect(mocks.postRelation).toHaveBeenCalledTimes(2);
            expect(
                (
                    mocks.postRelation.mock.calls[0] as unknown as [
                        string,
                        DBRelationship,
                    ]
                )[1].sourceFieldId
            ).toBe('o_user');
            expect(
                (
                    mocks.postRelation.mock.calls[1] as unknown as [
                        string,
                        DBRelationship,
                    ]
                )[1].sourceFieldId
            ).toBe('o_other');
            expect(result.current.relationships).toHaveLength(2);
        });

        it('attend les changements de colonne (PATCH) déjà en cours', async () => {
            const patch = deferred<unknown>();
            mocks.patchTable.mockReturnValue(patch.promise);
            const { result } = setup();

            let added!: Promise<void>;
            let related!: Promise<DBRelationship | null>;
            act(() => {
                added = result.current.addField(
                    'orders',
                    makeField({
                        id: 'o_new',
                        name: 'new_col',
                        primaryKey: false,
                        unique: false,
                    })
                );
                related = result.current.createRelationship(ORDERS_TO_USERS);
            });
            await flush();

            expect(mocks.patchTable).toHaveBeenCalledTimes(1);
            expect(mocks.postRelation).not.toHaveBeenCalled();

            await act(async () => {
                patch.resolve({
                    table: makeOrders(),
                    numero_sequence: 1,
                    avertissement: null,
                    avertissements: [],
                });
                await Promise.all([added, related]);
            });

            expect(mocks.postRelation).toHaveBeenCalledTimes(1);
        });
    });

    describe('ce qui ne passe pas par la route', () => {
        it('addRelationship (historique, import) reste local', async () => {
            const { result } = setup();
            const relationship: DBRelationship = {
                id: 'r_local',
                name: 'fk',
                sourceTableId: 'orders',
                sourceFieldId: 'o_user',
                targetTableId: 'users',
                targetFieldId: 'f1',
                sourceCardinality: 'many',
                targetCardinality: 'one',
                createdAt: 1,
            };

            await act(async () => {
                await result.current.addRelationship(relationship);
            });

            expect(mocks.postRelation).not.toHaveBeenCalled();
            expect(result.current.relationships).toEqual([relationship]);
        });

        it('retirer une relation passe par sa propre route (DELETE), pas par POST', async () => {
            const { result } = setup();
            await act(async () => {
                await result.current.createRelationship(ORDERS_TO_USERS);
            });
            const id = result.current.relationships[0].id;
            mocks.postRelation.mockClear();
            mocks.deleteRelation.mockResolvedValue({
                id_relation: id,
                numero_sequence: 6,
            });

            await act(async () => {
                await result.current.removeRelationship(id);
            });

            expect(result.current.relationships).toHaveLength(0);
            expect(mocks.postRelation).not.toHaveBeenCalled();
            expect(mocks.deleteRelation).toHaveBeenCalledWith(DIAGRAM_ID, id);
        });
    });
});

describe('createRelationship (mode local)', () => {
    beforeEach(() => {
        mocks.isApiConfiguredMock.mockReturnValue(false);
    });

    it("n'appelle pas l'API et ajoute la relation", async () => {
        const { result } = setup();

        let relationship: DBRelationship | null = null;
        await act(async () => {
            relationship =
                await result.current.createRelationship(ORDERS_TO_USERS);
        });

        expect(mocks.postRelation).not.toHaveBeenCalled();
        expect(relationship).not.toBeNull();
        expect(result.current.relationships).toHaveLength(1);
        expect(storage.addRelationship).toHaveBeenCalledTimes(1);
    });

    it("garde l'historique : la création reste annulable", async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.createRelationship(ORDERS_TO_USERS);
        });

        expect(addUndoAction).toHaveBeenCalledTimes(1);
        expect(addUndoAction).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'addRelationships' })
        );
    });

    it('donne le même nom par défaut qu’en mode API', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.createRelationship(ORDERS_TO_USERS);
        });

        expect(result.current.relationships[0].name).toBe(
            'users_id_orders_user_id_fk'
        );
    });

    it('coupe aussi un nom trop long à 63 octets, avec une empreinte', async () => {
        const longName = 'T'.repeat(70);
        const { result } = setup([makeTable(), makeOrders({ name: longName })]);

        await act(async () => {
            await result.current.createRelationship(ORDERS_TO_USERS);
        });

        expect(result.current.relationships[0].name).toMatch(
            /^users_id_T+_[0-9a-f]{8}_fk$/
        );
    });

    it("n'affiche aucun message", async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.createRelationship(ORDERS_TO_USERS);
        });

        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it('autorise deux relations sur la même paire, comme avant', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.createRelationship(ORDERS_TO_USERS);
            await result.current.createRelationship(ORDERS_TO_USERS);
        });

        expect(result.current.relationships).toHaveLength(2);
    });
});
