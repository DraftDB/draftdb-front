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

describe('traductions invite_participant_dialog (CU 1.2)', () => {
    it('en et fr ont les mêmes clés, non vides', () => {
        expect(keys(fr.translation.invite_participant_dialog).sort()).toEqual(
            keys(en.translation.invite_participant_dialog).sort()
        );
    });

    it.each([
        ['en', en],
        ['fr', fr],
    ] as const)('%s : une traduction par cas d’erreur', (_code, locale) => {
        expect(
            Object.keys(
                locale.translation.invite_participant_dialog!.errors
            ).sort()
        ).toEqual(
            [
                'aucun_role',
                'deja_participant',
                'forbidden',
                'network',
                'not_found',
                'unauthenticated',
                'unknown',
                'utilisateur_inconnu',
                'validation',
            ].sort()
        );
    });
});
