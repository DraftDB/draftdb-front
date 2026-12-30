import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
    creerProjet,
    ETRANGER,
    RELECTEUR,
    RESPONSABLE,
    sIdentifier,
} from './helpers';
import type { Compte } from './helpers';

// Contre le VRAI back. Prérequis et lancement : voir full-stack.spec.ts.

test.skip(!process.env.E2E_BACK, 'Back non démarré (définir E2E_BACK=1).');

/** Écriture faite par ce compte sans l'éditeur, comme depuis un autre poste. */
const ecrire = async (
    page: Page,
    methode: 'post' | 'patch' | 'delete',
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
    return reponse.status() === 204 ? undefined : reponse.json();
};

/** Bouton des personnes en ligne : son nom les liste, avec l'état. */
const enLigne = (page: Page, logins: string[], etat = 'En direct') =>
    page.getByRole('button', {
        name: `Personnes en ligne : ${logins.join(', ')}. ${etat}`,
        exact: true,
    });

test('présence, invitation, rôles, coupure et retrait en direct', async ({
    page,
    browser,
    baseURL,
}) => {
    test.setTimeout(90_000);
    await sIdentifier(page, RESPONSABLE);
    const idProjet = await creerProjet(page);
    const participants = `/api/projets/${idProjet}/participants`;
    await expect(enLigne(page, [RESPONSABLE.login])).toBeVisible();

    // La boîte ouverte suit une invitation faite ailleurs.
    await page.getByRole('menuitem', { name: 'Actions', exact: true }).click();
    await page
        .getByRole('menuitem', { name: 'Participants…', exact: true })
        .click();
    const boite = page.getByRole('dialog', {
        name: 'Participants',
        exact: true,
    });
    await expect(boite.getByRole('listitem')).toHaveCount(1);
    const inviter = ({ login }: Compte) =>
        ecrire(page, 'post', participants, {
            login,
            est_concepteur: false,
            est_relecteur: true,
        });
    const invite = await inviter(RELECTEUR);
    await expect(boite.getByRole('listitem')).toHaveCount(2);
    await inviter(ETRANGER);
    await expect(boite.getByRole('listitem')).toHaveCount(3);
    await boite.getByRole('button', { name: 'Fermer', exact: true }).click();

    // Seconde personne, avec deux onglets : une seule pastille.
    const contexte = await browser.newContext({ baseURL, locale: 'fr-FR' });
    const autre = await contexte.newPage();
    await sIdentifier(autre, RELECTEUR);
    await autre.goto(`/diagrams/${idProjet}`);
    await expect(
        enLigne(autre, [RELECTEUR.login, RESPONSABLE.login])
    ).toBeVisible();
    const tous = enLigne(page, [RESPONSABLE.login, RELECTEUR.login]);
    await expect(tous).toBeVisible();
    const onglet = await contexte.newPage();
    await onglet.goto(`/diagrams/${idProjet}`);
    await expect(
        enLigne(onglet, [RELECTEUR.login, RESPONSABLE.login])
    ).toBeVisible();
    await onglet.close();
    await expect(tous).toBeVisible();

    // Ses rôles changent : elle est prévenue.
    const chemin = `${participants}/${invite.id_utilisateur}`;
    await ecrire(page, 'patch', chemin, {
        est_concepteur: true,
        est_relecteur: true,
    });
    await expect(
        autre.getByText('Vos rôles ont changé', { exact: true })
    ).toBeVisible();
    await tous.click();
    const liste = page.getByRole('dialog', { name: 'En ligne', exact: true });
    await expect(
        liste.getByRole('listitem').filter({ hasText: RELECTEUR.login })
    ).toContainText('Concepteur');
    await page.keyboard.press('Escape');

    // Coupure du réseau, puis retour.
    await contexte.setOffline(true);
    await expect(
        autre.getByRole('button', { name: /Reconnexion…$/ })
    ).toBeVisible();
    await contexte.setOffline(false);
    await expect(
        enLigne(autre, [RELECTEUR.login, RESPONSABLE.login])
    ).toBeVisible({ timeout: 40_000 });

    // Retrait : retour à « Mes projets », avec l'explication.
    await ecrire(page, 'delete', chemin);
    await expect(autre).toHaveURL(/\/projets$/);
    await expect(autre.getByRole('alert')).toContainText(
        "Vous n'avez plus accès au projet"
    );
    await expect(enLigne(page, [RESPONSABLE.login])).toBeVisible();
    await contexte.close();
});
