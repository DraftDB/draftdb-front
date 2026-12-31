import { expect, test } from '@playwright/test';
import { simulerConnexion } from './helpers';

// Sans back : compte simulé, et copie locale d'un modèle.
for (const largeur of [768, 900, 1440]) {
    test(`à ${largeur} px, rien ne déborde ni ne couvre les outils`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: largeur, height: 900 });
        await simulerConnexion(page);
        await page.goto('/templates/clone/airbnb-database');
        // Premier affichage : le serveur de dev compile la page, lent en CI.
        await expect(page.locator('.react-flow__node').first()).toBeVisible({
            timeout: 20_000,
        });

        // La page ne défile pas de côté, et le dernier bouton du haut se voit.
        const largeurPage = await page.evaluate(
            () => document.documentElement.scrollWidth
        );
        expect(largeurPage).toBeLessThanOrEqual(largeur);
        await expect(
            page.locator('nav svg.lucide-globe').first()
        ).toBeInViewport({ ratio: 1 });
        await expect(
            page.getByRole('button', { name: 'Compte de alice' }).first()
        ).toBeInViewport({ ratio: 1 });

        // Le dernier outil reste dans la fenêtre, à gauche de la mini-carte.
        const outils = page.locator('.react-flow__controls');
        const retablir = await outils
            .locator('button:has(svg.lucide-redo)')
            .boundingBox();
        expect(retablir!.x + retablir!.width).toBeLessThanOrEqual(largeur);
        if (await page.locator('.react-flow__minimap').isVisible()) {
            const zone = await page
                .locator('.react-flow__minimap')
                .boundingBox();
            expect(retablir!.x + retablir!.width).toBeLessThanOrEqual(zone!.x);
        }
    });
}
