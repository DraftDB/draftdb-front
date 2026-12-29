import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Garde-fous des comptes (CU 0.1 à 0.3) : si quelqu'un ajoute un de ces motifs
 * dans les fichiers qui manipulent le jeton ou un mot de passe, ce test échoue
 * et force une relecture.
 */
const DOSSIERS = [
    'src/lib/auth',
    'src/pages/connexion-page',
    'src/pages/compte-page',
    'src/pages/inscription-page',
    'src/components/auth-form',
    'src/components/auth-guard',
    'src/components/compte-menu',
];
const FILES = [
    'src/lib/api/auth-api.ts',
    'src/lib/api/http-core.ts',
    'src/lib/api/http-client.ts',
    'src/hooks/use-auth.ts',
    'src/hooks/use-auth-form.ts',
    'src/hooks/use-initial-session.ts',
    ...DOSSIERS.flatMap((dossier) =>
        readdirSync(resolve(process.cwd(), dossier))
            .filter((nom) => /\.tsx?$/.test(nom))
            .map((nom) => `${dossier}/${nom}`)
    ),
];
// Écrit seulement l'identifiant du dernier compte.
const COPIES_LOCALES = 'src/lib/auth/copies-locales.ts';

const source = (file: string) =>
    readFileSync(resolve(process.cwd(), file), 'utf8');

describe('garde-fous de sécurité des comptes', () => {
    it.each(FILES)('%s : ni journal, ni stockage, ni cookie lu', (file) => {
        expect(source(file)).not.toMatch(
            /console\.|document\.cookie|dangerouslySetInnerHTML/
        );
        if (file !== COPIES_LOCALES) {
            expect(source(file)).not.toMatch(
                /localStorage|sessionStorage|indexedDB|new Dexie/
            );
        }
    });

    it('le stockage du navigateur ne reçoit que l’identifiant du compte', () => {
        expect(source(COPIES_LOCALES).match(/setItem\([^)]*\)/g)).toEqual([
            'setItem(DERNIER_COMPTE_KEY, idCompte)',
        ]);
        expect(source(COPIES_LOCALES)).not.toMatch(/accessToken|login/);
    });

    it('les cookies ne partent que vers /api/auth', () => {
        const core = source('src/lib/api/http-core.ts');
        expect(core).toContain("const AUTH_PREFIX = '/api/auth/';");
        expect(core.match(/credentials/g)).toHaveLength(1);
        expect(core).not.toContain("'include'");
    });
});
