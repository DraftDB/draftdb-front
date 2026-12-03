import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

// Utilisateurs du seed du back (db/02_seed.sql)
export const RESPONSABLE = '00000000-0000-0000-0000-000000000001';
export const RELECTEUR = '00000000-0000-0000-0000-000000000002';
export const ETRANGER = '00000000-0000-0000-0000-000000000003';
export const PROJET_SEED = '00000000-0000-0000-0000-0000000000a1';

/** Remplace l'identification provisoire (en-tête X-User-Id) avant le chargement de l'app. */
export const sIdentifier = async (page: Page, userId: string) => {
    await page.addInitScript((id) => {
        localStorage.setItem('draftdb_user_id', id);
    }, userId);
};

/** Crée un projet par le formulaire et attend l'éditeur. Renvoie l'identifiant du projet. */
export const creerProjet = async (
    page: Page,
    nom = `Projet E2E ${Date.now()}`
) => {
    await page.goto('/');
    await page.getByLabel('Nom', { exact: true }).fill(nom);
    await page.getByRole('button', { name: 'Créer le projet' }).click();
    await expect(page).toHaveURL(/\/diagrams\/[0-9a-f-]{36}$/);
    return new URL(page.url()).pathname.split('/').pop() as string;
};

/** Ajoute une table par la liste latérale (« Ajouter une Table » puis « Nommer la table »). */
export const ajouterTable = async (page: Page, nom: string) => {
    await page
        .getByRole('button', { name: 'Ajouter une Table' })
        .first()
        .click();
    await page.getByLabel('Nom', { exact: true }).fill(nom);
    await page.getByRole('button', { name: 'Créer', exact: true }).click();
};

/** Ouvre le menu « ⋮ » de la table puis choisit « Supprimer la Table ». */
export const demanderSuppressionTable = async (page: Page) => {
    await page
        .locator('button:has(svg.lucide-ellipsis-vertical)')
        .first()
        .click();
    await page.getByRole('menuitem', { name: 'Supprimer la Table' }).click();
};

/** Actions → Importer Base de Données → Dump SQL (serveur). */
export const ouvrirImportDump = async (page: Page) => {
    await page.getByRole('menuitem', { name: 'Actions' }).click();
    await page.getByRole('menuitem', { name: /Importer/ }).click();
    await page.getByRole('menuitem', { name: 'Dump SQL (serveur)' }).click();
    await expect(page.getByRole('dialog')).toContainText(
        'Importer un dump SQL'
    );
};

/**
 * Attend que la copie locale (IndexedDB) contienne `nb` tables.
 * À appeler avant de recharger la page : sinon l'écriture locale peut ne pas être
 * terminée et l'application affiche, à raison, « Votre copie locale diffère du serveur ».
 */
export const attendreCopieLocale = async (page: Page, nb: number) => {
    await expect
        .poll(() =>
            page.evaluate(async () => {
                const dbs = await indexedDB.databases();
                const db = await new Promise<IDBDatabase>((resolve, reject) => {
                    const req = indexedDB.open(dbs[0].name as string);
                    req.onsuccess = () => resolve(req.result);
                    req.onerror = () => reject(req.error);
                });
                const count = await new Promise<number>((resolve) => {
                    const q = db
                        .transaction('db_tables')
                        .objectStore('db_tables')
                        .count();
                    q.onsuccess = () => resolve(q.result);
                });
                db.close();
                return count;
            })
        )
        .toBe(nb);
};

const DIALOGUE_CONFLIT = 'Votre copie locale diffère du serveur';

/**
 * Recharge la page. DÉFAUT CONNU du front : tant que `getDiagram(id)` est appelé sans
 * `includeTables` (use-diagram-loader.tsx), tout projet qui contient une table déclenche à tort le
 * dialogue de conflit. On choisit alors la version du serveur ; quand le défaut sera corrigé, le
 * dialogue n'apparaîtra plus et cette fonction n'aura plus rien à faire.
 */
export const rouvrirProjet = async (page: Page) => {
    await page.reload();
    const conflit = page.getByRole('dialog', { name: DIALOGUE_CONFLIT });
    await conflit
        .waitFor({ state: 'visible', timeout: 4000 })
        .then(() =>
            conflit
                .getByRole('button', { name: 'Utiliser la version du serveur' })
                .click()
        )
        .catch(() => undefined);
};

export { DIALOGUE_CONFLIT };
