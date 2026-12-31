import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type * as ScriptsModule from '@/lib/api/scripts';
import type * as HistoryModule from '@/lib/api/version-history';

const mocks = vi.hoisted(() => ({
    generate: vi.fn(),
    listVersions: vi.fn(),
    roles: { status: 'known', isManager: true } as Record<string, unknown>,
    databaseType: 'postgresql',
    close: vi.fn(),
    download: vi.fn(),
}));
vi.mock('@/lib/api/scripts', async (original) => ({
    ...(await original<typeof ScriptsModule>()),
    generateCreationScript: mocks.generate,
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
        databaseType: mocks.databaseType,
    }),
}));
vi.mock('@/hooks/use-dialog', () => ({
    useDialog: () => ({ closeExportScriptDialog: mocks.close }),
}));
vi.mock('@/components/code-snippet/code-snippet', () => ({
    CodeSnippet: ({ code }: { code: string }) => <pre>{code}</pre>,
}));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        i18n: { language: 'fr' },
        t: (key: string) => key.replace('script_sql.', ''),
    }),
}));

import { parseScript } from '@/lib/api/scripts';
import { parseVersionSummary } from '@/lib/api/version-history';
import { VersionApiError } from '@/lib/api/version-http';
import {
    scriptServeur,
    VERSION_1,
    versionServeur,
} from '@/test/version-fixtures';
import { ExportScriptDialog } from '../export-script-dialog';

const user = userEvent.setup({ pointerEventsCheck: 0 });
const script = (champs = {}) =>
    parseScript(JSON.stringify(scriptServeur(champs)), {
        nature: 'CREATION',
        dialect: 'postgresql',
    });
const generer = () => screen.getByRole('button', { name: 'generate' });
const ouvrir = () => render(<ExportScriptDialog dialog={{ open: true }} />);

beforeEach(() => {
    // Radix Select s'en sert ; happy-dom ne les a pas tous.
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.scrollIntoView ??= () => {};
    mocks.roles = { status: 'known', isManager: true };
    mocks.databaseType = 'postgresql';
    mocks.listVersions.mockResolvedValue([
        parseVersionSummary(versionServeur()),
    ]);
    mocks.generate.mockResolvedValue(script());
});
afterEach(() => vi.clearAllMocks());

describe('ExportScriptDialog (CU 3.7)', () => {
    it("exporte l'état courant dans le SGBD du projet, puis télécharge le fichier tel que reçu", async () => {
        ouvrir();
        expect(screen.getByRole('radio', { name: 'PostgreSQL' })).toBeChecked();
        await user.click(generer());
        expect(mocks.generate).toHaveBeenCalledWith(
            expect.any(String),
            { dialect: 'postgresql', versionId: null },
            expect.anything()
        );
        const resultat = await screen.findByTestId('script-preview');
        expect(resultat).toHaveTextContent('CREATE TABLE "clients"');
        await user.click(screen.getByRole('button', { name: 'download' }));
        const attendu = scriptServeur();
        expect(mocks.download).toHaveBeenCalledWith(
            attendu.nom_fichier,
            attendu.contenu
        );
    });

    it('exporte une version choisie', async () => {
        ouvrir();
        const choix = screen.getByRole('combobox', { name: 'version' });
        await waitFor(() => expect(mocks.listVersions).toHaveBeenCalled());
        choix.focus();
        await user.keyboard('{Enter}');
        await user.click(
            await screen.findByRole('option', { name: 'Livraison 1' })
        );
        await user.click(generer());
        expect(mocks.generate.mock.calls[0][1].versionId).toBe(VERSION_1);
    });

    it('projet générique : le SGBD est à choisir', async () => {
        mocks.databaseType = 'generic';
        ouvrir();
        expect(generer()).toBeDisabled();
        await user.click(screen.getByRole('radio', { name: 'MySQL' }));
        expect(generer()).toBeEnabled();
    });

    it('affiche les avertissements comme du texte, et changer un choix retire le résultat', async () => {
        mocks.generate.mockResolvedValue(
            script({
                avertissements: [
                    {
                        code: 'X',
                        message: 'Type <img src=x> adapté',
                        id_element: null,
                    },
                ],
            })
        );
        ouvrir();
        await user.click(generer());
        const liste = await screen.findByTestId('script-warnings');
        expect(liste).toHaveTextContent('Type <img src=x> adapté');
        expect(liste.querySelector('img')).toBeNull();
        await user.click(screen.getByRole('radio', { name: 'MySQL' }));
        expect(screen.queryByTestId('script-preview')).toBeNull();
    });

    it("un non-responsable voit pourquoi l'export est indisponible", () => {
        mocks.roles = { status: 'known', isManager: false };
        ouvrir();
        expect(screen.getByTestId('manager-only')).toHaveTextContent(
            'manager_only'
        );
        expect(screen.queryByRole('button', { name: 'generate' })).toBeNull();
        expect(mocks.listVersions).not.toHaveBeenCalled();
    });

    it('schéma incohérent : chaque erreur est listée', async () => {
        mocks.generate.mockRejectedValue(
            new VersionApiError('invalid', {
                status: 422,
                code: 'SCHEMA_INCOHERENT',
                alerts: [
                    { code: 'A', message: 'Clé manquante', elementId: null },
                ],
            })
        );
        ouvrir();
        await user.click(generer());
        const alerte = await screen.findByRole('alert');
        expect(alerte).toHaveTextContent('codes.SCHEMA_INCOHERENT');
        expect(within(alerte).getByRole('listitem')).toHaveTextContent(
            'Clé manquante'
        );
    });

    it("liste des versions en erreur : l'état courant reste exportable", async () => {
        mocks.listVersions.mockRejectedValue(new VersionApiError('server'));
        ouvrir();
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'consult_version_dialog.errors.server'
        );
        expect(generer()).toBeEnabled();
    });

    it('un double clic ne demande qu’un script', async () => {
        mocks.generate.mockReturnValue(new Promise(() => {}));
        ouvrir();
        const bouton = generer();
        await user.dblClick(bouton);
        expect(mocks.generate).toHaveBeenCalledTimes(1);
    });
});
