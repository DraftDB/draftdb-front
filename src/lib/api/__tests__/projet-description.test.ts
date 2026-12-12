import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    getProjetDescription,
    PROJET_DESCRIPTION_EVENT,
    setProjetDescription,
} from '../projet-description';

const ID = '3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c';

describe('description du projet (localStorage)', () => {
    beforeEach(() => localStorage.clear());

    it('relit la description enregistrée', () => {
        setProjetDescription(ID, 'Ventes en ligne');
        expect(getProjetDescription(ID)).toBe('Ventes en ligne');
    });

    it('garde les retours à la ligne', () => {
        setProjetDescription(ID, 'Ligne 1\nLigne 2');
        expect(getProjetDescription(ID)).toBe('Ligne 1\nLigne 2');
    });

    it.each([null, undefined, '', '   '])(
        'une description vide (%j) efface la valeur gardée',
        (empty) => {
            setProjetDescription(ID, 'Ancienne');
            setProjetDescription(ID, empty);
            expect(getProjetDescription(ID)).toBeUndefined();
        }
    );

    it('sépare les projets', () => {
        setProjetDescription(ID, 'A');
        setProjetDescription('autre', 'B');
        expect(getProjetDescription(ID)).toBe('A');
        expect(getProjetDescription('autre')).toBe('B');
    });

    it('sans identifiant : rien n’est lu ni écrit', () => {
        setProjetDescription('', 'X');
        expect(localStorage.length).toBe(0);
        expect(getProjetDescription('')).toBeUndefined();
    });

    it('prévient l’affichage à chaque écriture', () => {
        const listener = vi.fn();
        window.addEventListener(PROJET_DESCRIPTION_EVENT, listener);
        setProjetDescription(ID, 'Ventes');
        window.removeEventListener(PROJET_DESCRIPTION_EVENT, listener);
        expect(listener).toHaveBeenCalledTimes(1);
    });
});
