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

const toastCalls = () => mocks.toast.mock.calls.map((call) => call[0]);

describe('erreurs d’accès (CU 2.2, mode API)', () => {
    it.each([
        [401, 'api_errors.table_update.unauthenticated'],
        [403, 'api_errors.table_update.forbidden'],
    ])(
        'updateTable : %i affiche le message dédié, rien n’est modifié',
        async (status, key) => {
            mocks.patchTable.mockRejectedValue(apiError(status));
            const { result } = setup();

            await act(async () => {
                await result.current.updateTable('users', { name: 'clients' });
            });

            expect(toastCalls()).toEqual([
                {
                    variant: 'destructive',
                    title: 'api_errors.table_update.title',
                    description: key,
                },
            ]);
            expect(result.current.getTable('users')?.name).toBe('users');
        }
    );

    it('addField : 404 (table supprimée par un autre concepteur) affiche « introuvable »', async () => {
        mocks.patchTable.mockRejectedValue(apiError(404));
        const { result } = setup();

        await act(async () => {
            await result.current.addField('users', makeField({ id: 'zz' }));
        });

        expect(toastCalls()[0].description).toBe(
            'api_errors.table_update.not_found'
        );
        expect(result.current.getField('users', 'zz')).toBeNull();
    });

    it('erreur réseau (statut 0) : message dédié, rien n’est modifié', async () => {
        mocks.patchTable.mockRejectedValue(apiError(0));
        const { result } = setup();

        await act(async () => {
            await result.current.updateField('users', 'f2', { name: 'mail' });
        });

        expect(toastCalls()[0].description).toBe(
            'api_errors.table_update.network'
        );
        expect(result.current.getField('users', 'f2')?.name).toBe('email');
    });
});

describe('avertissements du serveur (EX-05)', () => {
    const warning = (code: string, message: string, id_element?: string) => ({
        code,
        message,
        ...(id_element ? { id_element } : {}),
    });

    it('deux avertissements différents : un toast chacun', async () => {
        mocks.patchTable.mockResolvedValue(
            ok({
                avertissements: [
                    warning('TABLE_SANS_CLE_PRIMAIRE', 'sans clé', 'users'),
                    warning('NOM_RESERVE', 'mot réservé', 'f2'),
                ],
            })
        );
        const { result } = setup();

        await act(async () => {
            await result.current.updateField('users', 'f2', { name: 'user' });
        });

        expect(toastCalls().map((t) => t.description)).toEqual([
            'sans clé',
            'mot réservé',
        ]);
        expect(
            toastCalls().every(
                (t) => t.title === 'api_errors.table_update.warnings_title'
            )
        ).toBe(true);
    });

    it('le même avertissement renvoyé par plusieurs requêtes n’est affiché qu’une fois', async () => {
        const same = warning('NOM_RESERVE', 'mot réservé', 'f2');
        mocks.patchTable.mockResolvedValue(ok({ avertissements: [same] }));
        const { result } = setup();

        await act(async () => {
            await result.current.updateField('users', 'f2', {
                name: 'user',
                nullable: false,
            });
        });

        expect(mocks.patchTable).toHaveBeenCalledTimes(2);
        expect(toastCalls()).toHaveLength(1);
    });

    it('sans liste « avertissements », l’avertissement unique est utilisé', async () => {
        mocks.patchTable.mockResolvedValue({
            table: makeTable(),
            numero_sequence: 3,
            avertissement: warning('TABLE_SANS_CLE_PRIMAIRE', 'ancien format'),
        });
        const { result } = setup();

        await act(async () => {
            await result.current.updateTable('users', { name: 'clients' });
        });

        expect(toastCalls().map((t) => t.description)).toEqual([
            'ancien format',
        ]);
    });

    it('aucun avertissement : aucun toast', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.updateTable('users', { name: 'clients' });
        });

        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it('un avertissement sur la requête qui réussit s’affiche même si la suivante est refusée', async () => {
        mocks.patchTable
            .mockResolvedValueOnce(
                ok({ avertissements: [warning('NOM_RESERVE', 'mot réservé')] })
            )
            .mockRejectedValueOnce(apiError(422));
        const { result } = setup();

        await act(async () => {
            await result.current.updateField('users', 'f2', {
                name: 'user',
                nullable: false,
            });
        });

        const descriptions = toastCalls().map((t) => t.description);
        expect(descriptions).toContain('mot réservé');
        expect(descriptions).toContain('api_errors.table_update.validation');
    });
});

describe('ordre et enchaînement des requêtes', () => {
    it('un refus de la 1re requête arrête les suivantes (nom refusé : rien d’autre n’est envoyé)', async () => {
        mocks.patchTable.mockRejectedValueOnce(apiError(422));
        const { result } = setup();

        await act(async () => {
            await result.current.updateField('users', 'f2', {
                name: 'id',
                nullable: false,
                primaryKey: true,
            });
        });

        expect(bodiesSent()).toEqual([
            { nature: 'renommer_colonne', id_colonne: 'f2', name: 'id' },
        ]);
        expect(result.current.getField('users', 'f2')).toMatchObject({
            name: 'email',
            nullable: true,
            primaryKey: false,
        });
    });

    it('retirer la clé primaire : changer_cle_primaire avant modifier_colonne', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.updateField('users', 'f1', {
                primaryKey: false,
                nullable: true,
            });
        });

        expect(bodiesSent().map((b) => b.nature)).toEqual([
            'changer_cle_primaire',
            'modifier_colonne',
        ]);
        expect(bodiesSent()[0].ids_colonnes).toEqual([]);
    });

    it('un échec n’empêche pas la modification suivante d’être envoyée', async () => {
        mocks.patchTable
            .mockRejectedValueOnce(apiError(422))
            .mockResolvedValueOnce(ok());
        const { result } = setup();

        await act(async () => {
            await result.current.updateField('users', 'f2', { name: 'id' });
        });
        await act(async () => {
            await result.current.updateField('users', 'f2', { name: 'mail' });
        });

        expect(bodiesSent().map((b) => b.name)).toEqual(['id', 'mail']);
        expect(result.current.getField('users', 'f2')?.name).toBe('mail');
    });

    it('les requêtes de deux colonnes différentes partent aussi dans l’ordre des appels', async () => {
        const order: string[] = [];
        mocks.patchTable.mockImplementation(async (_p, _t, body) => {
            if (body.id_colonne === 'f1') {
                await new Promise((r) => setTimeout(r, 20));
            }
            order.push(body.id_colonne);
            return ok();
        });
        const { result } = setup();

        await act(async () => {
            await Promise.all([
                result.current.updateField('users', 'f1', { name: 'ident' }),
                result.current.updateField('users', 'f2', { name: 'mail' }),
            ]);
        });

        expect(order).toEqual(['f1', 'f2']);
    });
});

describe('cas sans requête', () => {
    it('updateTable sur une table inconnue : aucune requête', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.updateTable('absente', { name: 'x' });
        });

        expect(mocks.patchTable).not.toHaveBeenCalled();
    });

    it('updateField sur une colonne inconnue : aucune requête', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.updateField('users', 'absente', {
                name: 'x',
            });
        });

        expect(mocks.patchTable).not.toHaveBeenCalled();
    });

    it('nom inchangé après retrait des espaces : aucune requête', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.updateTable('users', { name: ' users ' });
        });

        expect(mocks.patchTable).not.toHaveBeenCalled();
    });

    it('le nom est envoyé sans espaces autour et appliqué tel quel ici', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.updateTable('users', { name: '  clients ' });
        });

        expect(bodiesSent()).toEqual([
            { nature: 'renommer_table', name: 'clients' },
        ]);
        expect(result.current.getTable('users')?.name).toBe('clients');
    });

    it('mode local : addField, updateField et removeField ne font aucune requête et gardent l’undo', async () => {
        mocks.isApiConfiguredMock.mockReturnValue(false);
        const { result } = setup();

        await act(async () => {
            await result.current.addField(
                'users',
                makeField({ id: 'n1', name: 'age' })
            );
        });
        await act(async () => {
            await result.current.updateField('users', 'f2', { name: 'mail' });
        });
        await act(async () => {
            await result.current.removeField('users', 'n1');
        });

        expect(mocks.patchTable).not.toHaveBeenCalled();
        expect(addUndoAction).toHaveBeenCalledTimes(3);
    });

    it('removeField (bas niveau, utilisé par l’undo) reste local même en mode API', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.removeField('users', 'f2');
        });

        expect(mocks.patchTable).not.toHaveBeenCalled();
        expect(result.current.getField('users', 'f2')).toBeNull();
    });

    it('x, y, couleur ou commentaire d’une colonne : aucune requête', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.updateTable('users', { x: 3, y: 4 });
            await result.current.updateField('users', 'f2', { comments: 'c' });
        });

        expect(mocks.patchTable).not.toHaveBeenCalled();
    });
});

describe('removeFieldWithApi : cas particuliers', () => {
    const accept = () => vi.fn().mockResolvedValue(true);

    it('un second appel pendant la confirmation est ignoré (double clic)', async () => {
        mocks.patchTable.mockRejectedValueOnce(confirmationRequired());
        const { result } = setup();
        let answer: (value: boolean) => void = () => {};
        const waiting = vi.fn(
            () => new Promise<boolean>((resolve) => (answer = resolve))
        );

        let first!: Promise<string>;
        let second = '';
        await act(async () => {
            first = result.current.removeFieldWithApi('users', 'f2', waiting);
            await vi.waitFor(() => expect(waiting).toHaveBeenCalled());
            second = await result.current.removeFieldWithApi(
                'users',
                'f2',
                accept()
            );
            answer(false);
            await first;
        });

        expect(second).toBe('cancelled');
        expect(mocks.patchTable).toHaveBeenCalledTimes(1);
    });

    it('une suppression peut être refaite après un refus de confirmation', async () => {
        mocks.patchTable
            .mockRejectedValueOnce(confirmationRequired())
            .mockResolvedValueOnce(ok());
        const { result } = setup();

        await act(async () => {
            await result.current.removeFieldWithApi(
                'users',
                'f2',
                vi.fn().mockResolvedValue(false)
            );
        });
        expect(result.current.getField('users', 'f2')).not.toBeNull();

        let outcome;
        await act(async () => {
            outcome = await result.current.removeFieldWithApi(
                'users',
                'f2',
                accept()
            );
        });
        expect(outcome).toBe('deleted');
    });

    it('les index (hors clé primaire) qui contiennent la colonne disparaissent avec elle', async () => {
        const table = makeTable({
            indexes: [
                {
                    id: 'pk',
                    name: 'users_pkey',
                    unique: true,
                    isPrimaryKey: true,
                    fieldIds: ['f1'],
                    createdAt: 1,
                },
                {
                    id: 'ix_email',
                    name: 'idx_email',
                    unique: false,
                    fieldIds: ['f2'],
                    createdAt: 1,
                },
                {
                    id: 'ix_multi',
                    name: 'idx_multi',
                    unique: false,
                    fieldIds: ['f1', 'f2'],
                    createdAt: 1,
                },
            ],
        });
        const { result } = setup([table]);

        await act(async () => {
            await result.current.removeFieldWithApi('users', 'f2', accept());
        });

        expect(
            result.current.getTable('users')?.indexes.map((i) => i.id)
        ).toEqual(['pk']);
    });

    it('seules les relations qui touchent la colonne sont retirées', async () => {
        const relation = (
            id: string,
            sourceFieldId: string,
            targetFieldId: string
        ) =>
            ({
                id,
                name: id,
                sourceTableId: 'orders',
                targetTableId: 'users',
                sourceFieldId,
                targetFieldId,
                sourceCardinality: 'many',
                targetCardinality: 'one',
                createdAt: 1,
            }) as DBRelationship;
        const { result } = setup(
            [
                makeTable(),
                makeTable({
                    id: 'orders',
                    name: 'orders',
                    fields: [
                        makeField({ id: 'o1', name: 'a' }),
                        makeField({ id: 'o2', name: 'b' }),
                    ],
                }),
            ],
            [
                relation('r_cible', 'o1', 'f2'), // cible : f2
                relation('r_autre', 'o2', 'f1'), // ne touche pas f2
            ]
        );

        await act(async () => {
            await result.current.removeFieldWithApi('users', 'f2', accept());
        });

        expect(result.current.relationships.map((r) => r.id)).toEqual([
            'r_autre',
        ]);
    });

    it('aucun undo n’est enregistré pour une suppression acceptée par le serveur', async () => {
        const { result } = setup();

        await act(async () => {
            await result.current.removeFieldWithApi('users', 'f2', accept());
        });

        expect(addUndoAction).not.toHaveBeenCalled();
    });

    it('un avertissement renvoyé par la suppression est affiché', async () => {
        mocks.patchTable.mockResolvedValue(
            ok({
                avertissements: [
                    {
                        code: 'TABLE_SANS_CLE_PRIMAIRE',
                        message: 'sans clé primaire',
                    },
                ],
            })
        );
        const { result } = setup();

        await act(async () => {
            await result.current.removeFieldWithApi('users', 'f1', accept());
        });

        expect(toastCalls().map((t) => t.description)).toEqual([
            'sans clé primaire',
        ]);
    });
});
