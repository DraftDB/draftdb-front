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

describe('traductions version_workflow (CU 3.4)', () => {
    it('en et fr ont les mêmes clés, non vides', () => {
        const cles = keys(en.translation.version_workflow).sort();
        expect(cles).toContain('.submit');
        expect(keys(fr.translation.version_workflow).sort()).toEqual(cles);
    });
});
