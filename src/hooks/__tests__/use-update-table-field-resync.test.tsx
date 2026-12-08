import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { DBField } from '@/lib/domain/db-field';
import type { DBTable } from '@/lib/domain/db-table';
import { DatabaseType } from '@/lib/domain/database-type';

const mocks = vi.hoisted(() => ({
    updateField: vi.fn(),
    updateTable: vi.fn(),
}));

vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({
        databaseType: DatabaseType.GENERIC,
        customTypes: [],
        updateField: mocks.updateField,
        updateTable: mocks.updateTable,
        removeField: vi.fn(),
        removeFieldWithApi: vi.fn(),
        getTable: vi.fn(),
    }),
}));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

import { alertContext } from '@/context/alert-context/alert-context';
import { useUpdateTableField } from '../use-update-table-field';
import { useUpdateTable } from '../use-update-table';

const Wrapper: React.FC<React.PropsWithChildren> = ({ children }) => (
    <alertContext.Provider value={{ showAlert: vi.fn(), closeAlert: vi.fn() }}>
        {children}
    </alertContext.Provider>
);

const field: DBField = {
    id: 'f2',
    name: 'email',
    type: { id: 'varchar', name: 'varchar' },
    primaryKey: false,
    unique: false,
    nullable: true,
    createdAt: 1,
};
const table = {
    id: 'users',
    name: 'users',
    fields: [field],
    indexes: [],
} as unknown as DBTable;

/** Laisse passer le debounce, puis les promesses et le setTimeout(0) du resync. */
const settle = async (ms: number) => {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
    });
};

beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    // Le serveur refuse : la colonne et la table ne changent pas (props identiques).
    mocks.updateField.mockResolvedValue(undefined);
    mocks.updateTable.mockResolvedValue(undefined);
});
afterEach(() => {
    vi.useRealTimers();
});

describe('saisies locales après un changement refusé par le serveur', () => {
    it('le nom de colonne refusé revient au nom enregistré', async () => {
        const { result } = renderHook(() => useUpdateTableField(table, field), {
            wrapper: Wrapper,
        });

        act(() => result.current.handleNameChange('ID'));
        expect(result.current.fieldName).toBe('ID');

        await settle(400);

        expect(mocks.updateField).toHaveBeenCalledWith('users', 'f2', {
            name: 'ID',
        });
        expect(result.current.fieldName).toBe('email');
    });

    it('une nouvelle saisie faite pendant l’attente n’est pas écrasée', async () => {
        let release: () => void = () => {};
        mocks.updateField.mockImplementationOnce(
            () => new Promise<void>((resolve) => (release = resolve))
        );
        const { result } = renderHook(() => useUpdateTableField(table, field), {
            wrapper: Wrapper,
        });

        act(() => result.current.handleNameChange('ID'));
        await settle(400); // requête partie, réponse pas encore reçue
        act(() => result.current.handleNameChange('mail'));
        release();
        await settle(0);

        expect(result.current.fieldName).toBe('mail');
    });

    it('la bascule « non nullable » refusée revient à l’état enregistré', async () => {
        const { result } = renderHook(() => useUpdateTableField(table, field), {
            wrapper: Wrapper,
        });

        act(() => result.current.handleNullableToggle(false));
        expect(result.current.nullable).toBe(false);

        await settle(200);

        expect(result.current.nullable).toBe(true);
    });

    it('la bascule « clé primaire » refusée revient à l’état enregistré', async () => {
        const { result } = renderHook(() => useUpdateTableField(table, field), {
            wrapper: Wrapper,
        });

        act(() => result.current.handlePrimaryKeyToggle(true));
        expect(result.current.primaryKey).toBe(true);

        await settle(200);

        expect(result.current.primaryKey).toBe(false);
        expect(result.current.nullable).toBe(true);
    });

    it('le nom de table refusé revient au nom enregistré', async () => {
        const { result } = renderHook(() => useUpdateTable(table));

        act(() => result.current.handleTableNameChange('commandes'));
        expect(result.current.tableName).toBe('commandes');

        await settle(1100);

        expect(mocks.updateTable).toHaveBeenCalledWith('users', {
            name: 'commandes',
        });
        expect(result.current.tableName).toBe('users');
    });
});
