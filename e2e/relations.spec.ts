import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
    RESPONSABLE,
    attendreCopieLocale,
    creerProjet,
    ouvrirImportDump,
    sIdentifier,
} from './helpers';

// Parcours contre le VRAI back : création de relations par le dialogue « Créer une Relation ».
// Prérequis et lancement : voir full-stack.spec.ts (E2E_BACK=1).
test.skip(!process.env.E2E_BACK, 'Back non démarré (définir E2E_BACK=1).');

// Trois tables sans relation : les relations sont créées ensuite dans l'éditeur.
const DUMP_SANS_RELATION = `
CREATE TABLE clients (id INT PRIMARY KEY);
CREATE TABLE fournisseurs (id INT PRIMARY KEY);
CREATE TABLE commandes (id INT PRIMARY KEY, tiers_id INT NOT NULL);
`;

const importerTables = async (page: Page) => {
    await ouvrirImportDump(page);
    const dialogue = page.getByRole('dialog');
    await page.locator('input[type=file]').setInputFiles({
        name: 'dump.sql',
        mimeType: 'application/sql',
        buffer: Buffer.from(DUMP_SANS_RELATION),
    });
    await dialogue.getByRole('combobox').click();
    await page.getByRole('option', { name: 'PostgreSQL' }).click();
    await dialogue
        .getByRole('button', { name: 'Importer', exact: true })
        .click();
    await expect(dialogue).toContainText('Dump importé');
    await dialogue.getByRole('button', { name: 'Fermer' }).first().click();
    await attendreCopieLocale(page, 3);
};

/** Ouvre la liste déroulante (par son texte d'attente) et choisit l'option. */
const choisir = async (page: Page, attente: string, option: string) => {
    await page
        .getByRole('dialog', { name: 'Créer une Relation' })
        .getByText(attente, { exact: true })
        .first()
        .click();
    // Une option de champ affiche aussi son type : « tiers_id (int) ».
    await page
        .getByRole('option', { name: new RegExp(`^${option}( \\(|$)`) })
        .click();
};

/**
 * Crée une relation par le dialogue et renvoie la réponse du back au POST.
 * « Table Principale » est le côté référencé (clé primaire, RG-13), « Table Référencée » celui
 * qui porte la clé étrangère.
 */
const creerRelation = async (
    page: Page,
    principale: { table: string; champ: string },
    referencee: { table: string; champ: string }
) => {
    await page
        .getByRole('button', { name: 'Ajouter une Relation' })
        .first()
        .click();
    await choisir(page, 'Sélectionner une table', principale.table);
    await choisir(page, 'Sélectionner un champ', principale.champ);
    await choisir(page, 'Sélectionner une table', referencee.table);
    await choisir(page, 'Sélectionner un champ', referencee.champ);

    const reponse = page.waitForResponse(
        (r) =>
            r.request().method() === 'POST' &&
            /\/api\/projets\/[^/]+\/relations$/.test(r.url())
    );
    await page
        .getByRole('dialog', { name: 'Créer une Relation' })
        .getByRole('button', { name: 'Créer', exact: true })
        .click();
    const resultat = await reponse;
    // Attendre la fermeture avant d'ouvrir un autre dialogue.
    await expect(
        page.getByRole('dialog', { name: 'Créer une Relation' })
    ).toBeHidden();
    return resultat;
};

test.describe('Relations d’un projet', () => {
    test.beforeEach(async ({ page }) => {
        await sIdentifier(page, RESPONSABLE);
    });

    // Non-régression : le nom par défaut ne reprenait que la table et la colonne de la clé
    // étrangère (`<table>_<colonne>_fk`). Une 2e relation depuis la même colonne portait donc le
    // même nom que la 1re, et le back la refusait (RG-10, nom unique dans le projet). Le nom
    // reprend maintenant les deux côtés : `<table FK>_<colonne FK>_<table référencée>_<colonne>_fk`.
    test('deux relations depuis la même colonne vers deux tables sont acceptées', async ({
        page,
    }) => {
        await creerProjet(page);
        await importerTables(page);

        // Le panneau latéral affiche les tables : on passe à la section des relations.
        await page.getByText('Refs', { exact: true }).first().click();

        const premiere = await creerRelation(
            page,
            { table: 'clients', champ: 'id' },
            { table: 'commandes', champ: 'tiers_id' }
        );
        expect(premiere.status()).toBe(201);
        expect(premiere.request().postDataJSON().name).toBe(
            'commandes_tiers_id_clients_id_fk'
        );

        const seconde = await creerRelation(
            page,
            { table: 'fournisseurs', champ: 'id' },
            { table: 'commandes', champ: 'tiers_id' }
        );
        expect(seconde.status()).toBe(201);
        expect(seconde.request().postDataJSON().name).toBe(
            'commandes_tiers_id_fournisseurs_id_fk'
        );
    });
});
