import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import {
    ID_PROJET_SIMULE,
    ouvrirProjetSimule,
    scriptSimule,
    versionSimulee,
} from './helpers';

// API simulée : aucun back nécessaire.

test('le responsable exporte une version et télécharge le fichier du serveur', async ({
    page,
}) => {
    const script = scriptSimule({
        dialecte: 'mysql',
        avertissements: [
            {
                code: 'TYPE_ADAPTE',
                message: 'Le type uuid devient char(36).',
                id_element: null,
            },
        ],
    });
    let corps: unknown;
    await page.route(
        `**/api/projets/${ID_PROJET_SIMULE}/scripts/creation`,
        (route) => {
            corps = route.request().postDataJSON();
            return route.fulfill({ status: 201, json: script });
        }
    );
    await ouvrirProjetSimule(page, { est_responsable: true }, [
        versionSimulee(),
    ]);

    await page.getByRole('menuitem', { name: 'Actions' }).click();
    await page.getByTestId('export-script-menu-item').click();
    const boite = page.getByTestId('export-script-dialog');
    await expect(
        boite.getByRole('radio', { name: 'PostgreSQL' })
    ).toBeChecked();
    await boite.getByRole('radio', { name: 'MySQL' }).check();
    await boite.getByRole('combobox', { name: 'Version à exporter' }).click();
    await page.getByRole('option', { name: 'Livraison 1' }).click();
    await boite.getByRole('button', { name: 'Générer le script' }).click();

    await expect(boite.getByTestId('script-warnings')).toContainText(
        'Le type uuid devient char(36).'
    );
    await expect(boite.getByTestId('script-preview')).toContainText('clients');
    expect(corps).toEqual({
        dialecte: 'mysql',
        id_version: versionSimulee().id_version,
    });

    const attente = page.waitForEvent('download');
    await boite.getByRole('button', { name: 'Télécharger le fichier' }).click();
    const fichier = await attente;
    expect(fichier.suggestedFilename()).toBe(script.nom_fichier);
    expect(await readFile(await fichier.path(), 'utf8')).toBe(script.contenu);
});

test("un concepteur voit pourquoi l'export est indisponible", async ({
    page,
}) => {
    await ouvrirProjetSimule(page, { est_concepteur: true }, []);
    await page.getByRole('menuitem', { name: 'Actions' }).click();
    await page.getByTestId('export-script-menu-item').click();
    await expect(page.getByTestId('manager-only')).toContainText(
        'Seul le responsable du projet'
    );
    await expect(page.getByTestId('script-generate')).toHaveCount(0);
});
