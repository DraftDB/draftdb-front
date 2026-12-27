import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({ API_URL: '/', USER_ID: '' }));
vi.mock('@/lib/env', () => mockEnv);

import { ouvrirSurInscription } from '../accueil-inscription';

const open = (path: string) => {
    window.history.replaceState(null, '', path);
    ouvrirSurInscription();
    return window.location.pathname;
};

describe('ouvrirSurInscription', () => {
    beforeEach(() => {
        mockEnv.API_URL = '/';
    });

    it('mode API : « / » mène à la création de compte', () => {
        expect(open('/')).toBe('/inscription');
    });

    it.each(['/diagrams/abc', '/projets', '/templates'])(
        'mode API : %s n’est pas redirigé',
        (path) => {
            expect(open(path)).toBe(path);
        }
    );

    it('mode local : rien ne change', () => {
        mockEnv.API_URL = '';
        expect(open('/')).toBe('/');
    });
});
