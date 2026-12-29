import { describe, expect, it } from 'vitest';
import { en } from '../locales/en';
import { fr } from '../locales/fr';

const keys = (value: unknown, prefix = ''): string[] =>
    typeof value === 'string'
        ? value.trim()
            ? [prefix]
            : []
        : Object.entries(value as Record<string, unknown>).flatMap(([k, v]) =>
              keys(v, `${prefix}.${k}`)
          );

const sections = (locale: typeof en | typeof fr) => [
    locale.translation.inscription_page,
    locale.translation.connexion_page,
    locale.translation.compte_page,
    locale.translation.compte_menu,
    locale.translation.auth_guard,
    locale.translation.projets_page,
    locale.translation.api_errors!.inscription,
    locale.translation.api_errors!.connexion,
    locale.translation.api_errors!.mot_de_passe,
    locale.translation.api_errors!.compte_bloque,
];

describe('traductions des comptes (CU 0.1 à 0.3)', () => {
    it('en et fr ont les mêmes clés, non vides', () => {
        expect(sections(fr).map((s) => keys(s).sort())).toEqual(
            sections(en).map((s) => keys(s).sort())
        );
    });

    it.each([
        ['en', en],
        ['fr', fr],
    ] as const)('%s : une traduction par cas d’erreur', (_code, locale) => {
        const { connexion, mot_de_passe } = locale.translation.api_errors!;
        const communs = [
            'network',
            'title',
            'unavailable',
            'unknown',
            'validation',
        ];
        expect(Object.keys(connexion).sort()).toEqual(
            [...communs, 'identifiants', 'invalid_response'].sort()
        );
        expect(Object.keys(mot_de_passe).sort()).toEqual(
            [...communs, 'actuel_faux'].sort()
        );
        expect(
            Object.keys(locale.translation.api_errors!.inscription).sort()
        ).toEqual(
            [
                'invalid_response',
                'network',
                'title',
                'unavailable',
                'unknown',
                'validation',
            ].sort()
        );
    });
});
