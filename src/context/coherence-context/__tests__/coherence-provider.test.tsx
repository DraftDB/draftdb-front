import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import type * as HttpClient from '@/lib/api/http-client';
import type * as CoherenceApi from '@/lib/api/coherence-api';
import type { DBTable } from '@/lib/domain/db-table';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import {
    cleanTables,
    makeRelationship,
} from '@/lib/coherence/__tests__/fixtures';

interface ChartState {
    tables: DBTable[];
    relationships: DBRelationship[];
    diagramId: string;
}

const mocks = vi.hoisted(() => ({
    isApiConfiguredMock: vi.fn(() => true),
    getCoherence: vi.fn(),
    toast: vi.fn(),
    state: {} as unknown,
}));

vi.mock('@/lib/api/http-client', async (importOriginal) => ({
    ...(await importOriginal<typeof HttpClient>()),
    isApiConfigured: mocks.isApiConfiguredMock,
}));
vi.mock('@/lib/api/coherence-api', async (importOriginal) => ({
    ...(await importOriginal<typeof CoherenceApi>()),
    getCoherence: mocks.getCoherence,
}));
vi.mock('@/components/toast/use-toast', () => ({ toast: mocks.toast }));
vi.mock('i18next', () => ({ default: { t: (key: string) => key } }));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => mocks.state as ChartState,
}));

import { useCoherence, type UseCoherence } from '@/hooks/use-coherence';
import { CoherenceProvider } from '../coherence-provider';

const setState = (overrides: Partial<ChartState> = {}) => {
    mocks.state = {
        tables: cleanTables(),
        relationships: [makeRelationship()],
        diagramId: 'projet-1',
        ...overrides,
    } satisfies ChartState;
};

const serverBody = {
    numero_sequence: 7,
    erreurs: [{ code: 'NOM_EN_DOUBLE', message: 'doublon', id_element: 'x' }],
    avertissements: [],
};

/** Simule le panneau « Vérifier » : il lit l'état et l'expose au test. */
let latest: UseCoherence | null = null;
const Panel: React.FC = () => {
    latest = useCoherence();
    return <div data-testid="panel" />;
};

const Editor: React.FC<{ panelOpen: boolean }> = ({ panelOpen }) => (
    <CoherenceProvider>{panelOpen ? <Panel /> : null}</CoherenceProvider>
);

describe('CoherenceProvider (CU 2.5)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.isApiConfiguredMock.mockReturnValue(true);
        mocks.getCoherence.mockResolvedValue(serverBody);
        latest = null;
        setState();
    });

    it('garde le résultat quand le panneau est fermé puis rouvert', async () => {
        const { rerender } = render(<Editor panelOpen />);
        await act(async () => {
            await latest!.verify();
        });
        expect(latest!.report?.erreurs).toHaveLength(1);

        // Changement d'onglet : le panneau est démonté…
        rerender(<Editor panelOpen={false} />);
        expect(screen.queryByTestId('panel')).toBeNull();

        // … puis remonté : le résultat est toujours là, sans nouvel appel.
        latest = null;
        rerender(<Editor panelOpen />);
        expect(latest!.report?.erreurs).toHaveLength(1);
        expect(latest!.numeroSequence).toBe(7);
        expect(latest!.stale).toBe(false);
        expect(mocks.getCoherence).toHaveBeenCalledTimes(1);
    });

    it('marque le résultat périmé si le schéma change pendant que le panneau est fermé', async () => {
        const { rerender } = render(<Editor panelOpen />);
        await act(async () => {
            await latest!.verify();
        });

        rerender(<Editor panelOpen={false} />);
        const [first, ...rest] = cleanTables();
        setState({ tables: [{ ...first, name: 'renommee' }, ...rest] });
        rerender(<Editor panelOpen />);

        expect(latest!.report?.erreurs).toHaveLength(1);
        expect(latest!.stale).toBe(true);
    });

    it('useCoherence hors du provider lève une erreur explicite', () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        expect(() => renderHook(() => useCoherence())).toThrow(
            'useCoherence must be used within a CoherenceProvider'
        );
    });
});
