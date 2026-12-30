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

describe('traductions prise_de_main (CU 2.6 et 2.7)', () => {
    it('en et fr ont les mêmes clés, non vides', () => {
        const cles = keys(en.translation.prise_de_main).sort();
        expect(cles).toContain('.etats.libre');
        expect(keys(fr.translation.prise_de_main).sort()).toEqual(cles);
    });
});
