import { expect, test } from '@playwright/test';
import type { Page, WebSocketRoute } from '@playwright/test';
import {
    ajouterTable,
    appeler,
    connexionSimulee,
    creerProjet,
    noeud,
    RELECTEUR,
    RESPONSABLE,
    sIdentifier,
    simulerConnexion,
} from './helpers';

const ID_PROJET = '3f2b8c1e-0000-4000-8000-000000000001';
const ID_TABLE = '3f2b8c1e-0000-4000-8000-0000000000a1';
const ID_COLONNE = '3f2b8c1e-0000-4000-8000-0000000000c1';
const ALICE = connexionSimulee().utilisateur;
const ZOE = {
    id_utilisateur: '00000000-0000-4000-8000-00000000000b',
    login: 'zoe',
};

interface Message {
    id_message: string;
    nature: string;
    contenu: string | null;
    date_envoi: string;
    id_auteur: string;
    auteur: string;
}
interface Discussion {
    id_discussion: string;
    id_projet: string;
    id_element: string;
    element: object;
    statut: string;
    date_ouverture: string;
    messages: Message[];
}

/**
 * Back simulé, d'après le contrat : le projet a une table `client`, alice est
 * relectrice et zoe a la main. L'éditeur d'alice est donc en lecture seule.
 */
const simulerDiscussions = async (page: Page) => {
    const discussions: Discussion[] = [];
    let canal: WebSocketRoute | undefined;
    let panne = false;
    let numero = 0;

    const ajouterMessage = (
        discussion: Discussion,
        personne: typeof ZOE,
        contenu: string | null,
        nature = 'MESSAGE'
    ) => {
        numero += 1;
        discussion.messages.push({
            id_message: `m${numero}`,
            nature,
            contenu,
            date_envoi: new Date().toISOString(),
            id_auteur: personne.id_utilisateur,
            auteur: personne.login,
        });
    };
    const diffuser = (discussion: Discussion) =>
        canal?.send(JSON.stringify({ type: 'discussion', discussion }));
    const ouvrir = (
        personne: typeof ZOE,
        id_element: string,
        contenu: string
    ) => {
        const discussion: Discussion = {
            id_discussion: `d${discussions.length + 1}`,
            id_projet: ID_PROJET,
            id_element,
            element:
                id_element === ID_TABLE
                    ? { nature: 'TABLE', nom: 'client', nom_table: null }
                    : {
                          nature: 'COLONNE',
                          nom: 'email',
                          nom_table: 'client',
                      },
            statut: 'OUVERTE',
            date_ouverture: new Date().toISOString(),
            messages: [],
        };
        Object.assign(discussion.element, { supprime: false });
        ajouterMessage(discussion, personne, contenu);
        discussions.push(discussion);
        return discussion;
    };

    await simulerConnexion(page);
    await page.route(`**/api/projets/${ID_PROJET}`, (route) =>
        route.fulfill({
            json: {
                id_projet: ID_PROJET,
                nom: 'Boutique',
                description: '',
                type_base: 'postgresql',
                numero_sequence: 0,
                diagramme: {
                    id: ID_PROJET,
                    name: 'Boutique',
                    databaseType: 'postgresql',
                    tables: [
                        {
                            id: ID_TABLE,
                            name: 'client',
                            x: 100,
                            y: 100,
                            fields: [
                                {
                                    id: ID_COLONNE,
                                    name: 'email',
                                    type: { id: 'text', name: 'text' },
                                    primaryKey: false,
                                    unique: false,
                                    nullable: true,
                                    createdAt: 1,
                                },
                            ],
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
    await page.route(
        `**/api/projets/${ID_PROJET}/discussions**`,
        async (route) => {
            const requete = route.request();
            if (requete.method() === 'GET') {
                return route.fulfill({ json: discussions });
            }
            if (panne) {
                return route.fulfill({ status: 503, body: '' });
            }
            const corps = requete.postDataJSON();
            const [, id, action] =
                /discussions\/(\w+)\/(\w+)$/.exec(requete.url()) ?? [];
            const visee = discussions.find((d) => d.id_discussion === id);
            if (visee && action === 'messages') {
                ajouterMessage(visee, ALICE, corps.contenu);
                diffuser(visee);
                return route.fulfill({ status: 201, json: visee });
            }
            const discussion = ouvrir(ALICE, corps.id_element, corps.contenu);
            diffuser(discussion);
            return route.fulfill({ status: 201, json: discussion });
        }
    );
    const roles = {
        est_concepteur: false,
        est_relecteur: true,
        est_responsable: false,
    };
    await page.routeWebSocket('**/temps-reel', (ws) => {
        canal = ws;
        ws.onMessage((message) => {
            if (JSON.parse(String(message)).type === 'auth') {
                ws.send(
                    JSON.stringify({
                        type: 'auth_ok',
                        id_connexion: 'c1',
                        numero_sequence: 0,
                        connectes: [
                            { id_connexion: 'c1', ...ALICE, ...roles },
                            {
                                id_connexion: 'c2',
                                ...ZOE,
                                ...roles,
                                est_concepteur: true,
                            },
                        ],
                        main: { detenteur: ZOE, demandes: [] },
                    })
                );
            }
        });
    });
    await page.goto(`/diagrams/${ID_PROJET}`);
    await expect(noeud(page, 'client')).toHaveCount(1);
    await expect(
        page.getByRole('button', { name: 'zoe a la main' })
    ).toBeVisible();
    return {
        /** Ce que fait zoe, vu par alice. */
        zoeOuvre: (idElement: string, contenu: string) =>
            diffuser(ouvrir(ZOE, idElement, contenu)),
        zoeRepond: (contenu: string) => {
            ajouterMessage(discussions[0], ZOE, contenu);
            diffuser(discussions[0]);
        },
        enPanne: (valeur: boolean) => {
            panne = valeur;
        },
    };
};

const cartes = (page: Page) => page.getByTestId('discussion-card');
/** Bouton au survol de la ligne ; à l'ouverture, le canevas bouge encore. */
const discuterDeLaColonne = (page: Page) =>
    expect(async () => {
        const client = noeud(page, 'client');
        await client.getByText('email').hover({ timeout: 1_000 });
        await client
            .getByRole('button', {
                name: 'Ouvrir une discussion sur client.email',
            })
            .click({ timeout: 1_000 });
    }).toPass();

test.describe('Discussions (API simulée), éditeur en lecture seule', () => {
    test('ouvrir une discussion sur une table puis sur une colonne', async ({
        page,
    }) => {
        await simulerDiscussions(page);

        // Table : menu contextuel du canevas. Le focus va dans le formulaire.
        await noeud(page, 'client')
            .getByText('client')
            .click({ button: 'right' });
        await page
            .getByRole('menuitem', { name: 'Ouvrir une discussion' })
            .click();
        const zone = page.getByLabel('Premier message');
        await expect(zone).toBeFocused();
        await page.keyboard.type('Faut-il garder cette table ?');
        await page.waitForTimeout(400);
        await expect(zone).toBeFocused();
        await page.keyboard.press('ControlOrMeta+Enter');
        await expect(page.getByRole('log')).toContainText(
            'Faut-il garder cette table ?'
        );
        await expect(cartes(page)).toHaveCount(1);
        await expect(
            noeud(page, 'client').getByTestId('discussion-indicator')
        ).toHaveCount(1);

        // Colonne : bouton au survol de sa ligne.
        await discuterDeLaColonne(page);
        await zone.fill('Unique ?');
        await page
            .getByRole('button', { name: 'Ouvrir la discussion' })
            .click();
        await expect(cartes(page)).toHaveCount(1);
        await page.getByRole('button', { name: 'Toutes les' }).click();
        await expect(cartes(page)).toHaveCount(2);
    });

    test('ouvrir depuis la liste des tables', async ({ page }) => {
        await simulerDiscussions(page);
        await page
            .getByRole('button', {
                name: 'Ouvrir une discussion sur client',
                exact: true,
            })
            .last()
            .focus();
        await page.keyboard.press('Enter');
        await expect(page.getByLabel('Premier message')).toBeFocused();
    });

    test('la discussion d’un autre arrive en direct, sans perdre la saisie', async ({
        page,
    }) => {
        const back = await simulerDiscussions(page);
        await discuterDeLaColonne(page);
        const zone = page.getByLabel('Premier message');
        await zone.fill('En cours de saisie');

        back.zoeOuvre(ID_COLONNE, '<b>Obligatoire</b> ?');
        await expect(cartes(page)).toContainText('<b>Obligatoire</b> ?');
        await expect(
            noeud(page, 'client').getByRole('button', {
                name: 'Voir les discussions sur client.email (1 en cours)',
            })
        ).toBeVisible();
        await expect(zone).toHaveValue('En cours de saisie');
        await expect(zone).toBeFocused();

        // Serveur injoignable : le texte reste, et repart ensuite.
        back.enPanne(true);
        await page
            .getByRole('button', { name: 'Ouvrir la discussion' })
            .click();
        await expect(page.getByRole('alert')).toContainText(
            'Votre texte est conservé'
        );
        await expect(zone).toHaveValue('En cours de saisie');
        back.enPanne(false);
        await page
            .getByRole('button', { name: 'Ouvrir la discussion' })
            .click();
        await expect(cartes(page)).toHaveCount(2);
    });

    test('répondre dans une discussion', async ({ page }) => {
        const back = await simulerDiscussions(page);
        back.zoeOuvre(ID_TABLE, 'On la renomme ?');
        await noeud(page, 'client').getByTestId('discussion-indicator').click();
        await page.getByTestId('discussion-toggle').click();
        const zone = page.getByLabel('Votre réponse');
        const messages = page.getByTestId('discussion-message');

        await zone.fill('Oui, « clients »');
        back.zoeRepond('Au pluriel ?');
        await expect(messages).toHaveCount(2);
        await expect(zone).toHaveValue('Oui, « clients »');
        await page
            .getByRole('button', { name: 'Répondre', exact: true })
            .click();
        await expect(messages).toHaveCount(3);
        await expect(messages.last()).toContainText('Oui, « clients »');
        await expect(zone).toHaveValue('');
        await expect(zone).toBeFocused();
    });
});

// Contre le VRAI back. Prérequis et lancement : voir full-stack.spec.ts.
test.describe('Discussions (vrai back)', () => {
    test.skip(!process.env.E2E_BACK, 'Back non démarré (définir E2E_BACK=1).');

    test('un relecteur discute avec le responsable', async ({
        page: alice,
        browser,
        baseURL,
    }) => {
        await sIdentifier(alice, RESPONSABLE);
        const idProjet = await creerProjet(alice);
        await ajouterTable(alice, 'clients');
        await expect(noeud(alice, 'clients')).toHaveCount(1);
        await appeler(alice, 'post', `/api/projets/${idProjet}/participants`, {
            login: RELECTEUR.login,
            est_concepteur: false,
            est_relecteur: true,
        });
        const contexte = await browser.newContext({ baseURL, locale: 'fr-FR' });
        const remi = await contexte.newPage();
        await sIdentifier(remi, RELECTEUR);
        await remi.goto(`/diagrams/${idProjet}`);

        await noeud(remi, 'clients')
            .getByText('clients')
            .click({ button: 'right' });
        await remi
            .getByRole('menuitem', { name: 'Ouvrir une discussion' })
            .click();
        await remi.getByLabel('Premier message').fill('Pourquoi un s ?');
        await remi
            .getByRole('button', { name: 'Ouvrir la discussion' })
            .click();
        await expect(remi.getByRole('log')).toContainText('Pourquoi un s ?');

        await noeud(alice, 'clients')
            .getByTestId('discussion-indicator')
            .click();
        await expect(cartes(alice)).toContainText('Pourquoi un s ?');
        await alice.getByTestId('discussion-toggle').click();
        await alice.getByLabel('Votre réponse').fill('Par convention.');
        await alice
            .getByRole('button', { name: 'Répondre', exact: true })
            .click();
        await expect(remi.getByRole('log')).toContainText('Par convention.');

        await contexte.close();
    });
});
