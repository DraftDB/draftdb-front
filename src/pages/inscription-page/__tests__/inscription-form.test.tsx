import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import type * as AuthService from '@/lib/auth/auth-service';

const mocks = vi.hoisted(() => ({ creerCompte: vi.fn() }));

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
        i18n: { language: 'fr' },
    }),
}));
vi.mock('@/lib/auth/auth-service', async (importOriginal) => ({
    ...(await importOriginal<typeof AuthService>()),
    creerCompte: mocks.creerCompte,
}));

import { ApiError } from '@/lib/api/http-client';
import { InscriptionForm } from '../inscription-form';

const PASSWORD = 'motdepasse-12';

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
        expect(mocks.creerCompte).not.toHaveBeenCalled();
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
        expect(mocks.creerCompte).not.toHaveBeenCalled();
    });

    it('après un envoi, l’erreur disparaît dès la correction', () => {
        render(<InscriptionForm />);
        fill({ password: 'court' });
        fireEvent.click(submitButton());
        fill();
        expect(alerts()).toEqual([]);
    });

    it('succès : transmet la saisie', async () => {
        mocks.creerCompte.mockResolvedValue(undefined);
        render(<InscriptionForm />);
        fill();
        fireEvent.click(submitButton());

        await waitFor(() => expect(submitButton()).not.toBeDisabled());
        expect(mocks.creerCompte).toHaveBeenCalledWith({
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
        'erreur %i : message, saisie conservée',
        async (status, details, message) => {
            mocks.creerCompte.mockRejectedValue(
                new ApiError({ status, message: 'x', details })
            );
            render(<InscriptionForm />);
            fill();
            fireEvent.click(submitButton());

            expect(await screen.findByText(message)).toBeInTheDocument();
            expect(field('login')).toHaveValue('alice');
            expect(field('password')).toHaveValue(PASSWORD);
            expect(submitButton()).not.toBeDisabled();
        }
    );

    it('double soumission : un seul appel', async () => {
        let resolve: (v: unknown) => void = () => {};
        mocks.creerCompte.mockReturnValue(
            new Promise((r) => {
                resolve = r;
            })
        );
        render(<InscriptionForm />);
        fill();
        const form = field('login').closest('form') as HTMLFormElement;
        fireEvent.submit(form);
        fireEvent.submit(form);

        expect(mocks.creerCompte).toHaveBeenCalledTimes(1);
        expect(
            screen.getByRole('button', { name: 'inscription_page.submitting' })
        ).toBeDisabled();
        await act(async () => {
            resolve(undefined);
        });
    });

    it('saisie invalide : le curseur va sur le premier champ en erreur', () => {
        render(<InscriptionForm />);
        fill({ password: 'court' });
        fireEvent.click(submitButton());
        expect(field('password')).toHaveFocus();
    });
});
