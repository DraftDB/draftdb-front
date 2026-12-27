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
    locale.translation.projets_page,
    locale.translation.api_errors!.inscription,
];

describe('traductions du CU 0.1', () => {
    it('en et fr ont les mêmes clés, non vides', () => {
        expect(sections(fr).map((s) => keys(s).sort())).toEqual(
            sections(en).map((s) => keys(s).sort())
        );
    });

    it.each([
        ['en', en],
        ['fr', fr],
    ] as const)('%s : une traduction par cas d’erreur', (_code, locale) => {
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
