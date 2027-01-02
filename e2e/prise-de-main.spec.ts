import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import {
    ajouterTable,
    appeler,
    attendreCopieLocale,
    type Compte,
    creerProjet,
    ETRANGER,
    immobile,
    noeud,
    RELECTEUR,
    RESPONSABLE,
    sIdentifier,
} from './helpers';

// Contre le VRAI back. Prérequis et lancement : voir full-stack.spec.ts.

test.skip(!process.env.E2E_BACK, 'Back non démarré (définir E2E_BACK=1).');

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

/** Bouton de la barre du haut : son nom dit qui a la main. */
const bouton = (page: Page, nom: string | RegExp) =>
    page.getByRole('button', { name: nom });
const modifieePar = (page: Page, nom: string) =>
    noeud(page, nom).getByText('Modifiée par etranger', { exact: true });
/** Ouvre la bulle, agit, puis la referme. */
const agir = async (page: Page, etat: string | RegExp, action: string) => {
    await bouton(page, etat).click();
    const bulle = page.getByRole('dialog');
    await bulle.getByRole('button', { name: action }).click();
    await page.keyboard.press('Escape');
    await expect(bulle).toBeHidden();
};
const ajouter = (page: Page) =>
    page.getByRole('button', { name: 'Ajouter une Table' });
const place = (page: Page, nom: string) =>
    noeud(page, nom).evaluate(
        (element: HTMLElement) => element.style.transform
    );
const tirer = async (page: Page, nom: string) => {
    const zone = (await noeud(page, nom).boundingBox())!;
    const depart = { x: zone.x + zone.width / 2, y: zone.y + 12 };
    await page.mouse.move(depart.x, depart.y);
    await page.mouse.down();
    await page.mouse.move(depart.x + 90, depart.y + 50, { steps: 6 });
    await page.mouse.up();
};

test('demander, obtenir, refuser, retirer et rendre la main', async ({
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
    for (const [compte, est_concepteur] of [
        [ETRANGER, true],
        [RELECTEUR, false],
    ] as const) {
        await appeler(alice, 'post', `${projet}/participants`, {
            login: compte.login,
            est_concepteur,
            est_relecteur: !est_concepteur,
        });
    }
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
    await expect(bouton(bob, 'Main libre')).toBeVisible();
    await expect(noeud(remi, 'clients')).toHaveCount(1);
    await expect(bouton(remi, 'Main libre')).toHaveCount(0);

    // Demande refusée : rien ne se bloque.
    await agir(bob, 'Main libre', 'Demander la main');
    await expect(
        alice.getByText('etranger demande la main', { exact: true })
    ).toBeVisible();
    await expect(ajouter(alice).first()).toBeVisible();
    await agir(
        alice,
        'Main libre, 1 demande en attente',
        'Refuser la demande de etranger'
    );
    await expect(
        bob.getByText('Demande refusée', { exact: true })
    ).toBeVisible();

    // Demande acceptée : bob seul modifie, responsable compris.
    await agir(bob, 'Main libre', 'Demander la main');
    await agir(
        alice,
        'Main libre, 1 demande en attente',
        'Donner la main à etranger'
    );
    await expect(bouton(bob, 'Vous avez la main')).toBeVisible();
    for (const page of [alice, remi]) {
        await expect(bouton(page, 'etranger a la main')).toBeVisible();
        await expect(ajouter(page)).toHaveCount(0);
    }
    const avant = await place(alice, 'clients');
    await tirer(alice, 'clients');
    expect(await place(alice, 'clients')).toBe(avant);
    await ajouterTable(bob, 'factures');
    await expect(noeud(alice, 'factures')).toHaveCount(1);
    // Ses modifications sont mises en évidence chez les autres seulement.
    for (const page of [alice, remi]) {
        await expect(modifieePar(page, 'factures')).toBeVisible();
        await expect(modifieePar(page, 'clients')).toHaveCount(0);
    }
    await expect(modifieePar(bob, 'factures')).toHaveCount(0);
    await immobile(bob, 'clients');
    await tirer(bob, 'clients');
    await expect(modifieePar(alice, 'clients')).toBeVisible();

    // Recharger la page ne fait pas perdre la main.
    await attendreCopieLocale(bob, 2);
    await bob.reload();
    await expect(bouton(bob, 'Vous avez la main')).toBeVisible();
    await expect(ajouter(bob).first()).toBeVisible();

    // Le responsable la retire : tous modifient à nouveau.
    await agir(alice, 'etranger a la main', 'Retirer la main');
    await expect(
        bob.getByText("Vous n'avez plus la main", { exact: true })
    ).toBeVisible();
    await expect(ajouter(alice).first()).toBeVisible();
    await expect(modifieePar(alice, 'factures')).toHaveCount(0);

    // Le responsable la prend sans demander, puis la rend.
    await agir(alice, 'Main libre', 'Prendre la main');
    await expect(bouton(bob, 'responsable a la main')).toBeVisible();
    await expect(ajouter(bob)).toHaveCount(0);
    await agir(alice, 'Vous avez la main', 'Rendre la main');
    await expect(bouton(bob, 'Main libre')).toBeVisible();
    await expect(ajouter(bob).first()).toBeVisible();

    await chezBob.close();
    await chezRemi.close();
});
