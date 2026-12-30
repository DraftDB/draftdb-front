import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import {
    ajouterTable,
    creerProjet,
    demanderSuppressionTable,
    DIALOGUE_CONFLIT,
    ETRANGER,
    ouvrirImportDump,
    RESPONSABLE,
    sIdentifier,
} from './helpers';

// Contre le VRAI back. Prérequis et lancement : voir full-stack.spec.ts.

test.skip(!process.env.E2E_BACK, 'Back non démarré (définir E2E_BACK=1).');

/** Requête faite par ce compte sans l'éditeur, comme depuis un autre poste. */
const appeler = async (
    page: Page,
    methode: 'get' | 'post' | 'patch',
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

/** Identifiant au format de l'éditeur : 25 caractères. */
const idElement = () => crypto.randomUUID().replaceAll('-', '').slice(0, 25);

const noeud = (page: Page, nom: string) =>
    page.locator('.react-flow__node').filter({
        has: page.getByText(nom, { exact: true }),
    });
const aretes = (page: Page) => page.locator('.react-flow__edge');
const enDirect = (page: Page) =>
    page.getByRole('button', {
        name: /^Personnes en ligne : \w+, \w+\. En direct$/,
    });

/** Un projet ouvert par deux concepteurs, chacun dans son navigateur. */
const ouvrirADeux = async (
    alice: Page,
    browser: Browser,
    baseURL: string | undefined
) => {
    await sIdentifier(alice, RESPONSABLE);
    const idProjet = await creerProjet(alice);
    const projet = `/api/projets/${idProjet}`;
    await appeler(alice, 'post', `${projet}/participants`, {
        login: ETRANGER.login,
        est_concepteur: true,
        est_relecteur: false,
    });
    const contexte = await browser.newContext({ baseURL, locale: 'fr-FR' });
    const bob = await contexte.newPage();
    await sIdentifier(bob, ETRANGER);
    await bob.goto(`/diagrams/${idProjet}`);
    await expect(enDirect(alice)).toBeVisible();
    await expect(enDirect(bob)).toBeVisible();
    return { projet, contexte, bob };
};

test('tables, colonnes et relations en direct, coupure comprise', async ({
    page: alice,
    browser,
    baseURL,
}) => {
    test.setTimeout(120_000);
    const { projet, contexte, bob } = await ouvrirADeux(
        alice,
        browser,
        baseURL
    );

    // Chacun voit la table de l'autre, une seule fois.
    await ajouterTable(alice, 'clients');
    await expect(noeud(bob, 'clients')).toHaveCount(1);
    await expect(noeud(alice, 'clients')).toHaveCount(1);
    await ajouterTable(bob, 'commandes');
    await expect(noeud(alice, 'commandes')).toHaveCount(1);
    await expect(noeud(bob, 'commandes')).toHaveCount(1);

    const { diagramme } = await appeler(alice, 'get', projet);
    const [clients, commandes] = ['clients', 'commandes'].map((nom) =>
        diagramme.tables.find(({ name }: { name: string }) => name === nom)
    );
    const modifier = (idTable: string, changement: object) =>
        appeler(bob, 'patch', `${projet}/tables/${idTable}`, changement);

    // Une modification arrive pendant qu'Alice tient une table : elle ne la
    // lâche pas, et la table reste où elle la pose.
    const gauche = async (nom: string) =>
        (await noeud(alice, nom).boundingBox())!.x;
    const depart = (await noeud(alice, 'commandes').boundingBox())!;
    const x = depart.x + depart.width / 2;
    const y = depart.y + 15;
    await alice.mouse.move(x, y);
    await alice.mouse.down();
    await alice.mouse.move(x + 60, y + 40, { steps: 5 });
    await expect.poll(() => gauche('commandes')).toBeGreaterThan(depart.x + 30);
    const enMain = await gauche('commandes');
    await modifier(clients.id, { nature: 'renommer_table', name: 'acheteurs' });
    await expect(noeud(alice, 'acheteurs')).toHaveCount(1);
    expect(await gauche('commandes')).toBeCloseTo(enMain, 0);
    await alice.mouse.move(x + 120, y + 80, { steps: 5 });
    await expect.poll(() => gauche('commandes')).toBeGreaterThan(enMain + 30);
    await alice.mouse.up();
    const pose = await gauche('commandes');
    await modifier(commandes.id, { nature: 'renommer_table', name: 'achats' });
    await expect(noeud(alice, 'achats')).toHaveCount(1);
    expect(await gauche('achats')).toBeCloseTo(pose, 0);

    // Annuler ce déplacement après coup : le direct continue.
    const zone = (await noeud(alice, 'achats').boundingBox())!;
    await alice.mouse.move(zone.x + zone.width / 2, zone.y + 15);
    await alice.mouse.down();
    await alice.mouse.move(zone.x + zone.width / 2 + 80, zone.y + 15, {
        steps: 5,
    });
    await alice.mouse.up();
    await expect.poll(() => gauche('achats')).toBeGreaterThan(pose + 30);
    await expect(
        alice.locator('.react-flow__node.selected').filter({
            hasText: 'achats',
        })
    ).toHaveCount(1);
    await alice.locator('button:has(svg.lucide-undo)').first().click();
    await expect.poll(() => gauche('achats')).toBeCloseTo(pose, 0);
    await expect(enDirect(alice)).toBeVisible();

    // Colonne puis relation.
    const idColonne = idElement();
    await modifier(commandes.id, {
        nature: 'ajouter_colonne',
        field: {
            id: idColonne,
            name: 'acheteur_id',
            type: clients.fields[0].type,
            primaryKey: false,
            unique: false,
            nullable: true,
            createdAt: Date.now(),
        },
    });
    await expect(
        noeud(alice, 'achats').getByText('acheteur_id', { exact: true })
    ).toBeVisible();
    await appeler(bob, 'post', `${projet}/relations`, {
        id: idElement(),
        name: 'fk_acheteur',
        sourceTableId: commandes.id,
        sourceFieldId: idColonne,
        targetTableId: clients.id,
        targetFieldId: clients.fields[0].id,
        sourceCardinality: 'many',
        targetCardinality: 'one',
    });
    await expect(aretes(alice)).toHaveCount(1);
    await expect(aretes(bob)).toHaveCount(1);

    // Bob est coupé : il rattrape à son retour ce qu'Alice a fait.
    await contexte.setOffline(true);
    await expect(
        bob.getByRole('button', { name: /Reconnexion…$/ })
    ).toBeVisible();
    await ajouterTable(alice, 'factures');
    await expect(noeud(alice, 'factures')).toHaveCount(1);
    await contexte.setOffline(false);
    await expect(noeud(bob, 'factures')).toHaveCount(1, { timeout: 40_000 });

    // Alice supprime une table : Bob est prévenu, la relation part avec elle.
    await expect(
        alice.locator('button:has(svg.lucide-ellipsis-vertical)').first()
    ).toBeVisible();
    await demanderSuppressionTable(alice);
    await alice
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Supprimer', exact: true })
        .click();
    await expect(
        bob.getByText('responsable vient de la supprimer du projet.', {
            exact: true,
        })
    ).toBeVisible();
    await expect(bob.locator('.react-flow__node')).toHaveCount(2);
    await expect(alice.locator('.react-flow__node')).toHaveCount(2);
    await expect(aretes(bob)).toHaveCount(0);

    // La copie locale de Bob a suivi : rien à choisir en rouvrant.
    await bob.reload();
    await expect(enDirect(bob)).toBeVisible();
    await expect(
        bob.getByRole('dialog', { name: DIALOGUE_CONFLIT })
    ).toBeHidden();
    await expect(bob.locator('.react-flow__node')).toHaveCount(2);
    await contexte.close();
});

test('import de dump en direct, puis schéma en pause', async ({
    page: alice,
    browser,
    baseURL,
}) => {
    test.setTimeout(90_000);
    const { contexte, bob } = await ouvrirADeux(alice, browser, baseURL);

    await ouvrirImportDump(alice);
    const dialogue = alice.getByRole('dialog');
    await alice.locator('input[type=file]').setInputFiles({
        name: 'dump.sql',
        mimeType: 'application/sql',
        buffer: Buffer.from(
            `CREATE TABLE livres (id SERIAL PRIMARY KEY, titre VARCHAR(100));
             CREATE TABLE prets (id SERIAL PRIMARY KEY, livre_id INT NOT NULL REFERENCES livres(id));`
        ),
    });
    await expect(dialogue.getByRole('combobox')).toHaveText('PostgreSQL');
    await dialogue
        .getByRole('button', { name: 'Importer', exact: true })
        .click();
    await expect(dialogue).toContainText('Dump importé');
    await dialogue.getByRole('button', { name: 'Fermer' }).first().click();

    await expect(
        bob.getByText('Schéma remplacé par un import', { exact: true })
    ).toBeVisible();
    for (const page of [alice, bob]) {
        await expect(noeud(page, 'livres')).toHaveCount(1);
        await expect(noeud(page, 'prets')).toHaveCount(1);
        await expect(aretes(page)).toHaveCount(1);
        await expect(enDirect(page)).toBeVisible();
    }

    // Bob vide son éditeur, pas le serveur : il ne suit plus, et le voit.
    await bob.getByRole('menuitem', { name: 'Édition', exact: true }).click();
    await bob.getByRole('menuitem', { name: 'Effacer', exact: true }).click();
    await bob
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Effacer', exact: true })
        .click();
    await expect(
        bob.getByRole('button', { name: /Schéma en pause$/ })
    ).toBeVisible();
    await ajouterTable(alice, 'auteurs');
    await expect(noeud(alice, 'auteurs')).toHaveCount(1);
    await expect(bob.locator('.react-flow__node')).toHaveCount(0);

    // En rouvrant, la version du serveur relance le direct.
    await bob.reload();
    await bob
        .getByRole('dialog', { name: DIALOGUE_CONFLIT })
        .getByRole('button', { name: 'Utiliser la version du serveur' })
        .click();
    await expect(noeud(bob, 'auteurs')).toHaveCount(1);
    await expect(enDirect(bob)).toBeVisible();
    await contexte.close();
});
