import { expect, test } from '@playwright/test';
import { simulerConnexion } from './helpers';

// Ces tests n'ont pas besoin du back : les appels /api sont interceptés.
// La même route est testée contre le vrai back dans `full-stack.spec.ts`.

const ID_PROJET = '3f2b8c1e-0000-4000-8000-000000000001';

const projet = {
    id_projet: ID_PROJET,
    nom: 'Boutique en ligne',
    description: 'Schéma de la boutique',
    type_base: 'generic',
    numero_sequence: 0,
};

test.describe('Création d’un projet (API simulée)', () => {
    test.beforeEach(async ({ page }) => {
        await simulerConnexion(page);
    });

    test('le dialogue « Nouveau projet » s’ouvre au premier chargement', async ({
        page,
    }) => {
        await page.goto('/');

        await expect(
            page.getByRole('heading', { name: 'Nouveau projet' })
        ).toBeVisible();
        await expect(
            page.getByRole('button', { name: 'Créer le projet' })
        ).toBeVisible();
    });

    test('le nom du projet est obligatoire', async ({ page }) => {
        await page.goto('/');

        await page.getByRole('button', { name: 'Créer le projet' }).click();

        await expect(page.getByRole('alert')).toHaveText(
            'Le nom ne peut pas être vide'
        );
        await expect(page).not.toHaveURL(/\/diagrams\//);
    });

    test('un projet créé ouvre son éditeur', async ({ page }) => {
        let corps: unknown;

        await page.route('**/api/projets', async (route) => {
            if (route.request().method() !== 'POST') {
                return route.fallback();
            }
            corps = route.request().postDataJSON();
            await route.fulfill({ status: 201, json: projet });
        });
        await page.route(`**/api/projets/${ID_PROJET}`, (route) =>
            route.fulfill({
                json: {
                    ...projet,
                    diagramme: {
                        id: ID_PROJET,
                        name: projet.nom,
                        databaseType: 'generic',
                        tables: [],
                        relationships: [],
                    },
                },
            })
        );

        await page.goto('/');
        await page.getByLabel('Nom', { exact: true }).fill(projet.nom);
        await page
            .getByLabel('Description (facultative)')
            .fill(projet.description);
        await page.getByRole('button', { name: 'Créer le projet' }).click();

        await expect(page).toHaveURL(`/diagrams/${ID_PROJET}`);
        expect(corps).toMatchObject({ nom: projet.nom });
    });

    test('une erreur du serveur est signalée sans quitter le dialogue', async ({
        page,
    }) => {
        await page.route('**/api/projets', (route) =>
            route.request().method() === 'POST'
                ? route.fulfill({
                      status: 500,
                      json: { detail: 'Erreur interne' },
                  })
                : route.fallback()
        );

        await page.goto('/');
        await page.getByLabel('Nom', { exact: true }).fill('Boutique');
        await page.getByRole('button', { name: 'Créer le projet' }).click();

        await expect(
            page.getByText('Impossible de créer le projet', { exact: true })
        ).toBeVisible();
        await expect(page).not.toHaveURL(/\/diagrams\//);
    });
});
