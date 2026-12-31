import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type * as HistoryModule from '@/lib/api/version-history';

const mocks = vi.hoisted(() => ({
    listVersions: vi.fn(),
    openDecideVersionDialog: vi.fn(),
}));
vi.mock('@/lib/api/version-history', async (original) => ({
    ...(await original<typeof HistoryModule>()),
    listVersions: mocks.listVersions,
}));
vi.mock('@/hooks/use-auth', () => ({
    useAuth: () => ({ compte: { id: 'u1', login: 'alice' } }),
}));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({ diagramId: 'p' }),
}));
vi.mock('@/hooks/use-dialog', () => ({ useDialog: () => mocks }));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        i18n: { language: 'fr' },
        t: (key: string, valeurs?: Record<string, unknown>) =>
            valeurs ? `${key} [${Object.values(valeurs).join(' | ')}]` : key,
    }),
}));

import {
    tempsReelContext,
    tempsReelInitialValue,
} from '@/context/temps-reel-context/temps-reel-context';
import { parseVersionSummary } from '@/lib/api/version-history';
import { VERSION_2, versionServeur } from '@/test/version-fixtures';
import { PendingVersions } from '../pending-versions';

const BROUILLON = parseVersionSummary(versionServeur())!;
const DEMANDE = parseVersionSummary(
    versionServeur({
        id_version: VERSION_2,
        nom: 'Livraison 2',
        statut: 'EN_ATTENTE',
        soumetteur: 'zoe',
    })
)!;
const arbre = (estRelecteur: boolean, revisionVersions = 1) => (
    <tempsReelContext.Provider
        value={{
            ...tempsReelInitialValue,
            etat: 'en_direct',
            personnes: [
                {
                    id: 'u1',
                    login: 'alice',
                    estConcepteur: true,
                    estRelecteur,
                    estResponsable: false,
                },
            ],
            revisionVersions,
        }}
    >
        <PendingVersions />
    </tempsReelContext.Provider>
);

beforeEach(() => {
    vi.resetAllMocks();
    mocks.listVersions.mockResolvedValue([DEMANDE, BROUILLON]);
});

describe('PendingVersions : demandes des relecteurs (CU 3.4)', () => {
    it('compte et liste les versions en attente, et mène à la décision', async () => {
        render(arbre(true));
        const bouton = await screen.findByTestId('pending-versions');
        expect(bouton).toHaveAccessibleName(
            'version_workflow.pending_count [1]'
        );
        await userEvent.click(bouton);
        const bulle = within(screen.getByRole('dialog'));
        expect(bulle.getAllByRole('listitem')).toHaveLength(1);
        expect(bulle.getByRole('listitem')).toHaveTextContent('Livraison 2');
        await userEvent.click(bulle.getByRole('button'));
        expect(mocks.openDecideVersionDialog).toHaveBeenCalledWith({
            versionId: VERSION_2,
        });
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('non-relecteur : rien, et aucune requête', () => {
        const { container } = render(arbre(false));
        expect(container).toBeEmptyDOMElement();
        expect(mocks.listVersions).not.toHaveBeenCalled();
    });

    it('une annonce en direct met le compteur à jour', async () => {
        mocks.listVersions.mockResolvedValue([BROUILLON]);
        const { rerender } = render(arbre(true));
        await waitFor(() => expect(mocks.listVersions).toHaveBeenCalled());
        expect(screen.queryByTestId('pending-versions')).toBeNull();
        mocks.listVersions.mockResolvedValue([DEMANDE, BROUILLON]);
        rerender(arbre(true, 2));
        expect(await screen.findByTestId('pending-versions')).toBeVisible();
    });
});
