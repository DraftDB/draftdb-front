import { describe, expect, it } from 'vitest';
import type { ParticipantsApiErrorKind } from '@/lib/api/participants-api';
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

// Record : ajouter un cas d'erreur sans le lister ici ne compile pas.
const CAS_ERREUR: Record<ParticipantsApiErrorKind, true> = {
    unauthenticated: true,
    forbidden: true,
    participant_introuvable: true,
    responsable_non_retirable: true,
    not_found: true,
    validation: true,
    network: true,
    unknown: true,
};

describe('traductions participants_dialog (CU 1.2 à 1.4)', () => {
    it('en et fr ont les mêmes clés, non vides', () => {
        const cles = keys(en.translation.participants_dialog).sort();
        expect(cles).toContain('.title');
        expect(keys(fr.translation.participants_dialog).sort()).toEqual(cles);
    });

    it.each([
        ['en', en],
        ['fr', fr],
    ] as const)('%s : une traduction par cas d’erreur', (_code, locale) => {
        expect(
            Object.keys(locale.translation.participants_dialog!.errors).sort()
        ).toEqual(Object.keys(CAS_ERREUR).sort());
    });

    it.each([
        ['en', en],
        ['fr', fr],
    ] as const)(
        '%s : les confirmations nomment la personne',
        (_code, locale) => {
            const { role_de, actions_de, retirer, transmettre } =
                locale.translation.participants_dialog!;
            for (const texte of [
                role_de,
                actions_de,
                retirer.title,
                transmettre.title,
            ]) {
                expect(texte).toContain('{{login}}');
            }
            expect(role_de).toContain('{{role}}');
        }
    );
});
