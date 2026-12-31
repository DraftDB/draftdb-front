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

describe('traductions script_sql (CU 3.7)', () => {
    it('en et fr ont les mêmes clés, non vides', () => {
        const cles = keys(en.translation.script_sql).sort();
        expect(cles).toContain('.title');
        expect(keys(fr.translation.script_sql).sort()).toEqual(cles);
    });
});
