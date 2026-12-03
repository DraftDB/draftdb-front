import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Tests contre le VRAI back et la vraie base PostgreSQL (aucune simulation).
// Prérequis, dans le dépôt draftdb-back :
//   docker compose up -d
//   python -m uvicorn app.main:app --port 8000
// Lancement : E2E_BACK=1 npm run test:e2e
// Le proxy Vite redirige /api vers http://localhost:8000 (API_PROXY_TARGET).

test.skip(!process.env.E2E_BACK, 'Back non démarré (définir E2E_BACK=1).');

// Utilisateurs du seed du back (db/02_seed.sql)
const RESPONSABLE = '00000000-0000-0000-0000-000000000001';
const ETRANGER = '00000000-0000-0000-0000-000000000003';
const PROJET_SEED = '00000000-0000-0000-0000-0000000000a1';

const sIdentifier = (id: string) => (page: Page) =>
    page.addInitScript((userId) => {
        localStorage.setItem('draftdb_user_id', userId);
    }, id);

test('un responsable crée un projet sur le vrai back', async ({ page }) => {
    await sIdentifier(RESPONSABLE)(page);

    await page.goto('/');
    await page
        .getByLabel('Nom', { exact: true })
        .fill(`Projet E2E ${Date.now()}`);
    await page.getByRole('button', { name: 'Créer le projet' }).click();

    await expect(page).toHaveURL(/\/diagrams\/[0-9a-f-]{36}$/);
});

test('un non-participant ne peut pas ouvrir le projet du seed', async ({
    page,
}) => {
    await sIdentifier(ETRANGER)(page);

    await page.goto(`/diagrams/${PROJET_SEED}`);

    await expect(
        page.getByText('Vous ne participez pas à ce projet.', { exact: true })
    ).toBeVisible();
});
