import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
    RESPONSABLE,
    attendreCopieLocale,
    creerProjet,
    ouvrirImportDump,
    rouvrirProjet,
    sIdentifier,
} from './helpers';

// Parcours contre le VRAI back (CU 1.5 « Importer le dump d'une base existante »).
// Prérequis et lancement : voir full-stack.spec.ts (E2E_BACK=1).
test.skip(!process.env.E2E_BACK, 'Back non démarré (définir E2E_BACK=1).');

const DUMP_POSTGRESQL = `
CREATE TABLE clients (
    id SERIAL PRIMARY KEY,
    nom VARCHAR(100) NOT NULL
);
CREATE TABLE commandes (
    id SERIAL PRIMARY KEY,
    client_id INT NOT NULL REFERENCES clients(id),
    total NUMERIC(10, 2)
);
`;

const choisirFichier = (page: Page, contenu: string) =>
    page.locator('input[type=file]').setInputFiles({
        name: 'dump.sql',
        mimeType: 'application/sql',
        buffer: Buffer.from(contenu),
    });

test.describe('Import d’un dump SQL', () => {
    test.beforeEach(async ({ page }) => {
        await sIdentifier(page, RESPONSABLE);
    });

    test('importer un dump PostgreSQL crée les tables du projet', async ({
        page,
    }) => {
        await creerProjet(page);
        await ouvrirImportDump(page);
        const dialogue = page.getByRole('dialog');

        await choisirFichier(page, DUMP_POSTGRESQL);
        await dialogue.getByRole('combobox').click();
        await page.getByRole('option', { name: 'PostgreSQL' }).click();
        await dialogue
            .getByRole('button', { name: 'Importer', exact: true })
            .click();

        await expect(dialogue).toContainText('Dump importé');
        await expect(dialogue).toContainText(
            'Toutes les instructions ont été traduites.'
        );
        await dialogue.getByRole('button', { name: 'Fermer' }).first().click();

        await expect(
            page.getByText('clients', { exact: true }).first()
        ).toBeVisible();
        await expect(
            page.getByText('commandes', { exact: true }).first()
        ).toBeVisible();
    });

    test('les tables importées sont conservées après rechargement', async ({
        page,
    }) => {
        await creerProjet(page);
        await ouvrirImportDump(page);
        const dialogue = page.getByRole('dialog');
        await choisirFichier(page, DUMP_POSTGRESQL);
        await dialogue.getByRole('combobox').click();
        await page.getByRole('option', { name: 'PostgreSQL' }).click();
        await dialogue
            .getByRole('button', { name: 'Importer', exact: true })
            .click();
        await expect(dialogue).toContainText('Dump importé');
        await dialogue.getByRole('button', { name: 'Fermer' }).first().click();

        await attendreCopieLocale(page, 2);
        await rouvrirProjet(page);

        await expect(
            page.getByText('commandes', { exact: true }).first()
        ).toBeVisible();
    });

    test('le dialecte du dump est reconnu automatiquement', async ({
        page,
    }) => {
        await creerProjet(page);
        await ouvrirImportDump(page);

        await choisirFichier(page, DUMP_POSTGRESQL);

        const dialogue = page.getByRole('dialog');
        await expect(dialogue.getByRole('combobox')).toHaveText('PostgreSQL');
        await expect(
            dialogue.getByRole('button', { name: 'Importer', exact: true })
        ).toBeEnabled();
    });

    test('un fichier sans aucune table n’est pas envoyé au serveur', async ({
        page,
    }) => {
        const appelsImport: string[] = [];
        page.on('request', (req) => {
            if (
                req.method() === 'POST' &&
                /\/api\/projets\/[^/]+\/import$/.test(req.url())
            ) {
                appelsImport.push(req.url());
            }
        });
        await creerProjet(page);
        await ouvrirImportDump(page);
        const dialogue = page.getByRole('dialog');

        await choisirFichier(page, '-- rien ici\nSELECT 1;');
        await dialogue.getByRole('combobox').click();
        await page.getByRole('option', { name: 'PostgreSQL' }).click();
        await dialogue
            .getByRole('button', { name: 'Importer', exact: true })
            .click();

        await expect(
            page.getByText(
                "Aucune table n'a été trouvée dans ce fichier. Rien n'a été envoyé."
            )
        ).toBeVisible();
        expect(appelsImport).toHaveLength(0);
    });
});
