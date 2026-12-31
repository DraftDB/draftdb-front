import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type * as ScriptsModule from '@/lib/api/scripts';
import type * as HistoryModule from '@/lib/api/version-history';

const mocks = vi.hoisted(() => ({
    generate: vi.fn(),
    listVersions: vi.fn(),
    roles: {} as Record<string, unknown>,
    download: vi.fn(),
}));
vi.mock('@/lib/api/scripts', async (original) => ({
    ...(await original<typeof ScriptsModule>()),
    generateMigrationScript: mocks.generate,
}));
vi.mock('@/lib/api/version-history', async (original) => ({
    ...(await original<typeof HistoryModule>()),
    listVersions: mocks.listVersions,
}));
vi.mock('@/lib/download-text-file', () => ({
    downloadTextFile: mocks.download,
}));
vi.mock('@/hooks/use-my-roles', () => ({ useMyRoles: () => mocks.roles }));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({
        diagramId: '00000000-0000-4000-8000-0000000000a1',
        databaseType: 'mysql',
    }),
}));
vi.mock('@/hooks/use-dialog', () => ({ useDialog: () => ({}) }));
vi.mock('@/components/code-snippet/code-snippet', () => ({
    CodeSnippet: ({ code }: { code: string }) => <pre>{code}</pre>,
}));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        i18n: { language: 'fr' },
        t: (key: string) => key.replace('migration_script.', ''),
    }),
}));

import { parseScript } from '@/lib/api/scripts';
import { parseVersionSummary } from '@/lib/api/version-history';
import { VersionApiError } from '@/lib/api/version-http';
import {
    scriptServeur,
    VERSION_1,
    VERSION_2,
    VERSION_3,
    versionServeur,
} from '@/test/version-fixtures';
import { MigrationScriptDialog } from '../migration-script-dialog';

const user = userEvent.setup({ pointerEventsCheck: 0 });
const version = (id: string, numero: number, statut: string) =>
    parseVersionSummary(
        versionServeur({
            id_version: id,
            numero,
            nom: `Livraison ${numero}`,
            statut,
        })
    )!;
const V1 = version(VERSION_1, 1, 'APPROUVEE');
const V2 = version(VERSION_2, 2, 'APPROUVEE');
const V3 = version(VERSION_3, 3, 'BROUILLON');
const PERTE = {
    code: 'TABLE_SUPPRIMEE',
    message: 'La table <b>clients</b> est supprimée.',
    elementId: null,
};
const SCRIPT = parseScript(
    JSON.stringify(
        scriptServeur({
            nature: 'MIGRATION',
            dialecte: 'mysql',
            contenu: 'DROP TABLE clients;',
            id_version_depart: VERSION_1,
            id_version_arrivee: VERSION_2,
            pertes: [
                { code: PERTE.code, message: PERTE.message, id_element: null },
            ],
        })
    ),
    { nature: 'MIGRATION', dialect: 'mysql' }
);

const ouvrir = async () => {
    render(<MigrationScriptDialog dialog={{ open: true }} />);
    await waitFor(() => expect(mocks.listVersions).toHaveBeenCalled());
};
const depart = () => screen.findByRole('combobox', { name: 'source' });
const arrivee = () => screen.findByRole('combobox', { name: 'target' });
const generer = () =>
    screen.getByRole('button', { name: 'script_sql.generate' });

beforeEach(() => {
    vi.resetAllMocks();
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.scrollIntoView ??= () => {};
    mocks.roles = { status: 'known', isManager: true };
    mocks.listVersions.mockResolvedValue([V3, V2, V1]);
    mocks.generate.mockResolvedValue(SCRIPT);
});

describe('MigrationScriptDialog (CU 3.6)', () => {
    it('propose les deux dernières versions approuvées ; arrivée : seulement les approuvées', async () => {
        await ouvrir();
        expect(await depart()).toHaveTextContent('Livraison 1');
        expect(await arrivee()).toHaveTextContent('Livraison 2');
        (await arrivee()).focus();
        await user.keyboard('{Enter}');
        const options = await screen.findAllByRole('option');
        expect(options.map(({ textContent }) => textContent)).toEqual([
            'Livraison 2',
            'Livraison 1',
        ]);
    });

    it('pertes : listées, puis confirmées avant de renvoyer', async () => {
        mocks.generate.mockRejectedValueOnce(
            new VersionApiError('invalid', {
                status: 409,
                code: 'PERTES_A_CONFIRMER',
                alerts: [PERTE],
            })
        );
        await ouvrir();
        await depart();
        await user.click(generer());
        const demande = {
            dialect: 'mysql',
            sourceVersionId: VERSION_1,
            targetVersionId: VERSION_2,
        };
        expect(mocks.generate.mock.calls[0][1]).toEqual({
            ...demande,
            lossesConfirmed: false,
        });
        const encadre = await screen.findByTestId('losses-to-confirm');
        expect(encadre).toHaveFocus();
        expect(within(encadre).getByRole('listitem')).toHaveTextContent(
            'La table <b>clients</b> est supprimée.'
        );
        expect(screen.queryByTestId('script-preview')).toBeNull();

        await user.click(
            screen.getByRole('button', { name: 'confirm_losses' })
        );
        expect(mocks.generate.mock.calls[1][1]).toEqual({
            ...demande,
            lossesConfirmed: true,
        });
        expect(await screen.findByTestId('script-preview')).toHaveTextContent(
            'DROP TABLE clients;'
        );
        expect(screen.getByTestId('script-losses')).toHaveTextContent(
            'La table <b>clients</b> est supprimée.'
        );
        await user.click(
            screen.getByRole('button', { name: 'script_sql.download' })
        );
        expect(mocks.download).toHaveBeenCalledWith(
            SCRIPT.fileName,
            SCRIPT.content
        );
    });

    it('changer un choix annule la confirmation demandée', async () => {
        mocks.generate.mockRejectedValue(
            new VersionApiError('invalid', {
                status: 409,
                code: 'PERTES_A_CONFIRMER',
                alerts: [PERTE],
            })
        );
        await ouvrir();
        await depart();
        await user.click(generer());
        await screen.findByTestId('losses-to-confirm');
        await user.click(screen.getByRole('radio', { name: 'PostgreSQL' }));
        expect(screen.queryByTestId('losses-to-confirm')).toBeNull();
        await user.click(generer());
        expect(mocks.generate.mock.calls[1][1].lossesConfirmed).toBe(false);
    });

    it('pertes annoncées sans liste : rien à confirmer à l’aveugle', async () => {
        mocks.generate.mockRejectedValue(
            new VersionApiError('invalid', {
                status: 409,
                code: 'PERTES_A_CONFIRMER',
                detail: 'Pertes',
            })
        );
        await ouvrir();
        await depart();
        await user.click(generer());
        expect(await screen.findByRole('alert')).toHaveTextContent('Pertes');
        expect(
            screen.queryByRole('button', { name: 'confirm_losses' })
        ).toBeNull();
    });

    it('même version des deux côtés : dit, et rien ne part', async () => {
        mocks.listVersions.mockResolvedValue([V1]);
        await ouvrir();
        const choix = await depart();
        expect(generer()).toBeDisabled();
        choix.focus();
        await user.keyboard('{Enter}');
        await user.click(
            await screen.findByRole('option', { name: 'Livraison 1' })
        );
        expect(screen.getByText('codes.VERSIONS_IDENTIQUES')).toBeVisible();
        expect(generer()).toBeDisabled();
    });

    it('aucune version approuvée : explique quoi faire', async () => {
        mocks.listVersions.mockResolvedValue([V3]);
        await ouvrir();
        expect(await screen.findByTestId('no-approved-version')).toBeVisible();
        expect(
            screen.queryByRole('button', { name: 'script_sql.generate' })
        ).toBeNull();
    });

    it('réservé au responsable', () => {
        mocks.roles = { status: 'known', isManager: false };
        render(<MigrationScriptDialog dialog={{ open: true }} />);
        expect(screen.getByTestId('manager-only')).toBeVisible();
        expect(mocks.listVersions).not.toHaveBeenCalled();
    });
});
