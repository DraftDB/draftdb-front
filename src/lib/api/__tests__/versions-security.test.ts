import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Garde-fous du CU 3.1 : si quelqu'un ajoute plus tard un de ces motifs dans
 * les fichiers de la fonctionnalité, ce test échoue et force une relecture.
 */
const FILES = [
    '../versions.ts',
    '../../domain/version-rules.ts',
    '../../../hooks/use-create-version.ts',
    '../../../dialogs/create-version-dialog/create-version-dialog.tsx',
];

const FORBIDDEN: Array<[string, RegExp]> = [
    [
        'injection de HTML',
        /dangerouslySetInnerHTML|\.innerHTML|insertAdjacentHTML|document\.write/,
    ],
    ['exécution de code', /\beval\s*\(|new Function\s*\(/],
    ["cookies envoyés à l'API", /credentials:\s*['"](include|same-origin)['"]/],
    [
        'écriture dans le stockage du navigateur',
        /(local|session)Storage\.setItem|document\.cookie/,
    ],
    [
        'journalisation (identité, réponses du serveur)',
        /console\.(log|debug|info|warn|error)/,
    ],
    ['redirection suivie sans contrôle', /redirect:\s*['"]follow['"]/],
];

describe('garde-fous de sécurité du CU 3.1', () => {
    for (const file of FILES) {
        const source = readFileSync(new URL(file, import.meta.url), 'utf8');
        for (const [label, pattern] of FORBIDDEN) {
            it(`${file} : pas de ${label}`, () => {
                expect(pattern.test(source)).toBe(false);
            });
        }
    }

    it("l'en-tête d'identité n'est construit que dans le client API", () => {
        for (const file of FILES.slice(1)) {
            const source = readFileSync(new URL(file, import.meta.url), 'utf8');
            expect(source.includes('X-User-Id')).toBe(false);
        }
    });
});
