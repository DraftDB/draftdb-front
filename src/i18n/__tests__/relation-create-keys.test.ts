import { describe, expect, it } from 'vitest';
import { en } from '../locales/en';
import { fr } from '../locales/fr';
import { describeRelationApiError } from '@/lib/api/relations-api';
import { ApiError } from '@/lib/api/http-client';

type Tree = { [key: string]: string | Tree };

const relation = (locale: { translation: unknown }) =>
    (locale.translation as { api_errors: Tree }).api_errors
        .relation_create as Tree;

const REQUIRED_KEYS = [
    'title',
    'warnings_title',
    // une clé par cas d'erreur de describeRelationApiError
    'unauthenticated',
    'forbidden',
    'validation',
    'network',
    'unknown',
];

describe('traductions api_errors.relation_create', () => {
    it.each([
        ['en', en],
        ['fr', fr],
    ] as const)(
        '%s : toutes les clés utilisées par le CU 2.4 existent et ne sont pas vides',
        (_code, locale) => {
            const keys = relation(locale);
            for (const key of REQUIRED_KEYS) {
                expect(typeof keys[key], key).toBe('string');
                expect((keys[key] as string).trim(), key).not.toBe('');
            }
        }
    );

    it('en et fr ont exactement les mêmes clés', () => {
        expect(Object.keys(relation(fr)).sort()).toEqual(
            Object.keys(relation(en)).sort()
        );
    });

    it("n'a pas de clé « not_found » : le contrat du CU 2.4 n'a pas de 404", () => {
        expect(relation(fr).not_found).toBeUndefined();
        expect(relation(en).not_found).toBeUndefined();
    });

    it.each([
        ['en', en],
        ['fr', fr],
    ] as const)(
        '%s : chaque erreur décrite par describeRelationApiError a sa traduction',
        (_code, locale) => {
            const keys = relation(locale);
            const statuses = [0, 401, 403, 422, 500, 404];
            for (const status of statuses) {
                const { descriptionKey, titleKey } = describeRelationApiError(
                    new ApiError({ status, message: `HTTP ${status}` })
                );
                for (const fullKey of [descriptionKey, titleKey]) {
                    const last = fullKey.split('.').pop() as string;
                    expect(
                        typeof keys[last],
                        `${fullKey} (statut ${status})`
                    ).toBe('string');
                }
            }
        }
    );

    it('le français et l’anglais ne sont pas identiques (pas de texte oublié)', () => {
        for (const key of REQUIRED_KEYS) {
            expect(relation(fr)[key], key).not.toBe(relation(en)[key]);
        }
    });
});
