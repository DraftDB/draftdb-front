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

describe('traductions temps_reel (EX-02)', () => {
    it('en et fr ont les mêmes clés, non vides', () => {
        const cles = keys(en.translation.temps_reel).sort();
        expect(cles).toContain('.etats.en_direct');
        expect(keys(fr.translation.temps_reel).sort()).toEqual(cles);
    });
});
