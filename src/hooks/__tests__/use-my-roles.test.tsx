import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import type * as ParticipantsModule from '@/lib/api/participants-api';

const mocks = vi.hoisted(() => ({ lister: vi.fn() }));
vi.mock('@/lib/api/participants-api', async (original) => ({
    ...(await original<typeof ParticipantsModule>()),
    listerParticipants: mocks.lister,
}));
vi.mock('@/hooks/use-auth', () => ({
    useAuth: () => ({ compte: { id: 'u1', login: 'alice' } }),
}));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({ diagramId: 'p' }),
}));

import {
    tempsReelContext,
    tempsReelInitialValue,
} from '@/context/temps-reel-context/temps-reel-context';
import type { Participant } from '@/lib/api/participants-api';
import { useMyRoles } from '../use-my-roles';

const ALICE: Participant = {
    id: 'u1',
    login: 'alice',
    estConcepteur: false,
    estRelecteur: true,
    estResponsable: false,
};
const roles = (personnes: Participant[], active = true) =>
    renderHook(() => useMyRoles(active), {
        wrapper: ({ children }: React.PropsWithChildren) => (
            <tempsReelContext.Provider
                value={{ ...tempsReelInitialValue, personnes }}
            >
                {children}
            </tempsReelContext.Provider>
        ),
    }).result;

beforeEach(() => vi.resetAllMocks());

describe('useMyRoles', () => {
    it('en ligne : les rôles du temps réel, sans requête', () => {
        expect(roles([ALICE]).current).toEqual({
            status: 'known',
            isManager: false,
            isDesigner: false,
            isReviewer: true,
        });
        expect(mocks.lister).not.toHaveBeenCalled();
    });

    it('hors ligne : la liste des participants', async () => {
        mocks.lister.mockResolvedValue([{ ...ALICE, estResponsable: true }]);
        const result = roles([]);
        expect(result.current.status).toBe('loading');
        await waitFor(() =>
            expect(result.current).toMatchObject({ isManager: true })
        );
    });

    it('liste illisible : rôles inconnus ; inactif : aucune requête', async () => {
        mocks.lister.mockRejectedValue(new Error('réseau'));
        const result = roles([]);
        await waitFor(() => expect(result.current.status).toBe('unknown'));
        mocks.lister.mockClear();
        roles([], false);
        expect(mocks.lister).not.toHaveBeenCalled();
    });
});
