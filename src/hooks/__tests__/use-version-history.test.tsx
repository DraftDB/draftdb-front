import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ lister: vi.fn() }));
vi.mock('@/lib/api/version-history', () => ({
    listVersions: mocks.lister,
    fetchVersion: vi.fn(),
}));

import { useVersionHistory } from '../use-version-history';

const rendre = () =>
    renderHook(
        ({ projet, revision }) => useVersionHistory(projet, true, revision),
        { initialProps: { projet: 'p1', revision: 0 } }
    );
const ids = (list: ReturnType<typeof useVersionHistory>['list']) =>
    list.status === 'ready' ? list.versions.map(({ id }) => id) : list.status;

beforeEach(() => {
    mocks.lister.mockReset();
    mocks.lister.mockResolvedValue([{ id: 'v1' }]);
});

describe('useVersionHistory : relecture en direct', () => {
    it('garde la liste affichée pendant la relecture, puis la remplace', async () => {
        const { result, rerender } = rendre();
        await waitFor(() => expect(ids(result.current.list)).toEqual(['v1']));
        mocks.lister.mockResolvedValue([{ id: 'v2' }]);
        rerender({ projet: 'p1', revision: 1 });
        expect(ids(result.current.list)).toEqual(['v1']);
        await waitFor(() => expect(ids(result.current.list)).toEqual(['v2']));
    });

    it('relecture en échec : la liste affichée reste', async () => {
        const { result } = rendre();
        await waitFor(() => expect(ids(result.current.list)).toEqual(['v1']));
        mocks.lister.mockRejectedValue(new Error('réseau'));
        await act(async () => result.current.refresh());
        expect(mocks.lister).toHaveBeenCalledTimes(2);
        expect(ids(result.current.list)).toEqual(['v1']);
    });

    it("autre projet : la liste de l'ancien disparaît aussitôt", async () => {
        const { result, rerender } = rendre();
        await waitFor(() => expect(ids(result.current.list)).toEqual(['v1']));
        rerender({ projet: 'p2', revision: 1 });
        expect(ids(result.current.list)).toBe('loading');
        await waitFor(() => expect(ids(result.current.list)).toEqual(['v1']));
    });
});
