import { describe, expect, it } from 'vitest';
import { en } from '../locales/en';
import { fr } from '../locales/fr';
import { describeCoherenceApiError } from '@/lib/api/coherence-api';
import { ApiError } from '@/lib/api/http-client';

type Tree = { [key: string]: string | Tree };

const panel = (locale: { translation: unknown }) =>
    (locale.translation as unknown as { coherence_panel: Tree })
        .coherence_panel;
const errors = (locale: { translation: unknown }) =>
    (locale.translation as unknown as { api_errors: { coherence: Tree } })
        .api_errors.coherence;

const PANEL_KEYS = [
    'nav_label',
    'title',
    'verify_button',
    'verifying',
    'source_server',
    'sequence',
    'stale',
    'local_mode',
    'not_checked',
    'no_issues',
    'no_issues_description',
    'errors',
    'warnings',
    'go_to_element',
];

const ERROR_KEYS = [
    'title',
    'unauthenticated',
    'forbidden',
    'network',
    'unknown',
];

describe('traductions coherence_panel', () => {
    it.each([
        ['en', en],
        ['fr', fr],
    ] as const)(
        '%s : toutes les clés du panneau existent et ne sont pas vides',
        (_c, locale) => {
            for (const key of PANEL_KEYS) {
                expect(typeof panel(locale)[key], key).toBe('string');
                expect((panel(locale)[key] as string).trim(), key).not.toBe('');
            }
        }
    );

    it('en et fr ont exactement les mêmes clés', () => {
        expect(Object.keys(panel(fr)).sort()).toEqual(
            Object.keys(panel(en)).sort()
        );
    });

    it('le français et l’anglais ne sont pas identiques (pas de texte oublié)', () => {
        for (const key of PANEL_KEYS) {
            expect(panel(fr)[key], key).not.toBe(panel(en)[key]);
        }
    });

    it.each([
        ['en', en],
        ['fr', fr],
    ] as const)('%s : les compteurs utilisent {{n}}', (_c, locale) => {
        expect(panel(locale).errors).toContain('{{n}}');
        expect(panel(locale).warnings).toContain('{{n}}');
        expect(panel(locale).sequence).toContain('{{n}}');
    });
});

describe('traductions api_errors.coherence', () => {
    it.each([
        ['en', en],
        ['fr', fr],
    ] as const)(
        '%s : toutes les clés existent et ne sont pas vides',
        (_c, locale) => {
            for (const key of ERROR_KEYS) {
                expect(typeof errors(locale)[key], key).toBe('string');
                expect((errors(locale)[key] as string).trim(), key).not.toBe(
                    ''
                );
            }
        }
    );

    it('en et fr ont exactement les mêmes clés', () => {
        expect(Object.keys(errors(fr)).sort()).toEqual(
            Object.keys(errors(en)).sort()
        );
    });

    it("n'a pas de clé « not_found » : le contrat du CU 2.5 n'a pas de réponse « introuvable »", () => {
        expect(errors(fr).not_found).toBeUndefined();
        expect(errors(en).not_found).toBeUndefined();
    });

    it.each([
        ['en', en],
        ['fr', fr],
    ] as const)('%s : chaque erreur décrite a sa traduction', (_c, locale) => {
        for (const status of [0, 401, 403, 422, 500, 404]) {
            const { descriptionKey, titleKey } = describeCoherenceApiError(
                new ApiError({ status, message: `HTTP ${status}` })
            );
            for (const fullKey of [descriptionKey, titleKey]) {
                const last = fullKey.split('.').pop() as string;
                expect(
                    typeof errors(locale)[last],
                    `${fullKey} (${status})`
                ).toBe('string');
            }
        }
    });

    it('le français et l’anglais ne sont pas identiques', () => {
        for (const key of ERROR_KEYS) {
            expect(errors(fr)[key], key).not.toBe(errors(en)[key]);
        }
    });
});
