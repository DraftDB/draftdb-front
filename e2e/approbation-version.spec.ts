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

test('un relecteur compare, puis refuse avec un motif', async ({ page }) => {
    const approuvee = versionSimulee({ statut: 'APPROUVEE' });
    const demande = versionSimulee({
        ...enAttente,
        id_version: '3f2b8c1e-0000-4000-8000-0000000000b2',
        numero: 2,
        nom: 'Livraison 2',
        numero_sequence: 2,
    });
    const versions = [demande, approuvee];
    const diagramme = {
        id: ID_PROJET_SIMULE,
        name: 'Boutique',
        databaseType: 'postgresql',
        tables: [],
        relationships: [],
    };
    for (const version of versions) {
        await page.route(
            `**/api/projets/${ID_PROJET_SIMULE}/versions/${version.id_version}`,
            (route) => route.fulfill({ json: { ...version, diagramme } })
        );
    }
    let corps: unknown;
    await page.route(
        `**/api/projets/${ID_PROJET_SIMULE}/versions/*/decision`,
        (route) => {
            corps = route.request().postDataJSON();
            versions[0] = {
                ...demande,
                statut: 'REFUSEE',
                decision: {
                    verdict: 'REFUSEE',
                    motif: 'Clé manquante',
                    date_decision: '2026-12-31T11:00:00Z',
                    id_relecteur: 'u1',
                    relecteur: 'alice',
                },
            };
            return route.fulfill({ status: 201, json: versions[0] });
        }
    );
    const seance = await ouvrirProjetSimule(
        page,
        { est_relecteur: true },
        versions
    );
    await ouvrirVersions(page);
    await page.getByTestId('decide-version').click();
    const decision = page.getByTestId('decide-version-dialog');
    await decision
        .getByRole('textbox', { name: 'Motif' })
        .fill('Clé manquante');

    // La comparaison s'ouvre par-dessus, déjà calculée ; le motif est gardé.
    await decision.getByRole('button', { name: /Comparer avec/ }).click();
    const comparaison = page.getByRole('dialog', {
        name: 'Comparer deux versions',
    });
    await expect(comparaison).toContainText(
        'Aucune différence entre ces deux versions.'
    );
    await page.keyboard.press('Escape');
    await expect(comparaison).toBeHidden();
    await expect(decision.getByRole('textbox')).toHaveValue('Clé manquante');

    await decision.getByRole('button', { name: 'Refuser' }).click();
    await expect(decision).toBeHidden();
    expect(corps).toEqual({ verdict: 'REFUSEE', motif: 'Clé manquante' });

    // La liste, restée ouverte dessous, montre la décision annoncée en direct.
    seance.recevoir({ type: 'version', version: versions[0] });
    await expect(page.getByTestId('version-decision')).toContainText(
        /Refusée par alice le .*Motif : Clé manquante/
    );
    // La première touche Échap ferme la notification, la seconde la liste.
    await page.keyboard.press('Escape');
    await expect(
        page.getByText('Version refusée', { exact: true })
    ).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('menuitem', { name: 'Actions' }).click();
});
