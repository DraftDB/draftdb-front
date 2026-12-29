import { describe, expect, it } from 'vitest';
import { lienVersConnexion, validerRetour } from '../retour';

describe('validerRetour', () => {
    it.each([
        '/',
        '/projets',
        '/compte',
        '/diagrams/00000000-0000-0000-0000-0000000000a1',
        '/templates/tags/web?tri=nom#haut',
        '/connexion-aide',
        '/projets?lien=https://exemple.fr',
    ])('accepte le chemin interne %s', (retour) => {
        expect(validerRetour(retour)).toBe(retour);
    });

    it.each([
        ['absent', null],
        ['vide', ''],
        ['relatif', 'projets'],
        ['autre site', '//site-pirate.example'],
        ['trois barres', '///site-pirate.example'],
        ['barre inversée', '/\\site-pirate.example'],
        ['barres inversées', '\\\\site-pirate.example'],
        ['barre inversée encodée', '/%5Csite-pirate.example'],
        ['barre encodée', '/%2Fsite-pirate.example'],
        ['point puis double barre', '/.//site-pirate.example'],
        ['remontée puis double barre', '/a/..//site-pirate.example'],
        ['https', 'https://site-pirate.example'],
        ['http', 'http://site-pirate.example'],
        ['majuscules', 'HTTPS://site-pirate.example'],
        ['javascript', 'javascript:alert(1)'],
        ['espace initial', ' //site-pirate.example'],
        ['tabulation', '/\t/site-pirate.example'],
        ['retour à la ligne', '/\n/site-pirate.example'],
        ['caractère nul', '/projets\u0000'],
        ['contrôle encodé', '/%0d%0aSet-Cookie'],
        ['encodage invalide', '/%E0%A4%A'],
        ['connexion', '/connexion'],
        ['connexion en boucle', '/connexion?retour=/projets'],
        ['connexion avec barre finale', '/connexion/'],
        ['connexion en majuscules', '/CONNEXION'],
        ['connexion encodée', '/%63onnexion'],
        ['connexion par détour', '/projets/../connexion'],
        ['inscription', '/inscription'],
        ['inscription avec ancre', '/inscription#a'],
    ])('refuse : %s', (_cas, retour) => {
        expect(validerRetour(retour)).toBeNull();
    });
});

describe('lienVersConnexion', () => {
    it('encode le chemin demandé', () => {
        expect(lienVersConnexion('/templates/tags/a?b=c&d=e')).toBe(
            '/connexion?retour=%2Ftemplates%2Ftags%2Fa%3Fb%3Dc%26d%3De'
        );
    });

    it.each([undefined, null, '/', '//pirate', '/connexion'])(
        'sans retour utile (%s) : /connexion seul',
        (retour) => {
            expect(lienVersConnexion(retour)).toBe('/connexion');
        }
    );
});
