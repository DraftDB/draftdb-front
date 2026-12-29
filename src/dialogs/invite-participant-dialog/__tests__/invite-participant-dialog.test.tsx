import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type * as ParticipantsApiModule from '@/lib/api/participants-api';

const mocks = vi.hoisted(() => ({
    inviter: vi.fn(),
    close: vi.fn(),
}));

vi.mock('@/lib/api/participants-api', async (importOriginal) => ({
    ...(await importOriginal<typeof ParticipantsApiModule>()),
    inviterParticipant: mocks.inviter,
}));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({ diagramId: 'projet-1' }),
}));
vi.mock('@/hooks/use-dialog', () => ({
    useDialog: () => ({ closeInviteParticipantDialog: mocks.close }),
}));
// i18next n'est pas initialisé dans les tests : `t` renvoie la clé.
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

import { ApiError } from '@/lib/api/http-client';
import { InviteParticipantDialog } from '../invite-participant-dialog';

const K = 'invite_participant_dialog';

const apiError = (status: number, code?: string) =>
    new ApiError({ status, code, message: `HTTP ${status}` });

const user = userEvent.setup();

const login = () => screen.getByLabelText(`${K}.login_label`);
const concepteur = () =>
    screen.getByRole('checkbox', { name: 'projets_page.roles.concepteur' });
const relecteur = () =>
    screen.getByRole('checkbox', { name: 'projets_page.roles.relecteur' });
const inviter = () => screen.getByRole('button', { name: `${K}.invite` });

const saisir = async (valeur: string) => {
    await user.type(login(), valeur);
    await user.click(concepteur());
};

const ouvrir = () =>
    render(<InviteParticipantDialog dialog={{ open: true }} />);

describe('InviteParticipantDialog', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.inviter.mockResolvedValue(undefined);
    });

    it('sans login ni rôle : signale les deux et n’envoie rien', async () => {
        ouvrir();

        await user.click(inviter());

        expect(
            screen.getByText(`${K}.field_errors.login_required`)
        ).toBeInTheDocument();
        expect(screen.getByText(`${K}.errors.aucun_role`)).toBeInTheDocument();
        expect(login()).toHaveAttribute('aria-invalid', 'true');
        expect(mocks.inviter).not.toHaveBeenCalled();
    });

    it('succès : la personne est listée, le formulaire vidé, la boîte ouverte', async () => {
        ouvrir();
        await saisir('bob');

        await user.click(inviter());

        expect(mocks.inviter).toHaveBeenCalledWith('projet-1', {
            login: 'bob',
            estConcepteur: true,
            estRelecteur: false,
        });
        const ligne = await screen.findByRole('listitem');
        expect(ligne).toHaveTextContent('bob');
        expect(ligne).toHaveTextContent('projets_page.roles.concepteur');
        expect(ligne).not.toHaveTextContent('projets_page.roles.relecteur');
        expect(screen.getByRole('status')).toHaveTextContent(`${K}.added`);
        expect(login()).toHaveValue('');
        expect(login()).toHaveFocus();
        expect(concepteur()).not.toBeChecked();
        expect(mocks.close).not.toHaveBeenCalled();
    });

    it('deux invitations de suite, avec les deux rôles pour la seconde', async () => {
        ouvrir();
        await saisir('bob');
        await user.click(inviter());
        await screen.findByRole('listitem');

        await saisir('carla');
        await user.click(relecteur());
        await user.click(inviter());

        const lignes = await screen.findAllByRole('listitem');
        expect(lignes).toHaveLength(2);
        expect(
            within(lignes[1]).getByText('projets_page.roles.relecteur')
        ).toBeInTheDocument();
    });

    it('pendant l’envoi : un seul appel et pas de fermeture', async () => {
        let terminer = () => {};
        mocks.inviter.mockReturnValue(
            new Promise<void>((resolve) => {
                terminer = resolve;
            })
        );
        ouvrir();
        await saisir('bob');

        await user.click(inviter());
        await user.click(screen.getByRole('button', { name: `${K}.inviting` }));
        await user.keyboard('{Escape}');

        expect(mocks.inviter).toHaveBeenCalledTimes(1);
        expect(mocks.close).not.toHaveBeenCalled();
        expect(login()).toBeDisabled();
        expect(
            screen.getByRole('button', { name: `${K}.close` })
        ).toBeDisabled();

        await act(async () => terminer());
        await user.keyboard('{Escape}');
        expect(mocks.close).toHaveBeenCalledTimes(1);
    });

    it.each([
        [403, undefined, 'forbidden', false],
        [422, 'UTILISATEUR_INCONNU', 'utilisateur_inconnu', true],
        [409, 'DEJA_PARTICIPANT', 'deja_participant', true],
        [0, undefined, 'network', false],
    ])(
        '%i : message affiché, saisie gardée, personne non listée',
        async (status, code, kind, sousLeLogin) => {
            mocks.inviter.mockRejectedValue(apiError(status, code));
            ouvrir();
            await saisir('bob');

            await user.click(inviter());

            const message = await screen.findByText(`${K}.errors.${kind}`);
            expect(login().getAttribute('aria-describedby') !== null).toBe(
                sousLeLogin
            );
            expect(message).toBeInTheDocument();
            expect(login()).toHaveValue('bob');
            expect(concepteur()).toBeChecked();
            expect(screen.queryByRole('listitem')).toBeNull();
        }
    );

    it('à la réouverture : formulaire et liste vides', async () => {
        const { rerender } = ouvrir();
        await saisir('bob');
        await user.click(inviter());
        await screen.findByRole('listitem');
        await user.type(login(), 'reste');

        rerender(<InviteParticipantDialog dialog={{ open: false }} />);
        rerender(<InviteParticipantDialog dialog={{ open: true }} />);

        expect(login()).toHaveValue('');
        expect(screen.queryByRole('listitem')).toBeNull();
    });

    it('un login contenant du HTML s’affiche comme du texte', async () => {
        const html = '<img src=x onerror=alert(1)>';
        ouvrir();
        await saisir(html);

        await user.click(inviter());

        const ligne = await screen.findByRole('listitem');
        expect(ligne).toHaveTextContent(html);
        expect(ligne.querySelector('img')).toBeNull();
    });
});
