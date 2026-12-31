import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type * as HistoryModule from '@/lib/api/version-history';
import type * as WorkflowModule from '@/lib/api/version-workflow';

const mocks = vi.hoisted(() => ({
    listVersions: vi.fn(),
    decideVersion: vi.fn(),
    roles: {} as Record<string, unknown>,
    toast: vi.fn(),
    dialogs: {
        closeDecideVersionDialog: vi.fn(),
        openCompareVersionsDialog: vi.fn(),
        openConsultVersionDialog: vi.fn(),
    },
}));
vi.mock('@/lib/api/version-history', async (original) => ({
    ...(await original<typeof HistoryModule>()),
    listVersions: mocks.listVersions,
}));
vi.mock('@/lib/api/version-workflow', async (original) => ({
    ...(await original<typeof WorkflowModule>()),
    decideVersion: mocks.decideVersion,
}));
vi.mock('@/hooks/use-my-roles', () => ({ useMyRoles: () => mocks.roles }));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({ diagramId: '00000000-0000-4000-8000-0000000000a1' }),
}));
vi.mock('@/hooks/use-dialog', () => ({ useDialog: () => mocks.dialogs }));
vi.mock('@/components/toast/use-toast', () => ({ toast: mocks.toast }));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        i18n: { language: 'fr' },
        t: (key: string, valeurs?: Record<string, unknown>) =>
            (valeurs
                ? `${key} [${Object.values(valeurs).join(' | ')}]`
                : key
            ).replace('version_workflow.', ''),
    }),
}));

import { parseVersionSummary } from '@/lib/api/version-history';
import { VersionApiError } from '@/lib/api/version-http';
import { VERSION_1, VERSION_2, versionServeur } from '@/test/version-fixtures';
import { DecideVersionDialog } from '../decide-version-dialog';

const APPROUVEE = parseVersionSummary(versionServeur({ statut: 'APPROUVEE' }))!;
const DEMANDE = parseVersionSummary(
    versionServeur({
        id_version: VERSION_2,
        numero: 2,
        nom: 'Livraison 2',
        statut: 'EN_ATTENTE',
        soumetteur: 'zoe',
        date_soumission: '2026-12-30T10:00:00Z',
    })
)!;

const ouvrir = async () => {
    render(
        <DecideVersionDialog dialog={{ open: true }} versionId={VERSION_2} />
    );
    await screen.findByText('Livraison 2');
};
const bouton = (name: string) => screen.getByRole('button', { name });
const motif = () => screen.getByRole('textbox', { name: 'reason' });

beforeEach(() => {
    vi.resetAllMocks();
    mocks.roles = { status: 'known', isReviewer: true };
    mocks.listVersions.mockResolvedValue([DEMANDE, APPROUVEE]);
    mocks.decideVersion.mockResolvedValue({ ...DEMANDE, statut: 'APPROUVEE' });
});

describe('DecideVersionDialog (CU 3.5)', () => {
    it('approuve sans motif, prévient et ferme', async () => {
        await ouvrir();
        await userEvent.click(bouton('approve'));
        expect(mocks.decideVersion).toHaveBeenCalledWith(
            expect.any(String),
            VERSION_2,
            { verdict: 'APPROUVEE', motif: null }
        );
        await waitFor(() =>
            expect(mocks.dialogs.closeDecideVersionDialog).toHaveBeenCalled()
        );
        expect(mocks.toast).toHaveBeenCalledOnce();
    });

    it('refuser sans motif : rien ne part, le champ est signalé et reçoit le focus', async () => {
        await ouvrir();
        await userEvent.type(motif(), '   ');
        await userEvent.click(bouton('reject'));
        expect(mocks.decideVersion).not.toHaveBeenCalled();
        expect(motif()).toHaveFocus();
        expect(motif()).toBeInvalid();
        expect(motif()).toHaveAccessibleDescription(/reason_errors.required/);
    });

    it('refuse avec un motif épuré', async () => {
        await ouvrir();
        await userEvent.type(motif(), '  Clé manquante ');
        await userEvent.click(bouton('reject'));
        expect(mocks.decideVersion.mock.calls[0][2]).toEqual({
            verdict: 'REFUSEE',
            motif: 'Clé manquante',
        });
    });

    it('compare avec la précédente version approuvée, en un clic', async () => {
        await ouvrir();
        await userEvent.click(bouton('compare_with [Livraison 1]'));
        expect(mocks.dialogs.openCompareVersionsDialog).toHaveBeenCalledWith({
            initial: { first: VERSION_1, second: VERSION_2 },
        });
    });

    it('aucune version approuvée avant : le dit et propose la consultation', async () => {
        mocks.listVersions.mockResolvedValue([DEMANDE]);
        await ouvrir();
        expect(screen.getByText('no_previous')).toBeVisible();
        await userEvent.click(bouton('browse'));
        expect(mocks.dialogs.openConsultVersionDialog).toHaveBeenCalled();
    });

    it('refus du serveur : affiché, la saisie est gardée', async () => {
        mocks.decideVersion.mockRejectedValue(
            new VersionApiError('invalid', {
                status: 409,
                code: 'STATUT_INVALIDE',
            })
        );
        await ouvrir();
        await userEvent.type(motif(), 'Non');
        await userEvent.click(bouton('reject'));
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'codes.STATUT_INVALIDE'
        );
        expect(motif()).toHaveValue('Non');
        expect(mocks.dialogs.closeDecideVersionDialog).not.toHaveBeenCalled();
    });

    it.each([
        ['non-relecteur', { status: 'known', isReviewer: false }, DEMANDE],
        [
            'déjà décidée',
            { status: 'known', isReviewer: true },
            { ...DEMANDE, statut: 'APPROUVEE' },
        ],
    ])('%s : pas de décision possible', async (_cas, roles, version) => {
        mocks.roles = roles;
        mocks.listVersions.mockResolvedValue([version]);
        await ouvrir();
        expect(screen.queryByRole('button', { name: 'approve' })).toBeNull();
        expect(screen.getByTestId('decision-unavailable')).toBeVisible();
    });
});
