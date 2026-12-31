import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
    ID_PROJET_SIMULE,
    ouvrirProjetSimule,
    versionSimulee,
} from './helpers';

// API et temps réel simulés : aucun back nécessaire.

const ouvrirVersions = async (page: Page) => {
    await page.getByRole('menuitem', { name: 'Actions' }).click();
    await page
        .getByRole('menuitem', { name: 'Consulter une version antérieure…' })
        .click();
};
const enAttente = versionSimulee({
    statut: 'EN_ATTENTE',
    id_soumetteur: 'u2',
    soumetteur: 'zoe',
    date_soumission: '2026-12-31T09:00:00Z',
});

test('un concepteur soumet une version', async ({ page }) => {
    const versions = [versionSimulee()];
    await page.route(
        `**/api/projets/${ID_PROJET_SIMULE}/versions/*/soumission`,
        (route) => {
            versions[0] = enAttente;
            return route.fulfill({ json: enAttente });
        }
    );
    await ouvrirProjetSimule(page, { est_concepteur: true }, versions);
    await ouvrirVersions(page);
    const boite = page.getByRole('dialog');
    await expect(boite.getByTestId('version-status')).toHaveText('Brouillon');
    await boite.getByTestId('submit-version').click();
    await expect(boite.getByTestId('version-status')).toHaveText('En attente');
    await expect(boite.getByTestId('submit-version')).toHaveCount(0);
    await expect(
        page.getByText('Version soumise', { exact: true })
    ).toBeVisible();
});

test('un relecteur est prévenu en direct et retrouve la demande', async ({
    page,
}) => {
    const versions = [versionSimulee()];
    const seance = await ouvrirProjetSimule(
        page,
        { est_relecteur: true },
        versions
    );
    await expect(page.getByTestId('pending-versions')).toHaveCount(0);

    versions[0] = enAttente;
    seance.recevoir({ type: 'version', version: enAttente });
    await expect(
        page.getByText('zoe demande une approbation', { exact: true })
    ).toBeVisible();
    await page.getByRole('button', { name: '1 version à relire' }).click();
    await page
        .getByRole('button', { name: 'Examiner « Livraison 1 »' })
        .click();
    await expect(page.getByRole('dialog')).toContainText('Livraison 1');
});
