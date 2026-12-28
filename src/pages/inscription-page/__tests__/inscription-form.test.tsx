import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import type * as AuthApi from '@/lib/api/auth-api';

const mocks = vi.hoisted(() => ({ inscrire: vi.fn(), navigate: vi.fn() }));

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.navigate }));
vi.mock('@/lib/api/auth-api', async (importOriginal) => ({
    ...(await importOriginal<typeof AuthApi>()),
    inscrire: mocks.inscrire,
}));

import { ApiError } from '@/lib/api/http-client';
import { clearAuthSession, getAuthSession } from '@/lib/auth/auth-session';
import { InscriptionForm } from '../inscription-form';

const PASSWORD = 'motdepasse-12';
const session = {
    compte: { id: 'u1', login: 'alice' },
    accessToken: 'jwt',
    refreshToken: 'refresh',
};

const field = (key: string) =>
    screen.getByLabelText(`inscription_page.${key}_label`);
const submitButton = () =>
    screen.getByRole('button', { name: 'inscription_page.submit' });
const alerts = () => screen.queryAllByRole('alert').map((a) => a.textContent);

const fill = (
    values: { login?: string; password?: string; confirmation?: string } = {}
) => {
    const { login = 'alice', password = PASSWORD } = values;
    const { confirmation = password } = values;
    fireEvent.change(field('login'), { target: { value: login } });
    fireEvent.change(field('password'), { target: { value: password } });
    fireEvent.change(field('confirmation'), {
        target: { value: confirmation },
    });
};

describe('InscriptionForm', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        clearAuthSession();
    });

    it('affiche les trois champs, rien d’autre', () => {
        const { container } = render(<InscriptionForm />);
        expect(container.querySelectorAll('input')).toHaveLength(3);
        expect(field('login')).toHaveAttribute('autocomplete', 'username');
        expect(field('password')).toHaveAttribute('type', 'password');
        expect(field('confirmation')).toHaveAttribute('type', 'password');
    });

    it('champs vides : une erreur par champ, aucun appel', () => {
        render(<InscriptionForm />);
        fireEvent.click(submitButton());
        expect(alerts()).toEqual([
            'inscription_page.errors.login.required',
            'inscription_page.errors.mot_de_passe.required',
            'inscription_page.errors.confirmation_mot_de_passe.required',
        ]);
        expect(field('login')).toHaveAttribute('aria-invalid', 'true');
        expect(mocks.inscrire).not.toHaveBeenCalled();
    });

    it.each([
        [{ login: 'a'.repeat(51) }, 'login.too_long'],
        [{ password: 'court' }, 'mot_de_passe.too_short'],
        [{ password: 'a'.repeat(129) }, 'mot_de_passe.too_long'],
        [
            { confirmation: 'différent-12' },
            'confirmation_mot_de_passe.mismatch',
        ],
    ])('saisie invalide %j : aucun appel', (values, key) => {
        render(<InscriptionForm />);
        fill(values);
        fireEvent.click(submitButton());
        expect(alerts()).toEqual([`inscription_page.errors.${key}`]);
        expect(mocks.inscrire).not.toHaveBeenCalled();
    });

    it('après un envoi, l’erreur disparaît dès la correction', () => {
        render(<InscriptionForm />);
        fill({ password: 'court' });
        fireEvent.click(submitButton());
        fill();
        expect(alerts()).toEqual([]);
    });

    it('succès : transmet la saisie et ouvre la session', async () => {
        mocks.inscrire.mockResolvedValue(session);
        render(<InscriptionForm />);
        fill();
        fireEvent.click(submitButton());

        await waitFor(() => expect(getAuthSession()).toEqual(session));
        expect(mocks.inscrire).toHaveBeenCalledWith({
            login: 'alice',
            mot_de_passe: PASSWORD,
            confirmation_mot_de_passe: PASSWORD,
        });
    });

    it.each([
        [422, { detail: 'Ce login est déjà pris' }, 'Ce login est déjà pris'],
        [0, undefined, 'api_errors.inscription.network'],
        [500, undefined, 'api_errors.inscription.unknown'],
    ])(
        'erreur %i : message, saisie conservée, pas de session',
        async (status, details, message) => {
            mocks.inscrire.mockRejectedValue(
                new ApiError({ status, message: 'x', details })
            );
            render(<InscriptionForm />);
            fill();
            fireEvent.click(submitButton());

            expect(await screen.findByText(message)).toBeInTheDocument();
            expect(field('login')).toHaveValue('alice');
            expect(field('password')).toHaveValue(PASSWORD);
            expect(getAuthSession()).toBeNull();
            expect(submitButton()).not.toBeDisabled();
        }
    );

    it('double soumission : un seul appel', async () => {
        let resolve: (v: unknown) => void = () => {};
        mocks.inscrire.mockReturnValue(
            new Promise((r) => {
                resolve = r;
            })
        );
        render(<InscriptionForm />);
        fill();
        const form = field('login').closest('form') as HTMLFormElement;
        fireEvent.submit(form);
        fireEvent.submit(form);

        expect(mocks.inscrire).toHaveBeenCalledTimes(1);
        expect(
            screen.getByRole('button', { name: 'inscription_page.submitting' })
        ).toBeDisabled();
        await act(async () => {
            resolve(session);
        });
    });

    it('retour à l’éditeur', () => {
        render(<InscriptionForm />);
        fireEvent.click(
            screen.getByRole('button', {
                name: 'inscription_page.back_to_editor',
            })
        );
        expect(mocks.navigate).toHaveBeenCalledWith('/');
    });
});
