import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import {
    ajouterTable,
    appeler,
    type Compte,
    creerProjet,
    ETRANGER,
    noeud,
    RELECTEUR,
    RESPONSABLE,
    sIdentifier,
} from './helpers';

// Contre le VRAI back. Prérequis et lancement : voir full-stack.spec.ts.

test.skip(!process.env.E2E_BACK, 'Back non démarré (définir E2E_BACK=1).');

/** Place sur le canevas : la même pour tous, quels que soient zoom et cadrage. */
const place = (page: Page, nom: string) =>
    noeud(page, nom).evaluate((element: HTMLElement) => {
        const { e, f } = new DOMMatrix(element.style.transform);
        return { x: Math.round(e), y: Math.round(f) };
    });
const x = async (page: Page, nom: string) => (await place(page, nom)).x;

const enLigne = (page: Page, nb: number) =>
    page.getByRole('button', {
        name: new RegExp(
            `^Personnes en ligne : \\w+(, \\w+){${nb - 1}}\\. En direct$`
        ),
    });

/** Prend une table par son titre et la déplace, sans la lâcher. */
const prendre = async (page: Page, nom: string, dx: number, dy = 0) => {
    const zone = (await noeud(page, nom).boundingBox())!;
    const depart = { x: zone.x + zone.width / 2, y: zone.y + 12 };
    await page.mouse.move(depart.x, depart.y);
    await page.mouse.down();
    await page.mouse.move(depart.x + dx, depart.y + dy, { steps: 8 });
};

/** Le cadrage automatique est fini : une table prise ne glisse pas dessous. */
const immobile = async (page: Page, nom: string) => {
    let avant = '';
    await expect
        .poll(
            async () => {
                const zone = JSON.stringify(
                    await noeud(page, nom).boundingBox()
                );
                const stable = zone === avant;
                avant = zone;
                return stable;
            },
            { intervals: [400] }
        )
        .toBe(true);
};

const toutAfficher = (page: Page) =>
    page
        .locator('button:has(svg.lucide-scan)')
        .first()
        .click({ timeout: 5_000 });

const ouvrir = async (
    browser: Browser,
    baseURL: string | undefined,
    compte: Compte,
    idProjet: string
) => {
    const contexte = await browser.newContext({ baseURL, locale: 'fr-FR' });
    const page = await contexte.newPage();
    await sIdentifier(page, compte);
    await page.goto(`/diagrams/${idProjet}`);
    return { contexte, page };
};

const inviter = (page: Page, idProjet: string, compte: Compte, role: object) =>
    appeler(page, 'post', `/api/projets/${idProjet}/participants`, {
        login: compte.login,
        est_concepteur: false,
        est_relecteur: false,
        ...role,
    });

test('déplacements, curseurs, annulation et relecteur', async ({
    page: alice,
    browser,
    baseURL,
}) => {
    test.setTimeout(60_000);
    await sIdentifier(alice, RESPONSABLE);
    const idProjet = await creerProjet(alice);
    const projet = `/api/projets/${idProjet}`;
    await ajouterTable(alice, 'clients');
    await expect(noeud(alice, 'clients')).toHaveCount(1);
    await inviter(alice, idProjet, ETRANGER, { est_concepteur: true });
    await inviter(alice, idProjet, RELECTEUR, { est_relecteur: true });
    const { page: bob, contexte: chezBob } = await ouvrir(
        browser,
        baseURL,
        ETRANGER,
        idProjet
    );
    const { page: remi, contexte: chezRemi } = await ouvrir(
        browser,
        baseURL,
        RELECTEUR,
        idProjet
    );
    for (const page of [alice, bob, remi]) {
        await expect(enLigne(page, 3)).toBeVisible();
        await immobile(page, 'clients');
    }

    // Pendant le geste, avant tout enregistrement.
    const depart = await place(alice, 'clients');
    await prendre(alice, 'clients', 100, 60);
    const enMain = await place(alice, 'clients');
    expect(enMain.x).toBeGreaterThan(depart.x + 50);
    for (const page of [bob, remi]) {
        await expect.poll(() => place(page, 'clients')).toEqual(enMain);
        await expect(page.getByTestId('curseur-distant')).toHaveText(
            'responsable'
        );
        await expect(page.getByTestId('selection-distante')).toHaveText(
            'responsable'
        );
    }
    expect((await appeler(bob, 'get', projet)).numero_sequence).toBe(1);
    // Souris immobile : la table ne revient pas à sa place.
    await alice.waitForTimeout(6_000);
    expect(await place(bob, 'clients')).toEqual(enMain);

    // Au relâchement : une seule opération, et la place est gardée.
    await alice.mouse.up();
    await expect
        .poll(async () => {
            const { numero_sequence, diagramme } = await appeler(
                bob,
                'get',
                projet
            );
            return [numero_sequence, Math.round(diagramme.tables[0].x)];
        })
        .toEqual([2, enMain.x]);
    await bob.reload();
    await expect(enLigne(bob, 3)).toBeVisible();
    await expect.poll(() => place(bob, 'clients')).toEqual(enMain);

    // Bob renomme la table ; Alice annule quand même son déplacement.
    const { diagramme } = await appeler(bob, 'get', projet);
    await appeler(bob, 'patch', `${projet}/tables/${diagramme.tables[0].id}`, {
        nature: 'renommer_table',
        name: 'acheteurs',
    });
    await expect(noeud(alice, 'acheteurs')).toHaveCount(1);
    await alice.locator('button:has(svg.lucide-undo)').first().click();
    for (const page of [alice, bob, remi]) {
        await expect.poll(() => place(page, 'acheteurs')).toEqual(depart);
    }

    // Le relecteur voit tout, et ne déplace rien.
    await immobile(remi, 'acheteurs');
    await prendre(remi, 'acheteurs', 80);
    await remi.mouse.up();
    expect(await place(remi, 'acheteurs')).toEqual(depart);
    expect((await appeler(bob, 'get', projet)).numero_sequence).toBe(4);

    // Bob est coupé en plein geste : la table revient, son curseur disparaît.
    await immobile(bob, 'acheteurs');
    await prendre(bob, 'acheteurs', 120);
    await expect
        .poll(() => x(alice, 'acheteurs'))
        .toBeGreaterThan(depart.x + 50);
    await chezBob.setOffline(true);
    await expect
        .poll(() => place(alice, 'acheteurs'), { timeout: 15_000 })
        .toEqual(depart);
    await expect(
        alice.getByTestId('curseur-distant').filter({ hasText: 'etranger' })
    ).toHaveCount(0);
    await chezBob.close();
    await chezRemi.close();
});

test('organisation automatique et zone', async ({
    page: alice,
    browser,
    baseURL,
}) => {
    test.setTimeout(60_000);
    await sIdentifier(alice, RESPONSABLE);
    const idProjet = await creerProjet(alice);
    const projet = `/api/projets/${idProjet}`;
    for (const nom of ['clients', 'commandes']) {
        await ajouterTable(alice, nom);
        await expect(noeud(alice, nom)).toHaveCount(1);
    }
    await inviter(alice, idProjet, ETRANGER, { est_concepteur: true });
    const { page: bob, contexte: chezBob } = await ouvrir(
        browser,
        baseURL,
        ETRANGER,
        idProjet
    );
    await expect(enLigne(bob, 2)).toBeVisible();
    await expect(enLigne(alice, 2)).toBeVisible();
    await immobile(bob, 'clients');

    // « Organiser automatiquement » place les tables pour tout le monde.
    await immobile(alice, 'commandes');
    await alice
        .locator(
            'button:has(svg.lucide-layout-grid), button:has(svg.lucide-layout-dashboard)'
        )
        .first()
        .click();
    await alice
        .getByRole('alertdialog')
        .getByRole('button', { name: 'Organiser Automatiquement' })
        .click();
    await expect
        .poll(async () =>
            Math.abs(
                (await x(alice, 'clients')) - (await x(alice, 'commandes'))
            )
        )
        .toBeGreaterThan(100);
    for (const nom of ['clients', 'commandes']) {
        await expect
            .poll(async () => place(bob, nom))
            .toEqual(await place(alice, nom));
    }

    // Hors de l'écran, une table n'est pas dessinée : Bob recadre.
    await toutAfficher(bob);

    // Une zone d'Alice emporte sa table : Bob la voit bouger.
    await immobile(alice, 'clients');
    const table = (await noeud(alice, 'clients').boundingBox())!;
    await alice.mouse.click(table.x, table.y + 120, { button: 'right' });
    await alice.getByRole('menuitem', { name: 'Nouvelle Zone' }).click();
    const zone = alice.locator('.react-flow__node-area');
    await expect(zone).toHaveCount(1);
    const cadre = (await zone.boundingBox())!;
    await prendre(
        alice,
        'clients',
        cadre.x + 20 - table.x,
        cadre.y + 45 - table.y
    );
    await alice.mouse.up();
    await toutAfficher(bob);
    // La table rejoint la zone un peu après (300 ms de calme).
    await alice.waitForTimeout(800);
    const avant = await place(alice, 'clients');
    await alice.mouse.move(cadre.x + cadre.width / 2, cadre.y + 12);
    await alice.mouse.down();
    await alice.mouse.move(cadre.x + cadre.width / 2 + 60, cadre.y + 52, {
        steps: 6,
    });
    const enMain = await place(alice, 'clients');
    expect(enMain.x).toBeGreaterThan(avant.x + 20);
    await expect.poll(() => place(bob, 'clients')).toEqual(enMain);
    await alice.mouse.up();
    await expect
        .poll(async () => {
            const { diagramme } = await appeler(alice, 'get', projet);
            return diagramme.tables.map((t: { x: number }) => Math.round(t.x));
        })
        .toContain(enMain.x);

    // Ensuite, Bob la déplace : elle suit encore chez Alice.
    await immobile(bob, 'clients');
    await prendre(bob, 'clients', 0, 90);
    const chezLui = await place(bob, 'clients');
    expect(chezLui.y).toBeGreaterThan(enMain.y + 30);
    await expect.poll(() => place(alice, 'clients')).toEqual(chezLui);
    await bob.mouse.up();
    await expect.poll(() => place(alice, 'clients')).toEqual(chezLui);
    await chezBob.close();
});

test('table supprimée par un autre pendant qu’on la tient', async ({
    page: alice,
    browser,
    baseURL,
}) => {
    test.setTimeout(60_000);
    await sIdentifier(alice, RESPONSABLE);
    const idProjet = await creerProjet(alice);
    const projet = `/api/projets/${idProjet}`;
    for (const nom of ['clients', 'commandes']) {
        await ajouterTable(alice, nom);
        await expect(noeud(alice, nom)).toHaveCount(1);
    }
    await inviter(alice, idProjet, ETRANGER, { est_concepteur: true });
    const lire = async () => (await appeler(alice, 'get', projet)).diagramme;
    const [clients, commandes] = (await lire()).tables;
    await appeler(alice, 'patch', `${projet}/disposition`, {
        tables: [
            { id: clients.id, x: 0, y: 0 },
            { id: commandes.id, x: 0, y: 200 },
        ],
    });
    const { page: bob, contexte: chezBob } = await ouvrir(
        browser,
        baseURL,
        ETRANGER,
        idProjet
    );
    await expect(enLigne(bob, 2)).toBeVisible();
    await expect(enLigne(alice, 2)).toBeVisible();
    await toutAfficher(alice);
    await immobile(alice, 'clients');

    // Alice tient « clients », avec « commandes » dans la même sélection.
    await noeud(alice, 'commandes').click({ position: { x: 60, y: 12 } });
    await noeud(alice, 'clients').click({
        position: { x: 60, y: 12 },
        modifiers: ['Shift'],
    });
    await prendre(alice, 'clients', 80);
    await expect.poll(() => x(bob, 'commandes')).toBeGreaterThan(40);
    await appeler(
        bob,
        'delete',
        `${projet}/tables/${clients.id}?confirme_suppression=true`
    );
    await expect(noeud(alice, 'clients')).toHaveCount(0);
    await alice.mouse.move(700, 300, { steps: 4 });
    await alice.mouse.up();

    // La place de l'autre est enregistrée, et elle suit de nouveau Bob.
    const gardee = await place(alice, 'commandes');
    await expect
        .poll(async () => Math.round((await lire()).tables[0].x))
        .toBe(gardee.x);
    await appeler(bob, 'patch', `${projet}/disposition`, {
        tables: [{ id: commandes.id, x: 10, y: 300 }],
    });
    for (const page of [alice, bob]) {
        await expect
            .poll(() => place(page, 'commandes'))
            .toEqual({ x: 10, y: 300 });
    }
    await chezBob.close();
});
