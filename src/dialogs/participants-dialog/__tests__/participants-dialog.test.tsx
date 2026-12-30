import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type * as ParticipantsApiModule from '@/lib/api/participants-api';
import type { Participant } from '@/lib/api/participants-api';

const mocks = vi.hoisted(() => ({
    lister: vi.fn(),
    inviter: vi.fn(),
    modifier: vi.fn(),
    retirer: vi.fn(),
    transmettre: vi.fn(),
    showAlert: vi.fn(),
    close: vi.fn(),
    compte: { id: 'u1', login: 'alice' } as
        | { id: string; login: string }
        | undefined,
}));

vi.mock('@/lib/api/participants-api', async (importOriginal) => ({
    ...(await importOriginal<typeof ParticipantsApiModule>()),
    listerParticipants: mocks.lister,
    inviterParticipant: mocks.inviter,
    modifierRoles: mocks.modifier,
    retirerParticipant: mocks.retirer,
    transmettreResponsable: mocks.transmettre,
}));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({ diagramId: 'projet-1' }),
}));
vi.mock('@/hooks/use-dialog', () => ({
    useDialog: () => ({ closeParticipantsDialog: mocks.close }),
}));
vi.mock('@/hooks/use-auth', () => ({
    useAuth: () => ({ compte: mocks.compte }),
}));
// i18next n'est pas initialisé dans les tests : `t` renvoie la clé, suivie des
// valeurs insérées.
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, valeurs?: Record<string, unknown>) =>
            valeurs ? `${key} [${Object.values(valeurs).join(', ')}]` : key,
    }),
}));

import { alertContext } from '@/context/alert-context/alert-context';
import { AlertProvider } from '@/context/alert-context/alert-provider';
import { ApiError } from '@/lib/api/http-client';
import { ParticipantsDialog } from '../participants-dialog';

const K = 'participants_dialog';
const F = 'invite_participant_dialog';
const R = 'projets_page.roles';

const ALICE: Participant = {
    id: 'u1',
    login: 'alice',
    estConcepteur: true,
    estRelecteur: false,
    estResponsable: true,
};
const ZOE: Participant = {
    id: 'u2',
    login: 'zoe',
    estConcepteur: true,
    estRelecteur: false,
    estResponsable: false,
};
const BOB: Participant = {
    id: 'u3',
    login: 'bob',
    estConcepteur: true,
    estRelecteur: true,
    estResponsable: false,
};

const apiError = (status: number, code?: string, details?: unknown) =>
    new ApiError({ status, code, message: `HTTP ${status}`, details });

const differee = () => {
    let terminer = () => {};
    const promesse = new Promise<void>((resolve) => {
        terminer = resolve;
    });
    return { promesse, terminer: () => terminer() };
};

const user = userEvent.setup({ pointerEventsCheck: 0 });

const login = () => screen.getByLabelText(`${F}.login_label`);
const concepteur = () =>
    screen.getByRole('checkbox', { name: `${R}.concepteur` });
const relecteur = () =>
    screen.getByRole('checkbox', { name: `${R}.relecteur` });
const inviter = () => screen.getByRole('button', { name: `${F}.invite` });
const lignes = () => screen.getAllByRole('listitem');

const saisir = async (valeur: string) => {
    await user.type(login(), valeur);
    await user.click(concepteur());
};

const rendre = () => render(<ParticipantsDialog dialog={{ open: true }} />);

/** Ouvre la boîte et attend la liste. */
const ouvrir = async () => {
    const vue = rendre();
    await screen.findAllByRole('listitem');
    return vue;
};

beforeEach(() => {
    vi.resetAllMocks();
    mocks.compte = { id: 'u1', login: 'alice' };
    mocks.lister.mockResolvedValue([ALICE, ZOE, BOB]);
    for (const ecriture of [
        mocks.inviter,
        mocks.modifier,
        mocks.retirer,
        mocks.transmettre,
    ]) {
        ecriture.mockResolvedValue(undefined);
    }
});

describe('ParticipantsDialog : liste', () => {
    it('responsable : formulaire, liste dans l’ordre reçu, « (vous) » sur sa seule ligne', async () => {
        await ouvrir();

        expect(mocks.lister).toHaveBeenCalledWith(
            'projet-1',
            expect.anything()
        );
        expect(login()).toBeInTheDocument();
        expect(lignes()).toHaveLength(3);
        ['alice', 'zoe', 'bob'].forEach((nom, i) =>
            expect(lignes()[i]).toHaveTextContent(nom)
        );
        expect(lignes()[0]).toHaveTextContent(`${K}.vous`);
        expect(screen.getAllByText(`${K}.vous`)).toHaveLength(1);
    });

    it('simple participant : rôles en badges, aucune commande', async () => {
        mocks.compte = { id: 'u2', login: 'zoe' };
        await ouvrir();

        expect(
            within(lignes()[0]).getByText(`${R}.responsable`)
        ).toBeInTheDocument();
        expect(lignes()[1]).toHaveTextContent(`${K}.vous`);
        expect(lignes()[1]).toHaveTextContent(`${R}.concepteur`);
        expect(lignes()[1]).not.toHaveTextContent(`${R}.relecteur`);
        expect(lignes()[2]).toHaveTextContent(`${R}.concepteur`);
        expect(lignes()[2]).toHaveTextContent(`${R}.relecteur`);
        expect(screen.queryByRole('textbox')).toBeNull();
        expect(screen.queryByRole('checkbox')).toBeNull();
        // Il ne reste que « Fermer ».
        expect(screen.getAllByRole('button')).toHaveLength(1);
    });

    it.each([
        ['absent de la liste', { id: 'inconnu', login: 'alice' }],
        ['inconnu', undefined],
    ])('compte %s : lecture seule', async (_cas, compte) => {
        mocks.compte = compte;
        await ouvrir();

        expect(screen.queryByRole('textbox')).toBeNull();
        expect(screen.queryByRole('checkbox')).toBeNull();
        expect(screen.queryByText(`${K}.vous`)).toBeNull();
    });

    it('chargement, puis échec : message et bouton qui relance la lecture', async () => {
        mocks.lister.mockRejectedValueOnce(apiError(0));
        rendre();
        expect(screen.getByText(`${K}.loading`)).toBeInTheDocument();

        expect(await screen.findByRole('alert')).toHaveTextContent(
            `${K}.errors.network`
        );
        expect(screen.queryByRole('textbox')).toBeNull();
        await user.click(screen.getByRole('button', { name: `${K}.retry` }));

        expect(await screen.findAllByRole('listitem')).toHaveLength(3);
        expect(mocks.lister).toHaveBeenCalledTimes(2);
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('échec « validation » : le motif du serveur est affiché', async () => {
        mocks.lister.mockRejectedValueOnce(
            apiError(422, undefined, { detail: { message: 'Motif exact' } })
        );
        rendre();

        const alerte = await screen.findByRole('alert');
        expect(alerte).toHaveTextContent(`${K}.errors.validation`);
        expect(alerte).toHaveTextContent('Motif exact');
    });

    it('un login contenant du HTML s’affiche comme du texte', async () => {
        const html = '<img src=x onerror=alert(1)>';
        mocks.lister.mockResolvedValue([ALICE, { ...ZOE, login: html }]);
        await ouvrir();

        expect(lignes()[1]).toHaveTextContent(html);
        expect(document.querySelector('img')).toBeNull();
    });

    it('boîte fermée : aucune lecture', () => {
        render(<ParticipantsDialog dialog={{ open: false }} />);

        expect(mocks.lister).not.toHaveBeenCalled();
    });
});

describe('ParticipantsDialog : invitation', () => {
    it('sans login ni rôle : signale les deux et n’envoie rien', async () => {
        await ouvrir();

        await user.click(inviter());

        expect(
            screen.getByText(`${F}.field_errors.login_required`, {
                exact: false,
            })
        ).toBeInTheDocument();
        expect(screen.getByText(`${F}.errors.aucun_role`)).toBeInTheDocument();
        expect(login()).toHaveAttribute('aria-invalid', 'true');
        expect(mocks.inviter).not.toHaveBeenCalled();
    });

    it('succès : liste relue, formulaire vidé, focus sur le login, boîte ouverte', async () => {
        await ouvrir();
        mocks.lister.mockResolvedValue([
            ALICE,
            ZOE,
            BOB,
            { ...ZOE, id: 'u4', login: 'dan' },
        ]);
        await saisir('dan');

        await user.click(inviter());

        expect(mocks.inviter).toHaveBeenCalledWith('projet-1', {
            login: 'dan',
            estConcepteur: true,
            estRelecteur: false,
        });
        await waitFor(() => expect(lignes()).toHaveLength(4));
        expect(mocks.lister).toHaveBeenCalledTimes(2);
        expect(screen.getByRole('status')).toHaveTextContent(
            `${F}.added [dan]`
        );
        expect(login()).toHaveValue('');
        expect(login()).toHaveFocus();
        expect(concepteur()).not.toBeChecked();
        expect(mocks.close).not.toHaveBeenCalled();
    });

    it('deux invitations de suite, avec les deux rôles pour la seconde', async () => {
        await ouvrir();
        await saisir('dan');
        await user.click(inviter());
        await waitFor(() => expect(login()).toHaveValue(''));

        await saisir('eva');
        await user.click(relecteur());
        await user.click(inviter());

        expect(mocks.inviter).toHaveBeenCalledTimes(2);
        expect(mocks.inviter).toHaveBeenLastCalledWith('projet-1', {
            login: 'eva',
            estConcepteur: true,
            estRelecteur: true,
        });
        await waitFor(() => expect(login()).toHaveFocus());
    });

    it('pendant l’envoi : un seul appel et pas de fermeture', async () => {
        const envoi = differee();
        mocks.inviter.mockReturnValue(envoi.promesse);
        await ouvrir();
        await saisir('dan');

        await user.click(inviter());
        await user.click(screen.getByRole('button', { name: `${F}.inviting` }));
        await user.keyboard('{Escape}');

        expect(mocks.inviter).toHaveBeenCalledTimes(1);
        expect(mocks.close).not.toHaveBeenCalled();
        expect(login()).toBeDisabled();
        expect(
            screen.getByRole('button', { name: `${K}.close` })
        ).toBeDisabled();

        await act(async () => envoi.terminer());
        await user.keyboard('{Escape}');
        expect(mocks.close).toHaveBeenCalledTimes(1);
    });

    it.each([
        [403, undefined, 'forbidden', false],
        [422, 'UTILISATEUR_INCONNU', 'utilisateur_inconnu', true],
        [409, 'DEJA_PARTICIPANT', 'deja_participant', true],
        [0, undefined, 'network', false],
    ])(
        '%i %s : message affiché, saisie gardée, liste relue',
        async (status, code, kind, sousLeLogin) => {
            mocks.inviter.mockRejectedValue(apiError(status, code));
            await ouvrir();
            await saisir('dan');

            await user.click(inviter());

            expect(
                await screen.findByText(`${F}.errors.${kind}`)
            ).toBeInTheDocument();
            expect(login().getAttribute('aria-describedby') !== null).toBe(
                sousLeLogin
            );
            expect(login()).toHaveValue('dan');
            expect(concepteur()).toBeChecked();
            expect(lignes()).toHaveLength(3);
            await waitFor(() => expect(mocks.lister).toHaveBeenCalledTimes(2));
        }
    );

    it('réseau coupé pendant l’envoi et la relecture : la saisie reste', async () => {
        await ouvrir();
        mocks.inviter.mockRejectedValue(apiError(0));
        mocks.lister.mockRejectedValue(apiError(0));
        await saisir('dan');

        await user.click(inviter());

        expect(
            await screen.findByRole('button', { name: `${K}.retry` })
        ).toBeInTheDocument();
        expect(screen.getByText(`${F}.errors.network`)).toBeInTheDocument();
        expect(login()).toHaveValue('dan');
    });

    it('droits perdus : l’erreur reste affichée quand la liste relue passe en lecture seule', async () => {
        await ouvrir();
        mocks.inviter.mockRejectedValue(apiError(403));
        mocks.lister.mockResolvedValue([
            { ...BOB, estResponsable: true },
            { ...ALICE, estResponsable: false },
        ]);
        await saisir('dan');

        await user.click(inviter());

        await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
        expect(screen.getByRole('alert')).toHaveTextContent(
            `${F}.errors.forbidden`
        );
    });

    it('à la réouverture : formulaire vide, liste relue', async () => {
        const { rerender } = await ouvrir();
        mocks.inviter.mockRejectedValue(apiError(403));
        await saisir('dan');
        await user.click(inviter());
        await screen.findByText(`${F}.errors.forbidden`);
        await waitFor(() => expect(mocks.lister).toHaveBeenCalledTimes(2));

        rerender(<ParticipantsDialog dialog={{ open: false }} />);
        rerender(<ParticipantsDialog dialog={{ open: true }} />);
        await screen.findAllByRole('listitem');

        expect(login()).toHaveValue('');
        expect(screen.queryByRole('alert')).toBeNull();
        expect(mocks.lister).toHaveBeenCalledTimes(3);
    });
});

describe('ParticipantsDialog : gestion par le responsable', () => {
    const caseDe = (role: string, nom: string) =>
        screen.getByRole('checkbox', {
            name: `${K}.role_de [${R}.${role}, ${nom}]`,
        });
    const menuDe = (nom: string) =>
        screen.getByRole('button', { name: `${K}.actions_de [${nom}]` });
    const commandes = () =>
        screen.queryAllByRole('button', {
            name: new RegExp(`^${K}\\.actions_de`),
        });

    const ouvrirAvecAlerte = async () => {
        const boite = (open: boolean) => (
            <alertContext.Provider
                value={{ showAlert: mocks.showAlert, closeAlert: vi.fn() }}
            >
                <ParticipantsDialog dialog={{ open }} />
            </alertContext.Provider>
        );
        const { rerender } = render(boite(true));
        await screen.findAllByRole('listitem');
        return (open: boolean) => rerender(boite(open));
    };

    const choisir = async (nom: string, action: 'retirer' | 'transmettre') => {
        await user.click(menuDe(nom));
        await user.click(
            await screen.findByRole('menuitem', {
                name: `${K}.${action}.action`,
            })
        );
    };

    /** Bob devient responsable, Alice reste concepteur. */
    const APRES_TRANSMISSION = [
        { ...BOB, estResponsable: true },
        { ...ALICE, estResponsable: false },
        ZOE,
    ];

    it('cocher un rôle : les deux rôles partent, la liste est relue, le focus reste', async () => {
        await ouvrirAvecAlerte();
        mocks.lister.mockResolvedValue([
            ALICE,
            { ...ZOE, estRelecteur: true },
            BOB,
        ]);
        expect(caseDe('concepteur', 'zoe')).toBeChecked();
        expect(caseDe('relecteur', 'zoe')).not.toBeChecked();

        await user.click(caseDe('relecteur', 'zoe'));

        expect(mocks.modifier).toHaveBeenCalledTimes(1);
        expect(mocks.modifier).toHaveBeenCalledWith('projet-1', 'u2', {
            estConcepteur: true,
            estRelecteur: true,
        });
        await waitFor(() => expect(caseDe('relecteur', 'zoe')).toBeChecked());
        expect(caseDe('relecteur', 'zoe')).toHaveFocus();
    });

    it('décocher l’un de deux rôles', async () => {
        await ouvrirAvecAlerte();

        await user.click(caseDe('concepteur', 'bob'));

        expect(mocks.modifier).toHaveBeenCalledWith('projet-1', 'u3', {
            estConcepteur: false,
            estRelecteur: true,
        });
    });

    it('seul rôle coché : case bloquée et expliquée, aucun appel', async () => {
        await ouvrirAvecAlerte();
        const seule = caseDe('concepteur', 'zoe');

        expect(seule).toHaveAttribute('aria-disabled', 'true');
        expect(seule).toHaveAccessibleDescription(`${K}.dernier_role`);
        expect(caseDe('relecteur', 'zoe')).not.toHaveAttribute(
            'aria-disabled',
            'true'
        );
        await user.click(seule);

        expect(seule).toBeChecked();
        expect(mocks.modifier).not.toHaveBeenCalled();
    });

    it('ligne du responsable : cases actives, pas de menu', async () => {
        await ouvrirAvecAlerte();

        expect(
            within(lignes()[0]).getByText(`${R}.responsable`)
        ).toBeInTheDocument();
        expect(commandes()).toHaveLength(2);
        await user.click(caseDe('relecteur', 'alice'));

        expect(mocks.modifier).toHaveBeenCalledWith('projet-1', 'u1', {
            estConcepteur: true,
            estRelecteur: true,
        });
    });

    it('pendant une écriture : commandes bloquées sans perdre le focus, pas de fermeture', async () => {
        const ecriture = differee();
        mocks.modifier.mockReturnValue(ecriture.promesse);
        await ouvrirAvecAlerte();
        await user.type(login(), 'dan');
        await user.click(concepteur());

        await user.click(caseDe('relecteur', 'zoe'));

        const cochee = caseDe('relecteur', 'zoe');
        expect(cochee).toHaveFocus();
        expect(cochee).toBeEnabled();
        // Pas de mise à jour anticipée : la case montre l'état du serveur.
        expect(cochee).not.toBeChecked();
        for (const bloquee of [
            cochee,
            caseDe('concepteur', 'bob'),
            menuDe('bob'),
            inviter(),
        ]) {
            expect(bloquee).toHaveAttribute('aria-disabled', 'true');
        }
        await user.click(caseDe('concepteur', 'bob'));
        await user.click(menuDe('bob'));
        await user.click(inviter());
        await user.keyboard('{Escape}');

        expect(screen.queryByRole('menu')).toBeNull();
        expect(mocks.modifier).toHaveBeenCalledTimes(1);
        expect(mocks.inviter).not.toHaveBeenCalled();
        expect(mocks.close).not.toHaveBeenCalled();

        await act(async () => ecriture.terminer());
        await waitFor(() =>
            expect(menuDe('bob')).not.toHaveAttribute('aria-disabled', 'true')
        );
        expect(login()).toHaveValue('dan');
        await user.keyboard('{Escape}');
        expect(mocks.close).toHaveBeenCalledTimes(1);
    });

    it('pendant une invitation : les commandes de la liste sont bloquées', async () => {
        const envoi = differee();
        mocks.inviter.mockReturnValue(envoi.promesse);
        await ouvrirAvecAlerte();
        await saisir('dan');
        await user.click(inviter());

        await user.click(caseDe('relecteur', 'zoe'));

        expect(caseDe('relecteur', 'zoe')).toHaveAttribute(
            'aria-disabled',
            'true'
        );
        expect(mocks.modifier).not.toHaveBeenCalled();
        await act(async () => envoi.terminer());
    });

    it.each(['retirer', 'transmettre'] as const)(
        '%s : confirmation qui nomme la personne, puis un seul appel',
        async (action) => {
            await ouvrirAvecAlerte();

            await choisir('bob', action);

            await waitFor(() =>
                expect(mocks.showAlert).toHaveBeenCalledTimes(1)
            );
            const alerte = mocks.showAlert.mock.calls[0][0];
            expect(alerte).toMatchObject({
                title: `${K}.${action}.title [bob]`,
                description: `${K}.${action}.description`,
                actionLabel: `${K}.${action}.action`,
                closeLabel: `${K}.cancel`,
            });
            expect(mocks[action]).not.toHaveBeenCalled();

            await act(async () => alerte.onAction());

            expect(mocks[action]).toHaveBeenCalledTimes(1);
            expect(mocks[action]).toHaveBeenCalledWith('projet-1', 'u3');
            expect(mocks.lister).toHaveBeenCalledTimes(2);
        }
    );

    it('avec la vraie confirmation : annuler ou échouer rend le focus au menu, retirer le donne au titre', async () => {
        render(
            <AlertProvider>
                <ParticipantsDialog dialog={{ open: true }} />
            </AlertProvider>
        );
        await screen.findAllByRole('listitem');

        await choisir('bob', 'retirer');
        await user.click(
            await screen.findByRole('button', { name: `${K}.cancel` })
        );
        await waitFor(() => expect(menuDe('bob')).toHaveFocus());
        expect(mocks.retirer).not.toHaveBeenCalled();

        mocks.retirer.mockRejectedValueOnce(apiError(500));
        await choisir('bob', 'retirer');
        await user.click(
            await screen.findByRole('button', { name: `${K}.retirer.action` })
        );
        expect(await screen.findByRole('alert')).toHaveTextContent(
            `${K}.errors.unknown`
        );
        await waitFor(() => expect(menuDe('bob')).toHaveFocus());

        mocks.lister.mockResolvedValue([ALICE, ZOE]);
        await choisir('bob', 'retirer');
        await user.click(
            await screen.findByRole('button', { name: `${K}.retirer.action` })
        );
        await waitFor(() => expect(lignes()).toHaveLength(2));
        await waitFor(() =>
            expect(
                screen.getByRole('heading', { name: `${K}.title` })
            ).toHaveFocus()
        );
        expect(mocks.close).not.toHaveBeenCalled();
    });

    it('après la transmission : formulaire et commandes disparaissent', async () => {
        await ouvrirAvecAlerte();
        await choisir('bob', 'transmettre');
        await waitFor(() => expect(mocks.showAlert).toHaveBeenCalled());
        mocks.lister.mockResolvedValue(APRES_TRANSMISSION);

        await act(async () => mocks.showAlert.mock.calls[0][0].onAction());

        await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
        expect(screen.queryByRole('checkbox')).toBeNull();
        expect(commandes()).toHaveLength(0);
        expect(lignes()[0]).toHaveTextContent('bob');
    });

    it('403 : erreur affichée alors que la liste relue est en lecture seule', async () => {
        await ouvrirAvecAlerte();
        mocks.modifier.mockRejectedValue(apiError(403));
        mocks.lister.mockResolvedValue(APRES_TRANSMISSION);

        await user.click(caseDe('relecteur', 'zoe'));

        expect(await screen.findByRole('alert')).toHaveTextContent(
            `${K}.errors.forbidden`
        );
        expect(screen.queryByRole('checkbox')).toBeNull();
        expect(lignes()).toHaveLength(3);
    });

    it('refus « validation » : le motif du serveur est affiché', async () => {
        await ouvrirAvecAlerte();
        mocks.modifier.mockRejectedValue(
            apiError(422, undefined, { detail: { message: 'Motif exact' } })
        );

        await user.click(caseDe('relecteur', 'zoe'));

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Motif exact'
        );
    });

    it('l’erreur est effacée par une nouvelle action, par une invitation et à la réouverture', async () => {
        const afficher = await ouvrirAvecAlerte();
        const echouer = async () => {
            mocks.modifier.mockRejectedValueOnce(apiError(500));
            await user.click(caseDe('relecteur', 'zoe'));
            await screen.findByText(`${K}.errors.unknown`);
        };
        const sansErreur = () =>
            waitFor(() =>
                expect(screen.queryByText(`${K}.errors.unknown`)).toBeNull()
            );

        await echouer();
        await user.click(caseDe('relecteur', 'zoe'));
        await sansErreur();

        await echouer();
        await saisir('dan');
        await user.click(inviter());
        await sansErreur();

        await echouer();
        afficher(false);
        afficher(true);
        await screen.findAllByRole('listitem');
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('invitation refusée, puis transmission réussie : aucune erreur ne reste', async () => {
        await ouvrirAvecAlerte();
        mocks.inviter.mockRejectedValue(apiError(422, 'UTILISATEUR_INCONNU'));
        await saisir('inconnu');
        await user.click(inviter());
        await screen.findByText(`${F}.errors.utilisateur_inconnu`);
        await choisir('bob', 'transmettre');
        await waitFor(() => expect(mocks.showAlert).toHaveBeenCalled());
        mocks.lister.mockResolvedValue(APRES_TRANSMISSION);

        await act(async () => mocks.showAlert.mock.calls[0][0].onAction());

        await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('un changement de rôle efface l’erreur du formulaire et garde la saisie', async () => {
        await ouvrirAvecAlerte();
        mocks.inviter.mockRejectedValue(apiError(422, 'UTILISATEUR_INCONNU'));
        await saisir('inconnu');
        await user.click(inviter());
        await screen.findByText(`${F}.errors.utilisateur_inconnu`);

        await user.click(caseDe('relecteur', 'zoe'));

        await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
        expect(login()).toHaveValue('inconnu');
    });

    it('accès perdu (403 à l’écriture et à la relecture) : une seule erreur, plus de formulaire', async () => {
        await ouvrirAvecAlerte();
        mocks.modifier.mockRejectedValue(apiError(403));
        mocks.lister.mockRejectedValue(apiError(403));

        await user.click(caseDe('relecteur', 'zoe'));

        expect(await screen.findAllByRole('alert')).toHaveLength(1);
        expect(screen.getByRole('alert')).toHaveTextContent(
            `${K}.errors.forbidden`
        );
        expect(screen.queryByRole('textbox')).toBeNull();
    });
});
