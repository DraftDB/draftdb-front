import { describe, expect, it } from 'vitest';
import {
    VERSION_DESCRIPTION_MAX_LENGTH,
    VERSION_NAME_MAX_LENGTH,
    countCharacters,
    isForbiddenCodePoint,
    validateVersionForm,
} from '../version-rules';

const valid = { name: 'Version 1', description: 'Première version' };

describe('validateVersionForm', () => {
    it('accepte un nom et une description valides et les nettoie', () => {
        const result = validateVersionForm({
            name: '  Version 1  ',
            description: '  Première version  ',
        });
        expect(result).toEqual({
            ok: true,
            value: { nom: 'Version 1', description: 'Première version' },
        });
    });

    it('envoie les noms de champs du back (nom, description)', () => {
        const result = validateVersionForm(valid);
        expect(result.ok).toBe(true);
        if (result.ok) {
            expect(Object.keys(result.value).sort()).toEqual([
                'description',
                'nom',
            ]);
        }
    });

    it('exige le nom et la description (RG-18)', () => {
        const result = validateVersionForm({ name: '   ', description: '' });
        expect(result).toEqual({
            ok: false,
            errors: { name: 'required', description: 'required' },
        });
    });

    it('description facultative : acceptée vide, mais toujours contrôlée si remplie', () => {
        const empty = validateVersionForm(
            { name: 'v1', description: '   ' },
            { descriptionRequired: false }
        );
        expect(empty).toEqual({
            ok: true,
            value: { nom: 'v1', description: '' },
        });

        const filledButInvalid = validateVersionForm(
            { name: 'v1', description: 'a\u0000b' },
            { descriptionRequired: false }
        );
        expect(filledButInvalid.ok).toBe(false);
    });

    it('accepte exactement la longueur maximale et refuse au-delà', () => {
        const atLimit = validateVersionForm({
            name: 'a'.repeat(VERSION_NAME_MAX_LENGTH),
            description: 'b'.repeat(VERSION_DESCRIPTION_MAX_LENGTH),
        });
        expect(atLimit.ok).toBe(true);

        const over = validateVersionForm({
            name: 'a'.repeat(VERSION_NAME_MAX_LENGTH + 1),
            description: 'b'.repeat(VERSION_DESCRIPTION_MAX_LENGTH + 1),
        });
        expect(over).toEqual({
            ok: false,
            errors: { name: 'too_long', description: 'too_long' },
        });
    });

    it('compte les caractères comme le back (points de code, pas unités UTF-16)', () => {
        const emojis = '😀'.repeat(VERSION_NAME_MAX_LENGTH);
        expect(emojis.length).toBe(VERSION_NAME_MAX_LENGTH * 2);
        expect(countCharacters(emojis)).toBe(VERSION_NAME_MAX_LENGTH);
        const result = validateVersionForm({
            name: emojis,
            description: 'ok',
        });
        expect(result.ok).toBe(true);
    });

    it('refuse le caractère NUL, que la base rejette', () => {
        const result = validateVersionForm({
            name: 'abc\u0000def',
            description: 'ok',
        });
        expect(result).toEqual({
            ok: false,
            errors: { name: 'invalid_characters' },
        });
    });

    it('refuse les retours à la ligne dans le nom, pas dans la description', () => {
        const result = validateVersionForm({
            name: 'ligne 1\nligne 2',
            description: 'ligne 1\nligne 2\tfin',
        });
        expect(result).toEqual({
            ok: false,
            errors: { name: 'invalid_characters' },
        });
    });

    it('refuse les marques bidirectionnelles et les espaces de largeur nulle', () => {
        for (const character of [
            '\u202E',
            '\u2066',
            '\u200F',
            '\u200B',
            '\u2060',
            '\uFEFF',
            '\u2028',
        ]) {
            const result = validateVersionForm({
                name: `v${character}1`,
                description: `d${character}1`,
            });
            expect(result.ok).toBe(false);
        }
    });

    it('refuse les demi-codets isolés', () => {
        const result = validateVersionForm({
            name: 'abc\uD800',
            description: 'ok',
        });
        expect(result.ok).toBe(false);
    });

    it('garde les emojis composés et le persan (ZWJ et ZWNJ autorisés)', () => {
        const result = validateVersionForm({
            name: '👨‍👩‍👧 famille',
            description: 'می\u200Cخواهم',
        });
        expect(result.ok).toBe(true);
    });

    it("normalise en NFC pour qu'un même texte ait une seule écriture", () => {
        const decomposed = 'e\u0301'; // « é » en deux points de code
        const result = validateVersionForm({
            name: decomposed,
            description: 'ok',
        });
        expect(result.ok).toBe(true);
        if (result.ok) {
            expect(result.value.nom).toBe('\u00e9');
        }
    });

    it('ne plante pas sur une valeur absente', () => {
        const result = validateVersionForm({
            name: undefined as unknown as string,
            description: null as unknown as string,
        });
        expect(result.ok).toBe(false);
    });
});

describe('isForbiddenCodePoint', () => {
    it('autorise les tabulations et sauts de ligne seulement sur demande', () => {
        expect(isForbiddenCodePoint(0x0a)).toBe(true);
        expect(isForbiddenCodePoint(0x0a, true)).toBe(false);
        expect(isForbiddenCodePoint(0x00, true)).toBe(true);
    });
});
