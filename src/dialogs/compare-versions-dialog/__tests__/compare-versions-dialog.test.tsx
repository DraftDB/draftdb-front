import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import type * as HistoryModule from '@/lib/api/version-history';

const mocks = vi.hoisted(() => ({
    listVersions: vi.fn(),
    fetchVersion: vi.fn(),
}));
vi.mock('@/lib/api/version-history', async (original) => ({
    ...(await original<typeof HistoryModule>()),
    listVersions: mocks.listVersions,
    fetchVersion: mocks.fetchVersion,
}));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({ diagramId: 'p' }),
}));
vi.mock('@/hooks/use-dialog', () => ({ useDialog: () => ({}) }));
vi.mock('../readonly-diagram', () => ({ ReadonlyDiagram: () => null }));
vi.mock('react-i18next', () => {
    const t = (key: string) => key;
    const i18n = { language: 'fr' };
    return { useTranslation: () => ({ t, i18n }) };
});

import { CompareVersionsDialog } from '../compare-versions-dialog';

beforeEach(() => {
    vi.resetAllMocks();
    mocks.listVersions.mockResolvedValue([]);
    mocks.fetchVersion.mockReturnValue(new Promise(() => {}));
});

describe('CompareVersionsDialog', () => {
    it('ouverte avec deux versions : la comparaison part aussitôt', async () => {
        const initial = { first: 'v1', second: 'v2' };
        render(
            <CompareVersionsDialog dialog={{ open: true }} initial={initial} />
        );
        await waitFor(() =>
            expect(mocks.fetchVersion.mock.calls.map(([, id]) => id)).toEqual([
                'v1',
                'v2',
            ])
        );
    });

    it('ouverte par le menu : rien ne part avant le choix', async () => {
        render(<CompareVersionsDialog dialog={{ open: true }} />);
        await waitFor(() => expect(mocks.listVersions).toHaveBeenCalled());
        expect(mocks.fetchVersion).not.toHaveBeenCalled();
    });
});
