import { expect, test } from '@playwright/test';
import {
    ajouterTable,
    appeler,
    creerProjet,
    ID_PROJET_SIMULE,
    ouvrirProjetSimule,
    RELECTEUR,
    RESPONSABLE,
    scriptSimule,
    sIdentifier,
    versionSimulee,
} from './helpers';

// API et temps réel simulés, sauf le dernier test, contre le vrai back.

test('les pertes sont confirmées avant de générer la migration', async ({
    page,
}) => {
    const depart = versionSimulee({ statut: 'APPROUVEE' });
    const arrivee = versionSimulee({
        id_version: '3f2b8c1e-0000-4000-8000-0000000000b2',
        numero: 2,
        nom: 'Livraison 2',
        statut: 'APPROUVEE',
    });
    const pertes = [
        {
            code: 'COLONNE_SUPPRIMEE',
            message: 'La colonne clients.email est supprimée.',
            id_element: null,
        },
    ];
    const script = scriptSimule({
        nature: 'MIGRATION',
        nom_fichier: 'boutique_livraison-1_livraison-2_postgresql.sql',
        contenu: 'ALTER TABLE "clients" DROP COLUMN "email";\n',
        id_version_depart: depart.id_version,
        id_version_arrivee: arrivee.id_version,
        pertes,
    });
    const confirmations: boolean[] = [];
    await page.route(
        `**/api/projets/${ID_PROJET_SIMULE}/scripts/migration`,
        (route) => {
            const { pertes_confirmees } = route.request().postDataJSON();
            confirmations.push(pertes_confirmees);
            return pertes_confirmees
                ? route.fulfill({ status: 201, json: script })
                : route.fulfill({
                      status: 409,
                      json: {
                          detail: {
                              code: 'PERTES_A_CONFIRMER',
                              message: 'Des données seraient perdues.',
                              pertes,
                          },
                      },
                  });
        }
    );
    await ouvrirProjetSimule(page, { est_responsable: true }, [
        arrivee,
        depart,
    ]);
    await page.getByRole('menuitem', { name: 'Actions' }).click();
    await page.getByTestId('migration-script-menu-item').click();
    const boite = page.getByTestId('migration-script-dialog');
    await expect(
        boite.getByRole('combobox', { name: 'Version de départ' })
    ).toHaveText('Livraison 1');
    await expect(
        boite.getByRole('combobox', { name: "Version d'arrivée" })
    ).toHaveText('Livraison 2');
    await boite.getByRole('button', { name: 'Générer le script' }).click();

    await expect(boite.getByTestId('losses-to-confirm')).toContainText(
        'La colonne clients.email est supprimée.'
    );
    await expect(boite.getByTestId('script-preview')).toHaveCount(0);
    await boite
        .getByRole('button', { name: 'Confirmer les pertes et générer' })
        .click();
    await expect(boite.getByTestId('script-preview')).toContainText('DROP');
    expect(confirmations).toEqual([false, true]);

    const attente = page.waitForEvent('download');
    await boite.getByRole('button', { name: 'Télécharger le fichier' }).click();
    expect((await attente).suggestedFilename()).toBe(script.nom_fichier);
});

test.describe('Livrer une évolution (vrai back)', () => {
    test.skip(!process.env.E2E_BACK, 'Back non démarré (définir E2E_BACK=1).');

    test('soumettre, approuver, exporter puis migrer', async ({
        page: alice,
        browser,
        baseURL,
    }) => {
        await sIdentifier(alice, RESPONSABLE);
        const idProjet = await creerProjet(alice);
        const api = `/api/projets/${idProjet}`;
        for (const nom of ['clients', 'archives']) {
            await ajouterTable(alice, nom);
            await expect(
                alice.locator('.react-flow__node', { hasText: nom })
            ).toHaveCount(1);
        }
        await appeler(alice, 'post', `${api}/participants`, {
            login: RELECTEUR.login,
            est_concepteur: false,
            est_relecteur: true,
        });
        const creerVersion = (nom: string) =>
            appeler(alice, 'post', `${api}/versions`, {
                nom,
                description: 'Essai',
            });
        await creerVersion('Avant');
        const { diagramme } = await appeler(alice, 'get', api);
        const archives = diagramme.tables.find(
            ({ name }: { name: string }) => name === 'archives'
        );
        await appeler(
            alice,
            'delete',
            `${api}/tables/${archives.id}?confirme_suppression=true`
        );
        await creerVersion('Apres');

        const contexte = await browser.newContext({ baseURL, locale: 'fr-FR' });
        const remi = await contexte.newPage();
        await sIdentifier(remi, RELECTEUR);
        await remi.goto(`/diagrams/${idProjet}`);
        await expect(
            remi.locator('.react-flow__node', { hasText: 'clients' })
        ).toHaveCount(1);

        // Soumettre : le relecteur est prévenu en direct.
        await alice.getByRole('menuitem', { name: 'Actions' }).click();
        await alice
            .getByRole('menuitem', {
                name: 'Consulter une version antérieure…',
            })
            .click();
        await alice.getByTestId('submit-version').first().click();
        await alice.keyboard.press('Escape');
        await remi.getByRole('button', { name: '1 version à relire' }).click();
        await remi.getByRole('button', { name: 'Examiner « Apres »' }).click();
        await remi
            .getByTestId('decide-version-dialog')
            .getByRole('button', { name: 'Approuver' })
            .click();
        await expect(
            alice.getByText(/a approuvé une version/).first()
        ).toBeVisible();

        // Exporter l'état courant, puis migrer d'« Avant » à « Apres ».
        await alice.getByRole('menuitem', { name: 'Actions' }).click();
        await alice.getByTestId('export-script-menu-item').click();
        const exporter = alice.getByTestId('export-script-dialog');
        await exporter.getByRole('radio', { name: 'MySQL' }).check();
        await exporter
            .getByRole('button', { name: 'Générer le script' })
            .click();
        await expect(exporter.getByTestId('script-preview')).toContainText(
            'CREATE TABLE'
        );
        await alice.keyboard.press('Escape');

        await alice.getByRole('menuitem', { name: 'Actions' }).click();
        await alice.getByTestId('migration-script-menu-item').click();
        const migrer = alice.getByTestId('migration-script-dialog');
        await migrer.getByRole('radio', { name: 'MySQL' }).check();
        await migrer
            .getByRole('combobox', { name: 'Version de départ' })
            .click();
        await alice.getByRole('option', { name: 'Avant' }).click();
        await migrer.getByRole('button', { name: 'Générer le script' }).click();
        await expect(migrer.getByTestId('losses-to-confirm')).toContainText(
            'archives'
        );
        await migrer
            .getByRole('button', { name: 'Confirmer les pertes et générer' })
            .click();
        await expect(migrer.getByTestId('script-preview')).toContainText(
            'DROP TABLE'
        );
        await contexte.close();
    });
});
