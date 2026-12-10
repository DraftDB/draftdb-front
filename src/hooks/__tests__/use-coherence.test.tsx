import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type * as HttpClient from '@/lib/api/http-client';
import type * as CoherenceApi from '@/lib/api/coherence-api';
import { ApiError } from '@/lib/api/http-client';
import type { DBTable } from '@/lib/domain/db-table';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import {
    cleanTables,
    makeRelationship,
    makeTable,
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
vi.mock('i18next', () => ({
    default: { t: (key: string) => key },
}));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => mocks.state as ChartState,
}));

import { useCoherenceState as useCoherence } from '../use-coherence';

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
    erreurs: [
        {
            code: 'NOM_EN_DOUBLE',
            message: 'doublon serveur',
            id_element: 'users',
        },
    ],
    avertissements: [],
};
const emptyBody = { numero_sequence: 3, erreurs: [], avertissements: [] };

describe('useCoherence', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.isApiConfiguredMock.mockReturnValue(true);
        setState();
    });

    it("n'appelle pas le serveur tant qu'on ne le demande pas", () => {
        const { result } = renderHook(() => useCoherence());
        expect(result.current.report).toBeNull();
        expect(result.current.stale).toBe(false);
        expect(result.current.numeroSequence).toBeUndefined();
        expect(mocks.getCoherence).not.toHaveBeenCalled();
    });

    it('canVerifyOnServer suit le mode API', () => {
        mocks.isApiConfiguredMock.mockReturnValue(false);
        const { result } = renderHook(() => useCoherence());
        expect(result.current.canVerifyOnServer).toBe(false);
    });

    it('verify ne fait rien en mode local', async () => {
        mocks.isApiConfiguredMock.mockReturnValue(false);
        const { result } = renderHook(() => useCoherence());
        await act(() => result.current.verify());
        expect(mocks.getCoherence).not.toHaveBeenCalled();
        expect(result.current.report).toBeNull();
    });

    it('ne lance rien sans id de diagramme', async () => {
        setState({ diagramId: '' });
        const { result } = renderHook(() => useCoherence());
        await act(() => result.current.verify());
        expect(mocks.getCoherence).not.toHaveBeenCalled();
    });

    it("verify interroge le serveur avec l'id du diagramme et garde sa réponse telle quelle", async () => {
        mocks.getCoherence.mockResolvedValue(serverBody);
        const { result } = renderHook(() => useCoherence());
        await act(() => result.current.verify());
        expect(mocks.getCoherence).toHaveBeenCalledWith('projet-1');
        expect(result.current.report).toEqual({
            erreurs: serverBody.erreurs,
            avertissements: [],
        });
        expect(result.current.numeroSequence).toBe(7);
        expect(result.current.checkedAt).toBeInstanceOf(Date);
        expect(result.current.stale).toBe(false);
        expect(result.current.loading).toBe(false);
    });

    it('une réponse sans problème donne un rapport vide (et non null)', async () => {
        mocks.getCoherence.mockResolvedValue(emptyBody);
        const { result } = renderHook(() => useCoherence());
        await act(() => result.current.verify());
        expect(result.current.report).toEqual({
            erreurs: [],
            avertissements: [],
        });
    });

    it('loading est vrai pendant la requête', async () => {
        let resolve!: (v: unknown) => void;
        mocks.getCoherence.mockReturnValue(new Promise((r) => (resolve = r)));
        const { result } = renderHook(() => useCoherence());
        let pending!: Promise<void>;
        act(() => {
            pending = result.current.verify();
        });
        expect(result.current.loading).toBe(true);
        await act(async () => {
            resolve(serverBody);
            await pending;
        });
        expect(result.current.loading).toBe(false);
    });

    it('le résultat est marqué périmé quand le schéma change, sans être effacé', async () => {
        mocks.getCoherence.mockResolvedValue(serverBody);
        const { result, rerender } = renderHook(() => useCoherence());
        await act(() => result.current.verify());

        setState({
            tables: [
                ...cleanTables(),
                makeTable({ id: 't3', name: 'select', fields: [] }),
            ],
        });
        rerender();
        expect(result.current.stale).toBe(true);
        expect(result.current.report?.erreurs).toEqual(serverBody.erreurs);
        expect(result.current.numeroSequence).toBe(7);
    });

    it('un changement sans effet sur la cohérence (position) ne périme pas le résultat', async () => {
        mocks.getCoherence.mockResolvedValue(emptyBody);
        const { result, rerender } = renderHook(() => useCoherence());
        await act(() => result.current.verify());
        setState({
            tables: cleanTables().map((t) => ({ ...t, x: 500, y: 500 })),
        });
        rerender();
        expect(result.current.stale).toBe(false);
    });

    it('relancer la vérification après un changement remet le résultat à jour', async () => {
        mocks.getCoherence.mockResolvedValue({
            ...emptyBody,
            numero_sequence: 1,
        });
        const { result, rerender } = renderHook(() => useCoherence());
        await act(() => result.current.verify());
        setState({
            tables: [makeTable({ name: 'users2' })],
            relationships: [],
        });
        rerender();
        expect(result.current.stale).toBe(true);
        mocks.getCoherence.mockResolvedValue({
            ...emptyBody,
            numero_sequence: 2,
        });
        await act(() => result.current.verify());
        expect(result.current.stale).toBe(false);
        expect(result.current.numeroSequence).toBe(2);
    });

    it.each([
        [401, 'api_errors.coherence.unauthenticated'],
        [403, 'api_errors.coherence.forbidden'],
        [0, 'api_errors.coherence.network'],
        [500, 'api_errors.coherence.unknown'],
    ])(
        'erreur %s : toast destructif, aucun résultat inventé',
        async (status, key) => {
            mocks.getCoherence.mockRejectedValue(
                new ApiError({ status, message: 'x' })
            );
            const { result } = renderHook(() => useCoherence());
            await act(() => result.current.verify());
            expect(mocks.toast).toHaveBeenCalledWith({
                variant: 'destructive',
                title: 'api_errors.coherence.title',
                description: key,
            });
            expect(result.current.report).toBeNull();
            expect(result.current.loading).toBe(false);
        }
    );

    it('une réponse inattendue est une erreur, pas « aucun problème »', async () => {
        mocks.getCoherence.mockResolvedValue({ foo: 'bar' });
        const { result } = renderHook(() => useCoherence());
        await act(() => result.current.verify());
        expect(result.current.report).toBeNull();
        expect(mocks.toast).toHaveBeenCalledWith(
            expect.objectContaining({
                variant: 'destructive',
                description: 'api_errors.coherence.unknown',
            })
        );
    });

    it('une erreur garde le dernier résultat obtenu', async () => {
        mocks.getCoherence.mockResolvedValueOnce(serverBody);
        const { result } = renderHook(() => useCoherence());
        await act(() => result.current.verify());
        mocks.getCoherence.mockRejectedValueOnce(
            new ApiError({ status: 0, message: 'x' })
        );
        await act(() => result.current.verify());
        expect(result.current.report?.erreurs).toEqual(serverBody.erreurs);
    });

    it('changer de diagramme écarte le résultat', async () => {
        mocks.getCoherence.mockResolvedValue(serverBody);
        const { result, rerender } = renderHook(() => useCoherence());
        await act(() => result.current.verify());
        setState({ diagramId: 'projet-2' });
        rerender();
        await waitFor(() => expect(result.current.report).toBeNull());
        expect(result.current.stale).toBe(false);
        expect(result.current.numeroSequence).toBeUndefined();
    });

    it("revenir sur le diagramme d'origine ne ressuscite pas l'ancien résultat", async () => {
        mocks.getCoherence.mockResolvedValue(serverBody);
        const { result, rerender } = renderHook(() => useCoherence());
        await act(() => result.current.verify());
        setState({ diagramId: 'projet-2' });
        rerender();
        setState({ diagramId: 'projet-1' });
        rerender();
        expect(result.current.report).toBeNull();
    });

    it('une réponse arrivée après un changement de diagramme est ignorée', async () => {
        let resolve!: (v: unknown) => void;
        mocks.getCoherence.mockReturnValue(new Promise((r) => (resolve = r)));
        const { result, rerender } = renderHook(() => useCoherence());
        let pending!: Promise<void>;
        act(() => {
            pending = result.current.verify();
        });
        setState({ diagramId: 'projet-2' });
        rerender();
        await act(async () => {
            resolve(serverBody);
            await pending;
        });
        expect(result.current.report).toBeNull();
        expect(result.current.loading).toBe(false);
    });

    it('seule la dernière vérification compte (réponses dans le désordre)', async () => {
        const resolvers: Array<(v: unknown) => void> = [];
        mocks.getCoherence.mockImplementation(
            () => new Promise((r) => resolvers.push(r))
        );
        const { result } = renderHook(() => useCoherence());
        let first!: Promise<void>;
        let second!: Promise<void>;
        act(() => {
            first = result.current.verify();
            second = result.current.verify();
        });
        await act(async () => {
            resolvers[1]({ ...emptyBody, numero_sequence: 2 });
            await second;
            resolvers[0]({ ...emptyBody, numero_sequence: 1 });
            await first;
        });
        expect(result.current.numeroSequence).toBe(2);
    });
});
