import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Garde-fous des CU 3.1 et 3.2 : si quelqu'un ajoute plus tard un de ces
 * motifs dans les fichiers de la fonctionnalité, ce test échoue et force une
 * relecture.
 *
 * Les chemins sont relatifs à la racine du projet (là où se lance Vitest) et
 * lus comme de simples chaînes : `new URL(..., import.meta.url)` n'est pas
 * fiable dans l'environnement happy-dom.
 */
const VERSION_HTTP = 'src/lib/api/version-http.ts';
const VIEWER = 'src/dialogs/consult-version-dialog/version-viewer.tsx';

const FILES = [
    VERSION_HTTP,
    'src/lib/api/versions.ts',
    'src/lib/api/version-history.ts',
    'src/lib/domain/version-rules.ts',
    'src/lib/domain/version-label.ts',
    'src/hooks/use-create-version.ts',
    'src/hooks/use-version-history.ts',
    'src/dialogs/create-version-dialog/create-version-dialog.tsx',
    'src/dialogs/consult-version-dialog/consult-version-dialog.tsx',
    VIEWER,
];

function readSource(file: string): string {
    return readFileSync(resolve(process.cwd(), file), 'utf8');
}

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
    ['écriture dans IndexedDB', /\bindexedDB\s*\.|new\s+Dexie|useStorage\s*\(/],
];

describe('garde-fous de sécurité des CU 3.1 et 3.2', () => {
    for (const file of FILES) {
        const source = readSource(file);
        for (const [label, pattern] of FORBIDDEN) {
            it(`${file} : pas de ${label}`, () => {
                expect(pattern.test(source)).toBe(false);
            });
        }
    }

    it("l'en-tête d'identité n'est construit que dans le transport commun", () => {
        for (const file of FILES.filter((name) => name !== VERSION_HTTP)) {
            expect(readSource(file).includes('X-User-Id')).toBe(false);
        }
    });

    it("le visualiseur d'une version reste isolé du schéma courant (CU 3.2)", () => {
        const source = readSource(VIEWER);
        // Stockage remplacé par le stockage « vide » et mode lecture seule.
        expect(
            /<storageContext\.Provider\s+value=\{storageInitialValue\}/.test(
                source
            )
        ).toBe(true);
        expect(/<ChartDBProvider[^>]*\breadonly\b/.test(source)).toBe(true);
    });
});
