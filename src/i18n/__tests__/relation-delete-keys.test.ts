import { describe, expect, it } from 'vitest';
import { en } from '../locales/en';
import { fr } from '../locales/fr';

type Tree = { [key: string]: string | Tree };

const relationDelete = (locale: { translation: unknown }) =>
    (locale.translation as { api_errors: Tree }).api_errors
        .relation_delete as Tree;

// Le titre et une clé par cas d'erreur de describeRelationDeleteApiError.
const REQUIRED_KEYS = [
    'title',
    'unauthenticated',
    'forbidden',
    'network',
    'unavailable',
    'unknown',
];

describe('traductions api_errors.relation_delete', () => {
    it.each([
        ['en', en],
        ['fr', fr],
    ] as const)(
        '%s : toutes les clés de la suppression de relation existent et ne sont pas vides',
        (_code, locale) => {
            const keys = relationDelete(locale);
            for (const key of REQUIRED_KEYS) {
                expect(typeof keys[key], key).toBe('string');
                expect((keys[key] as string).trim(), key).not.toBe('');
            }
        }
    );

    it('en et fr ont exactement les mêmes clés', () => {
        expect(Object.keys(relationDelete(fr)).sort()).toEqual(
            Object.keys(relationDelete(en)).sort()
        );
    });
});
