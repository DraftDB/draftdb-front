import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import {
    connexionSimulee,
    creerProjet,
    simulerConnexion,
    simulerListesVides,
} from './helpers';

const MOT_DE_PASSE = 'motdepasse-e2e-1';

const remplirConnexion = async (
    page: Page,
    login: string,
    motDePasse: string
) => {
    await page.getByLabel('Login').fill(login);
    await page.getByLabel('Mot de passe', { exact: true }).fill(motDePasse);
    await page.getByRole('button', { name: 'Se connecter' }).click();
};

/** Se déconnecte par le menu du compte. */
const seDeconnecter = async (page: Page, login: string) => {
    await page.getByRole('button', { name: `Compte de ${login}` }).click();
    await page.getByRole('menuitem', { name: 'Se déconnecter' }).click();
    await expect(page).toHaveURL('/connexion');
};

// ---------------------------------------------------------------------------
// Contre le VRAI back. Prérequis et lancement : voir full-stack.spec.ts.
// ---------------------------------------------------------------------------

test.describe('Comptes (vrai back)', () => {
    test.skip(!process.env.E2E_BACK, 'Back non démarré (définir E2E_BACK=1).');

    // Un login par test : un compte du seed ne doit jamais être bloqué.
    const nouveauLogin = () =>
        `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    test('inscription, projet, rechargement, déconnexion, retour, mot de passe', async ({
        page,
        browser,
        baseURL,
    }) => {
        test.setTimeout(90_000);
        const login = nouveauLogin();
        // Le nom d'un projet est unique dans toute l'application.
        const nomProjet = `Projet de ${login}`;

        // Inscription : « Mes projets », vide.
        await page.goto('/');
        await expect(page).toHaveURL('/connexion');
        await page.getByRole('link', { name: 'Créer un compte' }).click();
        // Mêmes libellés sur les deux pages : attendre la bonne avant de saisir.
        await expect(
            page.getByRole('heading', { name: 'Créer un compte' })
        ).toBeVisible();
        await page.getByLabel('Login').fill(login);
        await page
            .getByLabel('Mot de passe', { exact: true })
            .fill(MOT_DE_PASSE);
        await page.getByLabel('Confirmer le mot de passe').fill(MOT_DE_PASSE);
        await page.getByRole('button', { name: 'Créer le compte' }).click();
        await expect(page).toHaveURL('/projets');
        await expect(page.getByText('Aucun projet')).toBeVisible();

        // Le cookie de connexion est invisible pour les scripts, et il ne
        // concerne que les routes de compte.
        expect(await page.evaluate(() => document.cookie)).toBe('');
        const cookie = (
            await page.context().cookies(`${baseURL}/api/auth`)
        ).find(({ name }) => name === 'draftdb_refresh');
        expect(cookie).toMatchObject({
            httpOnly: true,
            sameSite: 'Strict',
            path: '/api/auth',
        });

        // Création d'un projet depuis la liste.
        await page.getByRole('button', { name: 'Nouveau projet' }).click();
        await page.getByLabel('Nom', { exact: true }).fill(nomProjet);
        await page.getByRole('button', { name: 'Créer le projet' }).click();
        await expect(page).toHaveURL(/\/diagrams\/[0-9a-f-]{36}$/);
        const adresseProjet = new URL(page.url()).pathname;

        // F5 : toujours connecté, sur la même page.
        await page.reload();
        await expect(
            page.getByRole('button', { name: `Compte de ${login}` })
        ).toBeVisible();
        await expect(page).toHaveURL(adresseProjet);

        // Déconnexion, puis page protégée : connexion avec retour.
        await seDeconnecter(page, login);
        await page.goto(adresseProjet);
        await expect(page).toHaveURL(
            `/connexion?retour=${encodeURIComponent(adresseProjet)}`
        );
        await remplirConnexion(page, login, MOT_DE_PASSE);
        await expect(page).toHaveURL(adresseProjet);

        // Le même compte dans un second navigateur.
        const autreContexte = await browser.newContext({
            baseURL,
            locale: 'fr-FR',
        });
        const autrePage = await autreContexte.newPage();
        await autrePage.goto('/connexion');
        await remplirConnexion(autrePage, login, MOT_DE_PASSE);
        await expect(
            autrePage.getByRole('link', { name: new RegExp(nomProjet) })
        ).toBeVisible();

        // Changement de mot de passe.
        const nouveau = `${MOT_DE_PASSE}-bis`;
        await page.goto('/compte');
        await page.getByLabel('Mot de passe actuel').fill(MOT_DE_PASSE);
        await page
            .getByLabel('Nouveau mot de passe', { exact: true })
            .fill(nouveau);
        await page
            .getByLabel('Confirmer le nouveau mot de passe')
            .fill(nouveau);
        await page
            .getByRole('button', { name: 'Changer le mot de passe' })
            .click();
        await expect(page.getByRole('status')).toContainText(
            'Mot de passe changé'
        );
        await expect(page.getByLabel('Mot de passe actuel')).toHaveValue('');

        // Celui-ci reste connecté, l'autre navigateur est coupé.
        await page.reload();
        await expect(page).toHaveURL('/compte');
        await autrePage.reload();
        await expect(autrePage).toHaveURL('/connexion?retour=%2Fprojets');
        await autreContexte.close();

        // Ancien mot de passe refusé, nouveau accepté.
        await seDeconnecter(page, login);
        await remplirConnexion(page, login, MOT_DE_PASSE);
        await expect(page.getByRole('alert')).toContainText(
            'Login ou mot de passe incorrect.'
        );
        await remplirConnexion(page, login, nouveau);
        await expect(page).toHaveURL('/projets');
    });

    test('cinq échecs bloquent le compte, même avec le bon mot de passe', async ({
        page,
    }) => {
        const login = nouveauLogin();
        const inscription = await page.request.post('/api/auth/inscription', {
            data: { login, mot_de_passe: MOT_DE_PASSE },
        });
        expect(inscription.status()).toBe(201);
        await page.request.post('/api/auth/deconnexion');
        for (let essai = 0; essai < 5; essai += 1) {
            const refus = await page.request.post('/api/auth/connexion', {
                data: { login, mot_de_passe: 'mauvais' },
            });
            expect([401, 429]).toContain(refus.status());
        }

        await page.goto('/connexion');
        await remplirConnexion(page, login, MOT_DE_PASSE);

        await expect(page.getByRole('alert')).toContainText(
            /ce compte est bloqué jusqu'à \d{2}:\d{2}/
        );
        await expect(page).toHaveURL('/connexion');
    });
});

// ---------------------------------------------------------------------------
// API simulée : aucun back nécessaire.
// ---------------------------------------------------------------------------

/**
 * Back simulé pour tout le navigateur : `connecte` joue le rôle du cookie.
 * Le login choisit le compte, donc son identifiant.
 */
const simulerBack = async (context: BrowserContext) => {
    const back = { connecte: undefined as string | undefined };
    const idDe = (login: string) =>
        `00000000-0000-4000-8000-${login === 'alice' ? 'a'.repeat(12) : 'b'.repeat(12)}`;
    await context.route('**/api/auth/*', async (route) => {
        const action = new URL(route.request().url()).pathname.split('/').pop();
        if (action === 'deconnexion') {
            back.connecte = undefined;
            return route.fulfill({ status: 204 });
        }
        if (action === 'connexion') {
            back.connecte = route.request().postDataJSON().login as string;
        }
        return back.connecte
            ? route.fulfill({
                  json: connexionSimulee(back.connecte, idDe(back.connecte)),
              })
            : route.fulfill({ status: 401, json: { detail: 'Non connecté' } });
    });
    await context.route('**/api/projets', (route) =>
        route.fulfill({ json: [] })
    );
    return back;
};

test.describe('Comptes (API simulée)', () => {
    test('serveur injoignable au chargement : « Réessayer » reprend la page', async ({
        page,
    }) => {
        await page.route('**/api/auth/rafraichir', (route) => route.abort());
        await page.goto('/projets');
        await expect(page.getByText('Serveur injoignable')).toBeVisible();
        await expect(page).toHaveURL('/projets');

        await page.unroute('**/api/auth/rafraichir');
        await simulerConnexion(page);
        await page.getByRole('button', { name: 'Réessayer' }).click();
        await expect(page.getByText('Aucun projet')).toBeVisible();
    });

    test('réseau coupé pendant la connexion : le dit et garde la saisie', async ({
        page,
        context,
    }) => {
        await simulerBack(context);
        await page.goto('/connexion');
        await page.route('**/api/auth/connexion', (route) => route.abort());
        await remplirConnexion(page, 'alice', MOT_DE_PASSE);
        await expect(page.getByRole('alert')).toContainText(
            'Le serveur est injoignable'
        );
        await expect(page.getByLabel('Login')).toHaveValue('alice');
    });

    for (const retour of [
        '//pirate.example',
        '/\\pirate.example',
        '/.//pirate.example',
        'https://pirate.example/projets',
        'javascript:alert(1)',
        '/connexion',
    ]) {
        test(`retour refusé : ${retour}`, async ({ page, context }) => {
            await simulerBack(context);
            await page.goto(`/connexion?retour=${encodeURIComponent(retour)}`);
            await remplirConnexion(page, 'alice', MOT_DE_PASSE);
            await expect(page).toHaveURL('/projets');
        });
    }

    test('page protégée : connexion, puis retour à cette page', async ({
        page,
        context,
    }) => {
        await simulerBack(context);
        await page.goto('/compte');
        await expect(page).toHaveURL('/connexion?retour=%2Fcompte');
        await remplirConnexion(page, 'alice', MOT_DE_PASSE);
        await expect(page).toHaveURL('/compte');
        // Le jeton n'est écrit nulle part dans le navigateur.
        const stockage = await page.evaluate(() =>
            JSON.stringify([{ ...localStorage }, { ...sessionStorage }])
        );
        expect(stockage).not.toContain('jeton.de.alice');
    });

    test('se déconnecter vaut pour tous les onglets', async ({
        page,
        context,
    }) => {
        const back = await simulerBack(context);
        back.connecte = 'alice';
        const autreOnglet = await context.newPage();
        await autreOnglet.goto('/compte');
        await page.goto('/projets');
        await expect(
            autreOnglet.getByText('Connecté en tant que alice')
        ).toBeVisible();

        await seDeconnecter(page, 'alice');
        await expect(autreOnglet).toHaveURL('/connexion');
    });

    test('déconnexion sans réponse du serveur : session vidée, et signalé', async ({
        page,
        context,
    }) => {
        const back = await simulerBack(context);
        back.connecte = 'alice';
        await page.goto('/projets');
        await page.route('**/api/auth/deconnexion', (route) => route.abort());
        await seDeconnecter(page, 'alice');
        await expect(page.getByRole('alert')).toContainText(
            'Déconnexion incomplète'
        );
    });

    for (const [ecran, viewport] of [
        ['bureau', { width: 1280, height: 800 }],
        ['mobile', { width: 390, height: 844 }],
    ] as const) {
        test(`menu du compte dans la barre de l’éditeur (${ecran})`, async ({
            page,
            context,
        }) => {
            await page.setViewportSize(viewport);
            const back = await simulerBack(context);
            back.connecte = 'alice';
            await simulerProjet(page);
            await page.goto(`/diagrams/${ID_PROJET}`);
            await page.getByRole('button', { name: 'Compte de alice' }).click();
            await page.getByRole('menuitem', { name: 'Mon compte' }).click();
            await expect(page).toHaveURL('/compte');
        });
    }

    test('autre compte : copies du serveur supprimées, diagrammes locaux gardés ; « Nouveau projet » ouvre la boîte', async ({
        page,
        context,
    }) => {
        const back = await simulerBack(context);
        back.connecte = 'alice';
        await simulerProjet(page);

        // Le projet créé devient le dernier projet ouvert, avec sa copie locale.
        await creerProjet(page);
        // Le serveur simulé répond avec une table que la copie n'a pas encore.
        await page
            .getByRole('button', { name: 'Utiliser la version du serveur' })
            .click();
        await expect
            .poll(async () => (await lireBase(page)).db_tables)
            .toEqual([ID_PROJET]);
        await ajouterDiagrammeLocal(page);

        // Même compte : la boîte s'ouvre malgré ce dernier projet.
        await page.goto('/projets');
        await page.getByRole('button', { name: 'Nouveau projet' }).click();
        await expect(
            page.getByRole('heading', { name: 'Nouveau projet' })
        ).toBeVisible();
        await expect(page).toHaveURL('/');
        await page.getByRole('button', { name: 'Mes projets' }).click();
        await expect(page).toHaveURL('/projets');

        await seDeconnecter(page, 'alice');
        await remplirConnexion(page, 'alice', MOT_DE_PASSE);
        await expect(page).toHaveURL('/projets');
        expect(await lireBase(page)).toMatchObject({
            diagrams: [ID_PROJET, 'local1234'],
            dernier: ID_PROJET,
        });

        await seDeconnecter(page, 'alice');
        await remplirConnexion(page, 'bob', MOT_DE_PASSE);
        await expect(page).toHaveURL('/projets');
        expect(await lireBase(page)).toEqual({
            diagrams: ['local1234'],
            db_tables: ['local1234'],
            dernier: '',
            cles: [],
        });
    });
});

const ID_PROJET = '3f2b8c1e-0000-4000-8000-000000000001';

/** Création et ouverture d'un projet qui contient une table. */
const simulerProjet = async (page: Page) => {
    await simulerListesVides(page);
    const projet = {
        id_projet: ID_PROJET,
        nom: 'Boutique',
        description: 'Secret de alice',
        type_base: 'generic',
        numero_sequence: 1,
    };
    await page.route('**/api/projets', (route) =>
        route.request().method() === 'POST'
            ? route.fulfill({ status: 201, json: projet })
            : route.fallback()
    );
    await page.route(`**/api/projets/${ID_PROJET}`, (route) =>
        route.fulfill({
            json: {
                ...projet,
                diagramme: {
                    id: ID_PROJET,
                    name: projet.nom,
                    databaseType: 'generic',
                    tables: [
                        {
                            id: 't1',
                            name: 'clients',
                            x: 0,
                            y: 0,
                            fields: [],
                            indexes: [],
                            color: '#8eb7ff',
                            isView: false,
                            createdAt: 1,
                        },
                    ],
                    relationships: [],
                },
            },
        })
    );
};

/** Diagrammes présents dans IndexedDB, dernier diagramme et clés par projet. */
const lireBase = (page: Page) =>
    page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
            const req = indexedDB.open('ChartDB');
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
        const lire = (table: string) =>
            new Promise<Record<string, string>[]>((resolve, reject) => {
                const req = db.transaction(table).objectStore(table).getAll();
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
            });
        const contenu = {
            diagrams: (await lire('diagrams')).map(({ id }) => id).sort(),
            db_tables: (await lire('db_tables'))
                .map(({ diagramId }) => diagramId)
                .sort(),
            dernier: (await lire('config'))[0]?.defaultDiagramId,
            cles: Object.keys(localStorage).filter((cle) =>
                cle.startsWith('draftdb_projet_description:')
            ),
        };
        db.close();
        return contenu;
    });

/** Diagramme purement local (id non UUID), comme en crée ChartDB. */
const ajouterDiagrammeLocal = (page: Page) =>
    page.evaluate(async () => {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
            const req = indexedDB.open('ChartDB');
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
        await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(['diagrams', 'db_tables'], 'readwrite');
            tx.objectStore('diagrams').add({
                id: 'local1234',
                name: 'Local',
                databaseType: 'generic',
                createdAt: new Date(),
                updatedAt: new Date(),
            });
            tx.objectStore('db_tables').add({
                id: 'tl1',
                diagramId: 'local1234',
                name: 'locale',
                x: 0,
                y: 0,
                fields: [],
                indexes: [],
                color: '#8eb7ff',
                isView: false,
                createdAt: 1,
            });
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
        db.close();
    });
