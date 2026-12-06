import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type * as HttpClient from '@/lib/api/http-client';
import type { DBTable } from '@/lib/domain/db-table';
import type { DBField } from '@/lib/domain/db-field';
import type { TableLinks } from '@/lib/api/tables-api';
import type { TableLinksListProps } from '@/dialogs/base-alert-dialog/table-links-list';

const mocks = vi.hoisted(() => ({
    isApiConfiguredMock: vi.fn(() => false),
    removeField: vi.fn(),
    removeFieldWithApi: vi.fn(),
    getTable: vi.fn(),
    showAlert: vi.fn(),
}));

vi.mock('@/lib/api/http-client', async (importOriginal) => ({
    ...(await importOriginal<typeof HttpClient>()),
    isApiConfigured: mocks.isApiConfiguredMock,
}));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({
        removeField: mocks.removeField,
        removeFieldWithApi: mocks.removeFieldWithApi,
        getTable: mocks.getTable,
    }),
}));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, options?: { name?: string }) =>
            options?.name ? `${key}:${options.name}` : key,
    }),
}));

import { alertContext } from '@/context/alert-context/alert-context';
import { useRemoveField } from '../use-remove-field';

const Wrapper: React.FC<React.PropsWithChildren> = ({ children }) => (
    <alertContext.Provider
        value={{ showAlert: mocks.showAlert, closeAlert: vi.fn() }}
    >
        {children}
    </alertContext.Provider>
);

const links: TableLinks = {
    cles_etrangeres: [],
    index: [{ id: 'i1', name: 'idx_email' }],
};
const table = { id: 'users', name: 'users' } as DBTable;
const field = { id: 'f2', name: 'email' } as DBField;

/** Simule le provider : appelle confirm(table, field, links). */
const delegateToConfirm = () => {
    let answer: Promise<boolean> | undefined;
    mocks.removeFieldWithApi.mockImplementation(
        async (
            _t: string,
            _f: string,
            confirm: (t: DBTable, f: DBField, l: TableLinks) => Promise<boolean>
        ) => {
            answer = confirm(table, field, links);
            return (await answer) ? 'deleted' : 'cancelled';
        }
    );
    return () => answer!;
};

const alertParams = () => mocks.showAlert.mock.calls[0][0];
const setup = () => renderHook(() => useRemoveField(), { wrapper: Wrapper });

describe('useRemoveField', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.isApiConfiguredMock.mockReturnValue(false);
        mocks.removeField.mockResolvedValue(undefined);
        mocks.getTable.mockImplementation((id: string) =>
            id === 'users' ? { id, name: 'users' } : null
        );
    });

    it('mode local : removeField d’origine (undo conservé), ni API ni boîte', async () => {
        const { result } = setup();

        const outcome = await result.current('users', 'f2');

        expect(outcome).toBe('deleted');
        expect(mocks.removeField).toHaveBeenCalledWith('users', 'f2');
        expect(mocks.removeFieldWithApi).not.toHaveBeenCalled();
        expect(mocks.showAlert).not.toHaveBeenCalled();
    });

    describe('mode API', () => {
        beforeEach(() => {
            mocks.isApiConfiguredMock.mockReturnValue(true);
        });

        it.each(['deleted', 'cancelled', 'error'] as const)(
            'délègue à removeFieldWithApi et propage %s ; removeField non appelé',
            async (outcome) => {
                mocks.removeFieldWithApi.mockResolvedValue(outcome);
                const { result } = setup();

                await expect(result.current('users', 'f2')).resolves.toBe(
                    outcome
                );
                expect(mocks.removeFieldWithApi).toHaveBeenCalledWith(
                    'users',
                    'f2',
                    expect.any(Function)
                );
                expect(mocks.removeField).not.toHaveBeenCalled();
            }
        );

        it('la boîte nomme la colonne et liste les liens du 409', async () => {
            const getAnswer = delegateToConfirm();
            const { result } = setup();

            const pending = result.current('users', 'f2');
            await vi.waitFor(() => expect(mocks.showAlert).toHaveBeenCalled());

            const params = alertParams();
            expect(params.title).toBe(
                'api_errors.table_update.confirm_title:email'
            );
            expect(params.actionLabel).toBe(
                'api_errors.table_update.confirm_action'
            );
            const content =
                params.content as React.ReactElement<TableLinksListProps>;
            expect(content.props.links).toEqual(links);
            expect(content.props.getTableName?.('users')).toBe('users');

            act(() => params.onAction());
            await expect(getAnswer()).resolves.toBe(true);
            await expect(pending).resolves.toBe('deleted');
        });

        it('fermer la boîte sans confirmer : refus', async () => {
            const getAnswer = delegateToConfirm();
            const { result } = setup();

            const pending = result.current('users', 'f2');
            await vi.waitFor(() => expect(mocks.showAlert).toHaveBeenCalled());

            act(() => alertParams().onClose());
            await expect(getAnswer()).resolves.toBe(false);
            await expect(pending).resolves.toBe('cancelled');
        });

        it('la première réponse l’emporte (confirmer puis fermer)', async () => {
            const getAnswer = delegateToConfirm();
            const { result } = setup();

            const pending = result.current('users', 'f2');
            await vi.waitFor(() => expect(mocks.showAlert).toHaveBeenCalled());

            act(() => {
                alertParams().onAction();
                alertParams().onClose();
            });
            await expect(getAnswer()).resolves.toBe(true);
            await expect(pending).resolves.toBe('deleted');
        });
    });
});
