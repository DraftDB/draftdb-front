import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Garde-fous des CU 3.1, 3.2 et 3.3 : si quelqu'un ajoute plus tard un de ces
 * motifs dans les fichiers de la fonctionnalité, ce test échoue et force une
 * relecture.
 *
 * Les chemins sont relatifs à la racine du projet (là où se lance Vitest) et
 * lus comme de simples chaînes : `new URL(..., import.meta.url)` n'est pas
 * fiable dans l'environnement happy-dom.
 */
const VERSION_HTTP = 'src/lib/api/version-http.ts';
const VIEWER = 'src/dialogs/consult-version-dialog/version-viewer.tsx';

const COMPARE_DIALOG =
    'src/dialogs/compare-versions-dialog/compare-versions-dialog.tsx';
const READONLY_DIAGRAM =
    'src/dialogs/compare-versions-dialog/readonly-diagram.tsx';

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
    'src/lib/domain/diagram-diff.ts',
    'src/hooks/use-compare-versions.ts',
    COMPARE_DIALOG,
    READONLY_DIAGRAM,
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

describe('garde-fous de sécurité des CU 3.1, 3.2 et 3.3', () => {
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
            expect(
                /Authorization|Bearer|accessToken/.test(readSource(file))
            ).toBe(false);
        }
        expect(readSource(VERSION_HTTP)).toContain("credentials: 'omit'");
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

    it('les schémas comparés (CU 3.3) restent isolés du schéma courant', () => {
        const source = readSource(READONLY_DIAGRAM);
        expect(
            /<storageContext\.Provider\s+value=\{storageInitialValue\}/.test(
                source
            )
        ).toBe(true);
        expect(/<ChartDBProvider[^>]*\breadonly\b/.test(source)).toBe(true);
    });

    it("la comparaison (CU 3.3) n'utilise que des lectures et aucune route nouvelle", () => {
        const hook = readSource('src/hooks/use-compare-versions.ts');
        expect(/method:\s*['"](POST|PUT|PATCH|DELETE)['"]/.test(hook)).toBe(
            false
        );
        expect(/fetch\s*\(/.test(hook)).toBe(false);
        const history = readSource('src/lib/api/version-history.ts');
        expect(/method:\s*['"](POST|PUT|PATCH|DELETE)['"]/.test(history)).toBe(
            false
        );
    });

    it("le calcul des différences n'écrit nulle part et n'utilise pas de clé serveur comme propriété (CU 3.3)", () => {
        const source = readSource('src/lib/domain/diagram-diff.ts');
        expect(
            /fetch\s*\(|XMLHttpRequest|indexedDB|localStorage|sessionStorage/.test(
                source
            )
        ).toBe(false);
        expect(/\w+\[\s*(id|childId)\s*\]\s*=/.test(source)).toBe(false);
    });
});
