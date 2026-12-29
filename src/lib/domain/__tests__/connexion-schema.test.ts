import { describe, expect, it } from 'vitest';
import { getConnexionErrors, getMotDePasseErrors } from '../connexion-schema';

describe('getConnexionErrors', () => {
    it('accepte un mot de passe court : seul le serveur sait s’il est bon', () => {
        expect(getConnexionErrors({ login: 'a', mot_de_passe: 'x' })).toEqual(
            {}
        );
    });

    it.each([
        [{ login: ' ', mot_de_passe: 'x' }, { login: 'required' }],
        [{ login: 'a', mot_de_passe: '' }, { mot_de_passe: 'required' }],
        [
            { login: 'a'.repeat(51), mot_de_passe: 'a'.repeat(129) },
            { login: 'too_long', mot_de_passe: 'too_long' },
        ],
    ])('%j', (values, errors) => {
        expect(getConnexionErrors(values)).toEqual(errors);
    });
});

describe('getMotDePasseErrors', () => {
    const valide = {
        mot_de_passe_actuel: 'ancien-mot-12',
        nouveau_mot_de_passe: 'nouveau-mot-12',
        confirmation_mot_de_passe: 'nouveau-mot-12',
    };

    it('accepte une saisie correcte', () => {
        expect(getMotDePasseErrors(valide)).toEqual({});
    });

    it.each([
        [{ mot_de_passe_actuel: '' }, { mot_de_passe_actuel: 'required' }],
        [
            {
                nouveau_mot_de_passe: 'court',
                confirmation_mot_de_passe: 'court',
            },
            { nouveau_mot_de_passe: 'too_short' },
        ],
        [
            { confirmation_mot_de_passe: 'autre' },
            { confirmation_mot_de_passe: 'mismatch' },
        ],
        [
            { mot_de_passe_actuel: 'nouveau-mot-12' },
            { nouveau_mot_de_passe: 'same' },
        ],
    ])('%j', (changes, errors) => {
        expect(getMotDePasseErrors({ ...valide, ...changes })).toEqual(errors);
    });
});
