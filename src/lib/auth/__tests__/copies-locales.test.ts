import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DERNIER_COMPTE_KEY, preparerCopiesLocales } from '../copies-locales';

// La suppression dans IndexedDB est vérifiée dans un vrai navigateur :
// e2e/auth.spec.ts (happy-dom n'a pas d'IndexedDB).
const PROJET = '3f2b8c1e-0000-4000-8000-000000000001';
const supprimer = vi.fn();

describe('preparerCopiesLocales', () => {
    beforeEach(() => {
        localStorage.clear();
        supprimer.mockReset().mockResolvedValue(undefined);
    });

    it('même compte : rien n’est supprimé', async () => {
        localStorage.setItem(DERNIER_COMPTE_KEY, 'u1');
        localStorage.setItem(`draftdb_numero_sequence:${PROJET}`, '3');
        await preparerCopiesLocales('u1', supprimer);
        expect(supprimer).not.toHaveBeenCalled();
        expect(localStorage.getItem(`draftdb_numero_sequence:${PROJET}`)).toBe(
            '3'
        );
    });

    it.each([
        ['autre compte', 'u1'],
        ['aucun compte mémorisé', null],
    ])(
        '%s : copies du serveur supprimées, compte mémorisé',
        async (_cas, dernier) => {
            if (dernier) {
                localStorage.setItem(DERNIER_COMPTE_KEY, dernier);
            }
            localStorage.setItem(`draftdb_numero_sequence:${PROJET}`, '3');
            localStorage.setItem(`draftdb_projet_description:${PROJET}`, 'x');
            localStorage.setItem('draftdb_numero_sequence:local12', '1');
            localStorage.setItem('theme', 'dark');

            await preparerCopiesLocales('u2', supprimer);

            expect(supprimer).toHaveBeenCalledTimes(1);
            expect({ ...localStorage }).toEqual({
                [DERNIER_COMPTE_KEY]: 'u2',
                'draftdb_numero_sequence:local12': '1',
                theme: 'dark',
            });
        }
    );

    it('échec : la connexion continue, et la suppression sera retentée', async () => {
        localStorage.setItem(DERNIER_COMPTE_KEY, 'u1');
        supprimer.mockRejectedValue(new Error('IndexedDB indisponible'));
        await expect(
            preparerCopiesLocales('u2', supprimer)
        ).resolves.toBeUndefined();
        expect(localStorage.getItem(DERNIER_COMPTE_KEY)).toBe('u1');
    });
});
