import { expect, test } from '@playwright/test';
import {
    PROJET_SEED,
    RELECTEUR,
    RESPONSABLE,
    ajouterTable,
    DIALOGUE_CONFLIT,
    attendreCopieLocale,
    creerProjet,
    demanderSuppressionTable,
    rouvrirProjet,
    sIdentifier,
} from './helpers';

// Parcours contre le VRAI back (CU 2.1 « Ajouter une table » et CU 2.3 « Supprimer une table »).
// Prérequis et lancement : voir full-stack.spec.ts (E2E_BACK=1).
test.skip(!process.env.E2E_BACK, 'Back non démarré (définir E2E_BACK=1).');

test.describe('Tables d’un projet', () => {
    test.beforeEach(async ({ page }) => {
        await sIdentifier(page, RESPONSABLE);
    });

    test('ajouter une table l’affiche dans la liste et sur le canevas', async ({
        page,
    }) => {
        await creerProjet(page);
        await expect(page.getByText('Aucune table')).toBeVisible();

        await ajouterTable(page, 'clients');

        await expect(page.getByText('Aucune table')).toBeHidden();
        await expect(
            page.getByText('clients', { exact: true }).first()
        ).toBeVisible();
    });

    test('la table ajoutée est conservée après rechargement de la page', async ({
        page,
    }) => {
        await creerProjet(page);
        await ajouterTable(page, 'commandes');
        await expect(
            page.getByText('commandes', { exact: true }).first()
        ).toBeVisible();

        await attendreCopieLocale(page, 1);
        await rouvrirProjet(page);

        await expect(
            page.getByText('commandes', { exact: true }).first()
        ).toBeVisible();
    });

    // DÉFAUT CONNU : `getDiagram` est appelé sans `includeTables` dans use-diagram-loader.tsx, donc la
    // copie locale est comparée sans ses tables. Ce test décrit le comportement attendu ; il est marqué
    // « échec attendu ». Dès que le défaut est corrigé, Playwright signale qu'il passe : retirer test.fail.
    test('rouvrir un projet non modifié ne propose pas de choix de version', async ({
        page,
    }) => {
        test.fail(
            true,
            'Faux conflit « copie locale diffère du serveur » dès qu’un projet a une table'
        );
        await creerProjet(page);
        await ajouterTable(page, 'commandes');
        await attendreCopieLocale(page, 1);

        await page.reload();

        await expect(
            page.getByRole('dialog', { name: DIALOGUE_CONFLIT })
        ).toBeHidden();
        await expect(
            page.getByText('commandes', { exact: true }).first()
        ).toBeVisible();
    });

    test('le nom de la table est contrôlé avant l’envoi', async ({ page }) => {
        await creerProjet(page);
        await ajouterTable(page, 'clients');
        await expect(
            page.getByText('clients', { exact: true }).first()
        ).toBeVisible();

        // Doublon
        await page
            .getByRole('button', { name: 'Ajouter une Table' })
            .first()
            .click();
        const nom = page.getByLabel('Nom', { exact: true });
        await nom.fill('clients');
        await expect(page.getByRole('alert')).toHaveText(
            'Une table portant ce nom existe déjà dans ce schéma'
        );
        await expect(
            page.getByRole('button', { name: 'Créer', exact: true })
        ).toBeDisabled();

        // Vide
        await nom.fill('');
        await expect(page.getByRole('alert')).toHaveText(
            'Le nom ne peut pas être vide'
        );
    });

    test('supprimer une table demande une confirmation puis la retire', async ({
        page,
    }) => {
        await creerProjet(page);
        await ajouterTable(page, 'clients');
        await expect(
            page.getByText('clients', { exact: true }).first()
        ).toBeVisible();

        await demanderSuppressionTable(page);

        // 1er appel sans confirmation : le serveur répond 409 et liste les liens concernés
        const dialogue = page.getByRole('alertdialog');
        await expect(dialogue).toContainText(
            'Supprimer la table « clients » ?'
        );
        await expect(dialogue).toContainText('clients_pkey');

        await dialogue
            .getByRole('button', { name: 'Supprimer', exact: true })
            .click();

        await expect(page.getByText('Aucune table')).toBeVisible();
    });

    test('annuler la suppression laisse la table en place', async ({
        page,
    }) => {
        await creerProjet(page);
        await ajouterTable(page, 'clients');
        await expect(
            page.getByText('clients', { exact: true }).first()
        ).toBeVisible();

        await demanderSuppressionTable(page);
        await page
            .getByRole('alertdialog')
            .getByRole('button', { name: 'Annuler', exact: true })
            .click();

        await expect(page.getByRole('alertdialog')).toBeHidden();
        await expect(
            page.getByText('clients', { exact: true }).first()
        ).toBeVisible();
    });
});

test('un relecteur ne peut pas modifier le schéma (403)', async ({ page }) => {
    await sIdentifier(page, RELECTEUR);
    await page.goto(`/diagrams/${PROJET_SEED}`);
    await expect(
        page.getByRole('button', { name: 'Ajouter une Table' }).first()
    ).toBeVisible();

    await ajouterTable(page, `refusee_${Date.now()}`);

    await expect(
        page.getByText("Impossible d'ajouter la table", { exact: true })
    ).toBeVisible();
    await expect(
        page.getByText('Seul un concepteur du projet peut modifier le schéma', {
            exact: true,
        })
    ).toBeVisible();
});
