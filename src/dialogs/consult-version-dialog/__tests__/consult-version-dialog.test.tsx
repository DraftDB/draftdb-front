import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type * as HistoryModule from '@/lib/api/version-history';

const mocks = vi.hoisted(() => ({
    listVersions: vi.fn(),
    submitVersion: vi.fn(),
    roles: {} as Record<string, unknown>,
    toast: vi.fn(),
    dialogs: {
        closeConsultVersionDialog: vi.fn(),
        openDecideVersionDialog: vi.fn(),
    },
}));
vi.mock('@/lib/api/version-history', async (original) => ({
    ...(await original<typeof HistoryModule>()),
    listVersions: mocks.listVersions,
}));
vi.mock('@/lib/api/version-workflow', () => ({
    submitVersion: mocks.submitVersion,
}));
vi.mock('@/hooks/use-my-roles', () => ({ useMyRoles: () => mocks.roles }));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({ diagramId: '00000000-0000-4000-8000-0000000000a1' }),
}));
vi.mock('@/hooks/use-dialog', () => ({ useDialog: () => mocks.dialogs }));
vi.mock('@/components/toast/use-toast', () => ({ toast: mocks.toast }));
vi.mock('../version-viewer.tsx', () => ({ VersionViewer: () => null }));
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
import {
    VERSION_1,
    VERSION_2,
    VERSION_3,
    versionServeur,
} from '@/test/version-fixtures';
import { ConsultVersionDialog } from '../consult-version-dialog';

const BROUILLON = parseVersionSummary(versionServeur())!;
const EN_ATTENTE = parseVersionSummary(
    versionServeur({
        id_version: VERSION_2,
        numero: 2,
        nom: 'Livraison <b>2</b>',
        statut: 'EN_ATTENTE',
        soumetteur: 'zoe',
        id_soumetteur: 'u2',
        date_soumission: '2026-12-30T10:00:00Z',
    })
)!;
const AUTOMATIQUE = parseVersionSummary(
    versionServeur({
        id_version: VERSION_3,
        nature: 'AUTOMATIQUE',
        numero: null,
        nom: null,
        statut: null,
    })
)!;

const ouvrir = async () => {
    render(<ConsultVersionDialog dialog={{ open: true }} />);
    return screen.findAllByRole('listitem');
};
const soumettre = () => screen.queryByRole('button', { name: /^submit_named/ });

beforeEach(() => {
    vi.resetAllMocks();
    mocks.roles = { status: 'known', isDesigner: true };
    mocks.listVersions.mockResolvedValue([EN_ATTENTE, BROUILLON, AUTOMATIQUE]);
});

describe('ConsultVersionDialog : soumettre une version (CU 3.4)', () => {
    it('affiche le statut et la demande ; seule la version nommée au brouillon se soumet', async () => {
        const [attente, brouillon, automatique] = await ouvrir();
        expect(within(attente).getByTestId('version-status')).toHaveTextContent(
            'statuses.EN_ATTENTE'
        );
        expect(attente).toHaveTextContent('Livraison <b>2</b>');
        expect(attente).toHaveTextContent(/submitted_by \[zoe \| /);
        expect(within(attente).queryByTestId('submit-version')).toBeNull();
        expect(within(brouillon).getByTestId('submit-version')).toBeEnabled();
        expect(within(automatique).queryByTestId('submit-version')).toBeNull();
        expect(within(automatique).queryByTestId('version-status')).toBeNull();
    });

    it('un non-concepteur ne peut pas soumettre', async () => {
        mocks.roles = { status: 'known', isDesigner: false };
        await ouvrir();
        expect(soumettre()).toBeNull();
    });

    it('soumise : la ligne passe en attente, une notification le dit, le focus reste dans la boîte', async () => {
        mocks.submitVersion.mockResolvedValue({
            ...BROUILLON,
            statut: 'EN_ATTENTE',
        });
        const [, brouillon] = await ouvrir();
        mocks.listVersions.mockReturnValue(new Promise(() => {}));
        await userEvent.click(soumettre()!);
        expect(mocks.submitVersion.mock.calls[0][1]).toBe(VERSION_1);
        await waitFor(() =>
            expect(
                within(brouillon).getByTestId('version-status')
            ).toHaveTextContent('statuses.EN_ATTENTE')
        );
        expect(mocks.toast).toHaveBeenCalledWith({
            title: 'submitted_toast.title',
            description: 'submitted_toast.description',
        });
        expect(screen.getByRole('heading')).toHaveFocus();
    });

    it.each(['AUCUN_RELECTEUR', 'STATUT_INVALIDE'])(
        'refus %s : expliqué dans la boîte, et la liste est relue',
        async (code) => {
            mocks.submitVersion.mockRejectedValue(
                new VersionApiError('invalid', { status: 409, code })
            );
            await ouvrir();
            await userEvent.click(soumettre()!);
            expect(await screen.findByRole('alert')).toHaveTextContent(
                `codes.${code}`
            );
            expect(mocks.listVersions).toHaveBeenCalledTimes(2);
            expect(mocks.toast).not.toHaveBeenCalled();
        }
    );

    it('un double clic ne soumet qu’une fois', async () => {
        mocks.submitVersion.mockReturnValue(new Promise(() => {}));
        await ouvrir();
        await userEvent.dblClick(soumettre()!);
        expect(mocks.submitVersion).toHaveBeenCalledOnce();
    });
});

describe('ConsultVersionDialog : décisions (CU 3.5)', () => {
    it('affiche la décision, son auteur et son motif, en texte brut', async () => {
        mocks.listVersions.mockResolvedValue([
            parseVersionSummary(
                versionServeur({
                    statut: 'REFUSEE',
                    decision: {
                        verdict: 'REFUSEE',
                        motif: 'Clé <b>manquante</b>',
                        date_decision: '2026-12-31T11:00:00Z',
                        id_relecteur: 'u3',
                        relecteur: 'remi',
                    },
                })
            )!,
        ]);
        const [ligne] = await ouvrir();
        const decision = within(ligne).getByTestId('version-decision');
        expect(decision).toHaveTextContent(/decided_by.REFUSEE \[remi \| /);
        expect(decision).toHaveTextContent('Clé <b>manquante</b>');
    });

    it('un relecteur décide depuis la liste ; un autre ne le peut pas', async () => {
        await ouvrir();
        expect(screen.queryByTestId('decide-version')).toBeNull();
        mocks.roles = { status: 'known', isReviewer: true };
        await ouvrir();
        await userEvent.click(screen.getByTestId('decide-version'));
        expect(mocks.dialogs.openDecideVersionDialog).toHaveBeenCalledWith({
            versionId: VERSION_2,
        });
    });
});
