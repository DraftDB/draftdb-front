import { describe, expect, it } from 'vitest';
import { en } from '../locales/en';
import { fr } from '../locales/fr';

type Tree = { [key: string]: string | Tree };

const table = (locale: { translation: unknown }) =>
    (locale.translation as { api_errors: Tree }).api_errors
        .table_update as Tree;

const REQUIRED_KEYS = [
    'title',
    'warnings_title',
    'confirm_title',
    'confirm_description',
    'confirm_action',
    'cancel',
    // une clé par cas d'erreur de describeTableApiError
    'unauthenticated',
    'forbidden',
    'not_found',
    'validation',
    'network',
    'unknown',
];

describe('traductions api_errors.table_update', () => {
    it.each([
        ['en', en],
        ['fr', fr],
    ] as const)(
        '%s : toutes les clés utilisées par le CU 2.2 existent et ne sont pas vides',
        (_code, locale) => {
            const keys = table(locale);
            for (const key of REQUIRED_KEYS) {
                expect(typeof keys[key], key).toBe('string');
                expect((keys[key] as string).trim(), key).not.toBe('');
            }
        }
    );

    it('en et fr ont exactement les mêmes clés', () => {
        expect(Object.keys(table(fr)).sort()).toEqual(
            Object.keys(table(en)).sort()
        );
    });

    it.each([
        ['en', en],
        ['fr', fr],
    ] as const)(
        '%s : la boîte de suppression utilise les variables {{name}} et {{table}}',
        (_code, locale) => {
            const keys = table(locale);
            expect(keys.confirm_title).toContain('{{name}}');
            expect(keys.confirm_description).toContain('{{table}}');
        }
    );
});
