import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { creerProjet, RELECTEUR, RESPONSABLE, sIdentifier } from './helpers';

// Contre le VRAI back. Prérequis et lancement : voir full-stack.spec.ts.

test.skip(!process.env.E2E_BACK, 'Back non démarré (définir E2E_BACK=1).');

/** Boîte « Participants ». */
const boiteParticipants = (page: Page) =>
    page.getByRole('dialog', { name: 'Participants', exact: true });

/** Actions → Participants… */
const ouvrirParticipants = async (page: Page) => {
    await page.getByRole('menuitem', { name: 'Actions', exact: true }).click();
    await page
        .getByRole('menuitem', { name: 'Participants…', exact: true })
        .click();
    await expect(boiteParticipants(page)).toBeVisible();
};

/** Case d'un rôle dans la liste ; celles du formulaire n'ont pas de login. */
const caseRole = (
    page: Page,
    role: 'Concepteur' | 'Relecteur',
    login: string
) =>
    boiteParticipants(page).getByRole('checkbox', {
        name: `${role} : ${login}`,
        exact: true,
    });

/** Lance l'action et vérifie le statut de l'écriture qu'elle envoie au back. */
const attendreEcriture = async (
    page: Page,
    methode: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    chemin: RegExp,
    statut: number,
    action: () => Promise<void>
) => {
    const [reponse] = await Promise.all([
        page.waitForResponse(
            (r) =>
                r.request().method() === methode &&
                chemin.test(new URL(r.url()).pathname)
        ),
        action(),
    ]);
    expect(reponse.status()).toBe(statut);
};

/** Menu « ⋯ » de la personne, puis confirmation dans la boîte d'alerte. */
const choisirAction = async (
    page: Page,
    login: string,
    action: string,
    titre: string
) => {
    await boiteParticipants(page)
        .getByRole('button', { name: `Actions pour ${login}`, exact: true })
        .click();
    await page.getByRole('menuitem', { name: action, exact: true }).click();
    const confirmation = page.getByRole('alertdialog', {
        name: titre,
        exact: true,
    });
    await confirmation
        .getByRole('button', { name: action, exact: true })
        .click();
};

test('inviter, modifier les rôles, transmettre, puis retirer', async ({
    page,
    browser,
    baseURL,
}) => {
    test.setTimeout(90_000);
    const boite = boiteParticipants(page);

    await sIdentifier(page, RESPONSABLE);
    const idProjet = await creerProjet(page);

    // Invitation comme relecteur : la liste relue montre la personne.
    await ouvrirParticipants(page);
    await boite.getByLabel('Login', { exact: true }).fill(RELECTEUR.login);
    await boite
        .getByRole('checkbox', { name: 'Relecteur', exact: true })
        .click();
    await attendreEcriture(page, 'POST', /\/participants$/, 201, () =>
        boite.getByRole('button', { name: 'Inviter', exact: true }).click()
    );
    await expect(caseRole(page, 'Relecteur', RELECTEUR.login)).toBeChecked();
    await expect(
        caseRole(page, 'Concepteur', RELECTEUR.login)
    ).not.toBeChecked();

    // Second rôle : enregistré dès le clic.
    await attendreEcriture(page, 'PATCH', /\/participants\/[^/]+$/, 200, () =>
        caseRole(page, 'Concepteur', RELECTEUR.login).click()
    );
    await expect(caseRole(page, 'Concepteur', RELECTEUR.login)).toBeChecked();

    // Boîte rouverte : les rôles viennent du serveur.
    await boite.getByRole('button', { name: 'Fermer', exact: true }).click();
    await expect(boite).toBeHidden();
    await ouvrirParticipants(page);
    await expect(caseRole(page, 'Concepteur', RELECTEUR.login)).toBeChecked();
    await expect(caseRole(page, 'Relecteur', RELECTEUR.login)).toBeChecked();

    // Transmission : l'ancien responsable voit la liste, sans commande.
    await attendreEcriture(page, 'PUT', /\/responsable$/, 200, () =>
        choisirAction(
            page,
            RELECTEUR.login,
            'Transmettre le rôle de responsable',
            `Transmettre le rôle de responsable à ${RELECTEUR.login} ?`
        )
    );
    await expect(boite.getByRole('checkbox')).toHaveCount(0);
    await expect(
        boite.getByRole('button', { name: 'Inviter', exact: true })
    ).toHaveCount(0);
    await expect(
        boite.getByRole('button', { name: /^Actions pour / })
    ).toHaveCount(0);
    await expect(boite.getByText('(vous)')).toBeVisible();

    // Le nouveau responsable, dans un second navigateur, retire l'ancien.
    const autreContexte = await browser.newContext({
        baseURL,
        locale: 'fr-FR',
    });
    const autrePage = await autreContexte.newPage();
    await sIdentifier(autrePage, RELECTEUR);
    await autrePage.goto(`/diagrams/${idProjet}`);
    await ouvrirParticipants(autrePage);
    await expect(
        caseRole(autrePage, 'Concepteur', RESPONSABLE.login)
    ).toBeChecked();
    await attendreEcriture(
        autrePage,
        'DELETE',
        /\/participants\/[^/]+$/,
        200,
        () =>
            choisirAction(
                autrePage,
                RESPONSABLE.login,
                'Retirer du projet',
                `Retirer ${RESPONSABLE.login} du projet ?`
            )
    );
    await expect(
        caseRole(autrePage, 'Concepteur', RESPONSABLE.login)
    ).toHaveCount(0);
    await expect(
        caseRole(autrePage, 'Concepteur', RELECTEUR.login)
    ).toBeChecked();
    await autreContexte.close();

    // La personne retirée quitte l'éditeur aussitôt (temps réel)…
    await expect(page).toHaveURL(/\/projets$/);
    await expect(page.getByRole('alert')).toContainText(
        "Vous n'avez plus accès au projet"
    );

    // … et n'ouvre plus le projet.
    await page.goto(`/diagrams/${idProjet}`);
    await expect(
        page.getByText('Vous ne participez pas à ce projet.', { exact: true })
    ).toBeVisible();
});
