import { describe, expect, it } from 'vitest';
import { getInscriptionErrors, inscriptionSchema } from '../inscription-schema';

const PASSWORD = 'motdepasse-12';

const valid = {
    login: 'alice',
    mot_de_passe: PASSWORD,
    confirmation_mot_de_passe: PASSWORD,
};

const withPassword = (password: string) => ({
    ...valid,
    mot_de_passe: password,
    confirmation_mot_de_passe: password,
});

describe('inscriptionSchema', () => {
    it('accepte une saisie valide', () => {
        expect(getInscriptionErrors(valid)).toEqual({});
    });

    it.each(['', '   '])('login « %s » : obligatoire', (login) => {
        expect(getInscriptionErrors({ ...valid, login })).toEqual({
            login: 'required',
        });
    });

    it('login : 50 caractères acceptés, 51 refusés', () => {
        expect(
            getInscriptionErrors({ ...valid, login: 'a'.repeat(50) })
        ).toEqual({});
        expect(
            getInscriptionErrors({ ...valid, login: 'a'.repeat(51) })
        ).toEqual({ login: 'too_long' });
    });

    it('retire les espaces autour du login, pas du mot de passe', () => {
        const password = '  secret  12  ';
        expect(
            inscriptionSchema.parse({
                ...withPassword(password),
                login: '  alice  ',
            })
        ).toMatchObject({ login: 'alice', mot_de_passe: password });
    });

    it('mot de passe : 11 caractères refusés, 12 acceptés', () => {
        expect(getInscriptionErrors(withPassword('a'.repeat(11)))).toEqual({
            mot_de_passe: 'too_short',
        });
        expect(getInscriptionErrors(withPassword('a'.repeat(12)))).toEqual({});
    });

    it('mot de passe : 128 caractères acceptés, 129 refusés', () => {
        expect(getInscriptionErrors(withPassword('a'.repeat(128)))).toEqual({});
        expect(getInscriptionErrors(withPassword('a'.repeat(129)))).toEqual({
            mot_de_passe: 'too_long',
        });
    });

    it('confirmation différente', () => {
        expect(
            getInscriptionErrors({
                ...valid,
                confirmation_mot_de_passe: `${PASSWORD}!`,
            })
        ).toEqual({ confirmation_mot_de_passe: 'mismatch' });
    });

    it('confirmation vide : obligatoire avant « différente »', () => {
        expect(
            getInscriptionErrors({ ...valid, confirmation_mot_de_passe: '' })
        ).toEqual({ confirmation_mot_de_passe: 'required' });
    });

    it('signale tous les champs invalides en même temps', () => {
        expect(
            getInscriptionErrors({
                login: '',
                mot_de_passe: 'court',
                confirmation_mot_de_passe: 'autre',
            })
        ).toEqual({
            login: 'required',
            mot_de_passe: 'too_short',
            confirmation_mot_de_passe: 'mismatch',
        });
    });
});
