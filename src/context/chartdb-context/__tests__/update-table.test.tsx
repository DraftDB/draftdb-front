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
import type { PatchTableResponse, TableLinks } from '@/lib/api/tables-api';

const mocks = vi.hoisted(() => ({
    isApiConfiguredMock: vi.fn(() => true),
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
    fields: [
        makeField(),
        makeField({
            id: 'f2',
            name: 'email',
            type: { id: 'varchar', name: 'varchar' },
            primaryKey: false,
            unique: false,
            nullable: true,
            characterMaximumLength: '255',
        }),
    ],
    indexes: [],
    color: '#000000',
    isView: false,
    createdAt: 1,
    ...overrides,
});

const storage: StorageContext = {
    ...storageInitialValue,
    updateDiagram: vi.fn().mockResolvedValue(undefined),
    updateTable: vi.fn().mockResolvedValue(undefined),
    getTable: vi.fn(),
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

const setup = (
    tables: DBTable[] = [makeTable()],
    relationships: DBRelationship[] = []
) => {
    const hook = renderHook(() => useChartDB(), { wrapper: Wrapper });
    const diagram: Diagram = {
        id: DIAGRAM_ID,
        name: 'Test',
        databaseType: DatabaseType.GENERIC,
        tables,
        relationships,
        createdAt: new Date(),
        updatedAt: new Date(),
    };
    act(() => hook.result.current.loadDiagramFromData(diagram));
    // updateField lit la table dans le stockage local (Dexie).
    vi.mocked(storage.getTable).mockImplementation(async ({ id }) =>
        structuredClone(hook.result.current.getTable(id) ?? undefined)
    );
    return hook;
};

const ok = (
    overrides: Partial<PatchTableResponse> = {}
): PatchTableResponse => ({
    table: makeTable(),
    numero_sequence: 3,
    avertissement: null,
    avertissements: [],
    ...overrides,
});

const apiError = (status: number, details?: unknown) =>
    new ApiError({ status, message: `HTTP ${status}`, details });

const links: TableLinks = {
    cles_etrangeres: [
        {
            id: 'rel1',
            name: 'fk_orders_users',
            sourceTableId: 'orders',
            targetTableId: 'users',
            sourceFieldId: 'o1',
            targetFieldId: 'f2',
        },
    ],
    index: [{ id: 'idx1', name: 'idx_email' }],
};

const confirmationRequired = () =>
    new ApiError({
        status: 409,
        message: 'HTTP 409',
        code: 'CONFIRMATION_REQUISE',
        details: {
            detail: {
                code: 'CONFIRMATION_REQUISE',
                cles_etrangeres: links.cles_etrangeres,
                index: links.index,
            },
        },
    });

const bodiesSent = () => mocks.patchTable.mock.calls.map((call) => call[2]);

beforeEach(() => {
    vi.clearAllMocks();
    mocks.isApiConfiguredMock.mockReturnValue(true);
    mocks.patchTable.mockReset();
    mocks.patchTable.mockResolvedValue(ok());
});

describe('updateTable (CU 2.2, mode API)', () => {
    it('renommer : PATCH renommer_table, puis nom appliqué ici, sans undo', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.updateTable('users', { name: 'clients' });
        });

        expect(mocks.patchTable).toHaveBeenCalledTimes(1);
        expect(mocks.patchTable).toHaveBeenCalledWith(DIAGRAM_ID, 'users', {
            nature: 'renommer_table',
            name: 'clients',
        });
        expect(result.current.getTable('users')?.name).toBe('clients');
        expect(storage.updateTable).toHaveBeenCalledWith({
            id: 'users',
            attributes: { name: 'clients' },
        });
        expect(addUndoAction).not.toHaveBeenCalled();
    });

    it.each([
        [422, 'api_errors.table_update.validation'],
        [404, 'api_errors.table_update.not_found'],
        [403, 'api_errors.table_update.forbidden'],
        [0, 'api_errors.table_update.network'],
    ])('refus %i : rien n’est modifié ici, toast d’erreur', async (status) => {
        mocks.patchTable.mockRejectedValue(apiError(status));
        const { result } = setup();

        await act(async () => {
            await result.current.updateTable('users', { name: 'clients' });
        });

        expect(result.current.getTable('users')?.name).toBe('users');
        expect(storage.updateTable).not.toHaveBeenCalled();
        expect(mocks.toast).toHaveBeenCalledWith(
            expect.objectContaining({
                variant: 'destructive',
                title: 'api_errors.table_update.title',
            })
        );
    });

    it('422 : le motif exact du serveur est affiché', async () => {
        mocks.patchTable.mockRejectedValue(
            apiError(422, { detail: 'Nom déjà utilisé (RG-10)' })
        );
        const { result } = setup();

        await act(async () => {
            await result.current.updateTable('users', { name: 'orders' });
        });

        expect(mocks.toast.mock.calls[0][0].description).toBe(
            'Nom déjà utilisé (RG-10)'
        );
    });

    it('déplacer ou colorer : aucune requête, comportement local et undo inchangés', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.updateTable('users', {
                x: 40,
                y: 50,
                color: '#fff',
            });
        });

        expect(mocks.patchTable).not.toHaveBeenCalled();
        expect(result.current.getTable('users')).toMatchObject({
            x: 40,
            y: 50,
            color: '#fff',
        });
        expect(addUndoAction).toHaveBeenCalledTimes(1);
    });

    it('nom + position : le nom passe par l’API, la position reste locale', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.updateTable('users', {
                name: 'clients',
                x: 9,
            });
        });

        expect(bodiesSent()).toEqual([
            { nature: 'renommer_table', name: 'clients' },
        ]);
        expect(result.current.getTable('users')).toMatchObject({
            name: 'clients',
            x: 9,
        });
    });

    it('avertissement du serveur : toast d’information, la modification est appliquée', async () => {
        mocks.patchTable.mockResolvedValue(
            ok({
                avertissement: {
                    code: 'TABLE_SANS_CLE_PRIMAIRE',
                    message: 'Table sans clé primaire',
                },
                avertissements: [
                    {
                        code: 'TABLE_SANS_CLE_PRIMAIRE',
                        message: 'Table sans clé primaire',
                    },
                ],
            })
        );
        const { result } = setup();

        await act(async () => {
            await result.current.updateTable('users', { name: 'clients' });
        });

        expect(result.current.getTable('users')?.name).toBe('clients');
        expect(mocks.toast).toHaveBeenCalledTimes(1);
        expect(mocks.toast.mock.calls[0][0]).toEqual({
            title: 'api_errors.table_update.warnings_title',
            description: 'Table sans clé primaire',
        });
    });

    it('mode local : aucune requête, undo conservé', async () => {
        mocks.isApiConfiguredMock.mockReturnValue(false);
        const { result } = setup();

        await act(async () => {
            await result.current.updateTable('users', { name: 'clients' });
        });

        expect(mocks.patchTable).not.toHaveBeenCalled();
        expect(result.current.getTable('users')?.name).toBe('clients');
        expect(addUndoAction).toHaveBeenCalledTimes(1);
    });
});

describe('updateField (CU 2.2, mode API)', () => {
    it('renommer une colonne : PATCH renommer_colonne puis nom appliqué', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.updateField('users', 'f2', { name: 'mail' });
        });

        expect(mocks.patchTable).toHaveBeenCalledWith(DIAGRAM_ID, 'users', {
            nature: 'renommer_colonne',
            id_colonne: 'f2',
            name: 'mail',
        });
        expect(result.current.getField('users', 'f2')?.name).toBe('mail');
        expect(addUndoAction).not.toHaveBeenCalled();
    });

    it('changer le type : modifier_colonne avec les seules propriétés modifiées', async () => {
        const { result } = setup();
        const type = { id: 'text', name: 'text' };

        await act(async () => {
            await result.current.updateField('users', 'f2', {
                type,
                characterMaximumLength: undefined,
            });
        });

        expect(bodiesSent()).toEqual([
            {
                nature: 'modifier_colonne',
                id_colonne: 'f2',
                champs: { type, characterMaximumLength: null },
            },
        ]);
        expect(result.current.getField('users', 'f2')?.type.id).toBe('text');
    });

    it('ajouter à la clé primaire : modifier_colonne (non nullable) puis changer_cle_primaire', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.updateField('users', 'f2', {
                primaryKey: true,
                nullable: false,
            });
        });

        expect(bodiesSent()).toEqual([
            {
                nature: 'modifier_colonne',
                id_colonne: 'f2',
                champs: { nullable: false },
            },
            { nature: 'changer_cle_primaire', ids_colonnes: ['f1', 'f2'] },
        ]);
        expect(result.current.getField('users', 'f2')).toMatchObject({
            primaryKey: true,
            nullable: false,
        });
    });

    it('refus : la colonne garde ses valeurs, toast d’erreur', async () => {
        mocks.patchTable.mockRejectedValue(
            apiError(422, { detail: 'Nom de colonne déjà pris' })
        );
        const { result } = setup();

        await act(async () => {
            await result.current.updateField('users', 'f2', { name: 'id' });
        });

        expect(result.current.getField('users', 'f2')?.name).toBe('email');
        expect(storage.updateTable).not.toHaveBeenCalled();
        expect(mocks.toast).toHaveBeenCalledTimes(1);
    });

    it('2e requête refusée : seul ce que le serveur a accepté est appliqué', async () => {
        mocks.patchTable
            .mockResolvedValueOnce(ok())
            .mockRejectedValueOnce(apiError(422));
        const { result } = setup();

        await act(async () => {
            await result.current.updateField('users', 'f2', {
                name: 'mail',
                nullable: false,
                comments: 'sera ignoré',
            });
        });

        expect(bodiesSent()).toHaveLength(2);
        const field = result.current.getField('users', 'f2');
        expect(field?.name).toBe('mail');
        expect(field?.nullable).toBe(true);
        expect(field?.comments).toBeUndefined();
    });

    it('commentaire seul : local, sans requête, avec undo', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.updateField('users', 'f2', {
                comments: 'note',
            });
        });

        expect(mocks.patchTable).not.toHaveBeenCalled();
        expect(result.current.getField('users', 'f2')?.comments).toBe('note');
        expect(addUndoAction).toHaveBeenCalledTimes(1);
    });

    it('deux changements rapides : requêtes envoyées dans l’ordre des saisies', async () => {
        const order: string[] = [];
        mocks.patchTable.mockImplementation(async (_p, _t, body) => {
            if (body.name === 'a') {
                await new Promise((r) => setTimeout(r, 20));
            }
            order.push(body.name);
            return ok();
        });
        const { result } = setup();

        await act(async () => {
            await Promise.all([
                result.current.updateField('users', 'f2', { name: 'a' }),
                result.current.updateField('users', 'f2', { name: 'b' }),
            ]);
        });

        expect(order).toEqual(['a', 'b']);
    });
});

describe('addField (CU 2.2, mode API)', () => {
    it('ajouter_colonne avec le DBField complet, puis colonne ajoutée', async () => {
        const { result } = setup();
        const field = makeField({
            id: 'newfield',
            name: 'age',
            primaryKey: false,
            unique: false,
            nullable: true,
        });

        await act(async () => {
            await result.current.addField('users', field);
        });

        expect(mocks.patchTable).toHaveBeenCalledWith(DIAGRAM_ID, 'users', {
            nature: 'ajouter_colonne',
            field,
        });
        expect(result.current.getField('users', 'newfield')).toEqual(field);
        expect(addUndoAction).not.toHaveBeenCalled();
    });

    it('refus : aucune colonne ajoutée', async () => {
        mocks.patchTable.mockRejectedValue(apiError(422));
        const { result } = setup();

        await act(async () => {
            await result.current.addField('users', makeField({ id: 'nope' }));
        });

        expect(result.current.getField('users', 'nope')).toBeNull();
        expect(mocks.toast).toHaveBeenCalledTimes(1);
    });
});

describe('removeFieldWithApi (CU 2.2)', () => {
    const accept = () => vi.fn().mockResolvedValue(true);
    const refuse = () => vi.fn().mockResolvedValue(false);

    it('colonne libre : 1 appel sans confirmation, colonne retirée, sans boîte', async () => {
        const { result } = setup();
        const confirm = accept();

        let outcome;
        await act(async () => {
            outcome = await result.current.removeFieldWithApi(
                'users',
                'f2',
                confirm
            );
        });

        expect(outcome).toBe('deleted');
        expect(mocks.patchTable).toHaveBeenCalledTimes(1);
        expect(mocks.patchTable).toHaveBeenCalledWith(
            DIAGRAM_ID,
            'users',
            { nature: 'supprimer_colonne', id_colonne: 'f2' },
            { confirmation: false }
        );
        expect(confirm).not.toHaveBeenCalled();
        expect(result.current.getField('users', 'f2')).toBeNull();
    });

    it('colonne liée : 409, confirmation avec les liens, 2e appel confirmé, liens retirés ici', async () => {
        mocks.patchTable
            .mockRejectedValueOnce(confirmationRequired())
            .mockResolvedValueOnce(ok());
        const relationship: DBRelationship = {
            id: 'rel1',
            name: 'fk_orders_users',
            sourceTableId: 'orders',
            targetTableId: 'users',
            sourceFieldId: 'o1',
            targetFieldId: 'f2',
            sourceCardinality: 'many',
            targetCardinality: 'one',
            createdAt: 1,
        };
        const { result } = setup(
            [
                makeTable(),
                makeTable({
                    id: 'orders',
                    name: 'orders',
                    fields: [makeField({ id: 'o1', name: 'user_id' })],
                }),
            ],
            [relationship]
        );
        const confirm = accept();

        let outcome;
        await act(async () => {
            outcome = await result.current.removeFieldWithApi(
                'users',
                'f2',
                confirm
            );
        });

        expect(outcome).toBe('deleted');
        expect(confirm).toHaveBeenCalledWith(
            expect.objectContaining({ id: 'users' }),
            expect.objectContaining({ id: 'f2' }),
            links
        );
        expect(mocks.patchTable.mock.calls.map((c) => c[3])).toEqual([
            { confirmation: false },
            { confirmation: true },
        ]);
        expect(result.current.getField('users', 'f2')).toBeNull();
        expect(result.current.relationships).toEqual([]);
    });

    it('confirmation refusée : un seul appel, rien n’est retiré', async () => {
        mocks.patchTable.mockRejectedValueOnce(confirmationRequired());
        const { result } = setup();

        let outcome;
        await act(async () => {
            outcome = await result.current.removeFieldWithApi(
                'users',
                'f2',
                refuse()
            );
        });

        expect(outcome).toBe('cancelled');
        expect(mocks.patchTable).toHaveBeenCalledTimes(1);
        expect(result.current.getField('users', 'f2')).not.toBeNull();
        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it.each([404, 403, 0])(
        'erreur %i au 1er appel : toast, colonne conservée',
        async (status) => {
            mocks.patchTable.mockRejectedValueOnce(apiError(status));
            const { result } = setup();
            const confirm = accept();

            let outcome;
            await act(async () => {
                outcome = await result.current.removeFieldWithApi(
                    'users',
                    'f2',
                    confirm
                );
            });

            expect(outcome).toBe('error');
            expect(confirm).not.toHaveBeenCalled();
            expect(result.current.getField('users', 'f2')).not.toBeNull();
            expect(mocks.toast).toHaveBeenCalledTimes(1);
        }
    );

    it('409 sans liste exploitable : erreur, pas de boîte', async () => {
        mocks.patchTable.mockRejectedValueOnce(
            new ApiError({
                status: 409,
                message: 'HTTP 409',
                code: 'CONFIRMATION_REQUISE',
                details: { detail: { code: 'CONFIRMATION_REQUISE' } },
            })
        );
        const { result } = setup();
        const confirm = accept();

        let outcome;
        await act(async () => {
            outcome = await result.current.removeFieldWithApi(
                'users',
                'f2',
                confirm
            );
        });

        expect(outcome).toBe('error');
        expect(confirm).not.toHaveBeenCalled();
    });

    it('échec du 2e appel : erreur, colonne conservée', async () => {
        mocks.patchTable
            .mockRejectedValueOnce(confirmationRequired())
            .mockRejectedValueOnce(apiError(404));
        const { result } = setup();

        let outcome;
        await act(async () => {
            outcome = await result.current.removeFieldWithApi(
                'users',
                'f2',
                accept()
            );
        });

        expect(outcome).toBe('error');
        expect(result.current.getField('users', 'f2')).not.toBeNull();
    });

    it('colonne inconnue : annulé, aucun appel', async () => {
        const { result } = setup();

        let outcome;
        await act(async () => {
            outcome = await result.current.removeFieldWithApi(
                'users',
                'zzz',
                accept()
            );
        });

        expect(outcome).toBe('cancelled');
        expect(mocks.patchTable).not.toHaveBeenCalled();
    });
});
