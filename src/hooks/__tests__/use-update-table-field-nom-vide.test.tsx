import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { DBField } from '@/lib/domain/db-field';
import type { DBTable } from '@/lib/domain/db-table';
import { DatabaseType } from '@/lib/domain/database-type';

const mocks = vi.hoisted(() => ({
    updateField: vi.fn(),
    toast: vi.fn(),
}));

vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({
        databaseType: DatabaseType.GENERIC,
        customTypes: [],
        updateField: mocks.updateField,
        removeField: vi.fn(),
        removeFieldWithApi: vi.fn(),
        getTable: vi.fn(),
    }),
}));
vi.mock('@/components/toast/use-toast', () => ({ toast: mocks.toast }));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

import { alertContext } from '@/context/alert-context/alert-context';
import { useUpdateTableField } from '../use-update-table-field';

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

const settle = async (ms: number) => {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
    });
};

beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    mocks.updateField.mockResolvedValue(undefined);
});
afterEach(() => {
    vi.useRealTimers();
});

describe('nom de colonne momentanément vide pendant la saisie', () => {
    it('un nom vide n’est pas envoyé et reste dans le champ', async () => {
        const { result } = renderHook(() => useUpdateTableField(table, field), {
            wrapper: Wrapper,
        });

        act(() => result.current.handleNameChange(''));
        await settle(1000);

        expect(mocks.updateField).not.toHaveBeenCalled();
        expect(mocks.toast).not.toHaveBeenCalled();
        expect(result.current.fieldName).toBe('');
    });

    it('effacer puis retaper un nom n’envoie que le nouveau nom', async () => {
        const { result } = renderHook(() => useUpdateTableField(table, field), {
            wrapper: Wrapper,
        });

        act(() => result.current.handleNameChange('emai'));
        act(() => result.current.handleNameChange(''));
        await settle(1000);
        act(() => result.current.handleNameChange('c'));
        act(() => result.current.handleNameChange('courriel'));
        await settle(400);

        expect(mocks.updateField).toHaveBeenCalledTimes(1);
        expect(mocks.updateField).toHaveBeenCalledWith('users', 'f2', {
            name: 'courriel',
        });
        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it('un nom laissé vide à la fin de la saisie revient au nom enregistré, avec un message', async () => {
        const { result } = renderHook(() => useUpdateTableField(table, field), {
            wrapper: Wrapper,
        });

        act(() => result.current.handleNameChange('  '));
        await settle(400);
        act(() => result.current.handleNameCommit());

        expect(mocks.updateField).not.toHaveBeenCalled();
        expect(result.current.fieldName).toBe('email');
        expect(mocks.toast).toHaveBeenCalledWith(
            expect.objectContaining({
                variant: 'destructive',
                title: 'side_panel.tables_section.table.field_name_empty',
            })
        );
    });

    it('la fin de saisie d’un nom non vide ne change rien', async () => {
        const { result } = renderHook(() => useUpdateTableField(table, field), {
            wrapper: Wrapper,
        });

        act(() => result.current.handleNameChange('mail'));
        act(() => result.current.handleNameCommit());

        expect(result.current.fieldName).toBe('mail');
        expect(mocks.toast).not.toHaveBeenCalled();
    });
});
