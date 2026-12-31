import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

export interface Compte {
    login: string;
    mot_de_passe: string;
}

// Comptes de développement du seed du back (db/02_seed.sql).
export const RESPONSABLE: Compte = {
    login: 'responsable',
    mot_de_passe: 'responsable-dev',
};
export const RELECTEUR: Compte = {
    login: 'relecteur',
    mot_de_passe: 'relecteur-dev-1',
};
export const ETRANGER: Compte = {
    login: 'etranger',
    mot_de_passe: 'etranger-dev-12',
};
export const PROJET_SEED = '00000000-0000-0000-0000-0000000000a1';

/**
 * Connecte la page au vrai back, sans passer par le formulaire : la réponse pose
 * le cookie de connexion dans le contexte du navigateur, et l'application s'en
 * sert à son chargement. À appeler avant `page.goto`.
 */
export const sIdentifier = async (page: Page, compte: Compte) => {
    const reponse = await page.request.post('/api/auth/connexion', {
        data: compte,
    });
    expect(reponse.status()).toBe(200);
};

/** Corps « Connexion » du contrat d'API, pour les tests qui simulent le back. */
export const connexionSimulee = (
    login = 'alice',
    id_utilisateur = '00000000-0000-4000-8000-00000000000a'
) => ({
    utilisateur: { id_utilisateur, login },
    jeton_acces: `jeton.de.${login}`,
    jeton_acces_expire_le: new Date(Date.now() + 5 * 60_000).toISOString(),
});

/**
 * Listes que l'éditeur demande de lui-même. Sans elles, ces requêtes atteindraient le vrai back
 * quand il tourne, et leur 401 fermerait la session simulée. À appeler avant les autres routes.
 */
export const simulerListesVides = (page: Page) =>
    page.route(/\/api\/projets\/[^/]+\/(versions|discussions)$/, (route) =>
        route.fulfill({ json: [] })
    );

/** API simulée : compte déjà connecté, sans aucun projet. */
export const simulerConnexion = async (page: Page) => {
    await simulerListesVides(page);
    await page.route('**/api/auth/rafraichir', (route) =>
        route.fulfill({ json: connexionSimulee() })
    );
    await page.route('**/api/projets', (route) =>
        route.request().method() === 'GET'
            ? route.fulfill({ json: [] })
            : route.fallback()
    );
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
 * Recharge la page. Le dialogue de conflit ne s'ouvre que si la copie locale diffère vraiment du
 * serveur (le projet a changé ailleurs) : on choisit alors la version du serveur. Sinon, rien à faire.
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

/** Requête faite par ce compte sans l'éditeur, comme depuis un autre poste. */
export const appeler = async (
    page: Page,
    methode: 'get' | 'post' | 'patch' | 'delete',
    chemin: string,
    data?: object
) => {
    const session = await page.request.post('/api/auth/rafraichir');
    const { jeton_acces } = await session.json();
    const reponse = await page.request[methode](chemin, {
        headers: { Authorization: `Bearer ${jeton_acces}` },
        data,
    });
    expect(reponse.ok()).toBe(true);
    return reponse.json();
};

/** Table du canevas portant ce nom. */
export const noeud = (page: Page, nom: string) =>
    page.locator('.react-flow__node').filter({
        has: page.getByText(nom, { exact: true }),
    });

/** Projet ouvert dans l'éditeur, API et temps réel simulés (aucun back). */
export const ID_PROJET_SIMULE = '3f2b8c1e-0000-4000-8000-000000000001';
export const ouvrirProjetSimule = async (
    page: Page,
    roles: Partial<
        Record<'est_concepteur' | 'est_relecteur' | 'est_responsable', boolean>
    >,
    versions: Record<string, unknown>[]
) => {
    const { utilisateur } = connexionSimulee();
    const participant = {
        ...utilisateur,
        est_concepteur: false,
        est_relecteur: false,
        est_responsable: false,
        ...roles,
    };
    const projet = `**/api/projets/${ID_PROJET_SIMULE}`;
    await simulerConnexion(page);
    await page.route(projet, (route) =>
        route.fulfill({
            json: {
                id_projet: ID_PROJET_SIMULE,
                nom: 'Boutique',
                description: '',
                type_base: 'postgresql',
                numero_sequence: 0,
                diagramme: {
                    id: ID_PROJET_SIMULE,
                    name: 'Boutique',
                    databaseType: 'postgresql',
                    tables: [],
                    relationships: [],
                },
            },
        })
    );
    await page.route(`${projet}/versions`, (route) =>
        route.fulfill({ json: versions })
    );
    let envoyer: (message: string) => void = () => {};
    await page.routeWebSocket(
        new RegExp(`/api/projets/${ID_PROJET_SIMULE}/temps-reel$`),
        (canal) => {
            envoyer = (message) => canal.send(message);
            canal.onMessage((message) => {
                if (String(message).includes('"auth"')) {
                    canal.send(
                        JSON.stringify({
                            type: 'auth_ok',
                            numero_sequence: 0,
                            connectes: [{ ...participant, id_connexion: 'c1' }],
                        })
                    );
                }
            });
        }
    );
    await page.goto(`/diagrams/${ID_PROJET_SIMULE}`);
    // Un menu ouvert avant la fin du chargement se referme : attendre le direct.
    await expect(
        page.getByRole('status').filter({ hasText: 'En direct' })
    ).toBeVisible({ timeout: 20_000 });
    return {
        /** Message du serveur, reçu en direct. */
        recevoir: (message: object) => envoyer(JSON.stringify(message)),
    };
};

/** Version nommée, au format du contrat. */
export const versionSimulee = (champs: Record<string, unknown> = {}) => ({
    id_version: '3f2b8c1e-0000-4000-8000-0000000000b1',
    nature: 'NOMMEE',
    numero: 1,
    nom: 'Livraison 1',
    description: 'Première livraison',
    statut: 'BROUILLON',
    numero_sequence: 1,
    date_creation: '2026-12-01T10:00:00Z',
    date_soumission: null,
    id_soumetteur: null,
    soumetteur: null,
    decision: null,
    ...champs,
});

/** Script généré, au format du contrat. */
export const scriptSimule = (champs: Record<string, unknown> = {}) => ({
    id_script: '3f2b8c1e-0000-4000-8000-0000000000c1',
    nature: 'CREATION',
    dialecte: 'postgresql',
    nom_fichier: 'boutique_livraison-1_postgresql.sql',
    contenu: 'CREATE TABLE "clients" ("id" integer);\n',
    date_generation: '2026-12-31T10:00:00Z',
    id_version_depart: null,
    id_version_arrivee: '3f2b8c1e-0000-4000-8000-0000000000b1',
    pertes: [],
    avertissements: [],
    ...champs,
});
