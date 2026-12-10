import { describe, expect, it } from 'vitest';
import {
    DiagramDiffError,
    MAX_TABLES,
    colorizeDiagram,
    diffDiagrams,
    isChronological,
    toDisplayText,
} from '../diagram-diff';

const field = (id: string, name: string, type = 'int', extra = {}) => ({
    id,
    name,
    type: { id: type, name: type },
    primaryKey: false,
    nullable: true,
    ...extra,
});
const table = (
    id: string,
    name: string,
    fields: unknown[] = [],
    extra = {}
) => ({
    id,
    name,
    x: 0,
    y: 0,
    color: '#000000',
    fields,
    indexes: [],
    ...extra,
});
const diagram = (tables: unknown[], relationships: unknown[] = []) => ({
    id: 'd',
    name: 'p',
    tables,
    relationships,
});

describe('diffDiagrams', () => {
    it('deux schémas identiques : aucune différence', () => {
        const d = diagram([table('t1', 'client', [field('f1', 'id')])]);
        const diff = diffDiagrams(d, structuredClone(d));
        expect(diff.isEmpty).toBe(true);
        expect(diff.entries).toEqual([]);
        expect(diff.tableStatus.size).toBe(0);
    });

    it('un déplacement, une largeur ou une couleur ne sont pas des différences', () => {
        const a = diagram([table('t1', 'client')]);
        const b = diagram([
            table('t1', 'client', [], {
                x: 400,
                y: 90,
                width: 300,
                color: '#fff',
            }),
        ]);
        expect(diffDiagrams(a, b).isEmpty).toBe(true);
    });

    it('table ajoutée et supprimée : une seule entrée chacune, colonnes non comptées à part', () => {
        const a = diagram([table('t1', 'ancienne', [field('f1', 'id')])]);
        const b = diagram([
            table('t2', 'nouvelle', [field('f2', 'id'), field('f3', 'nom')]),
        ]);
        const diff = diffDiagrams(a, b);
        expect(diff.added).toEqual({
            tables: 1,
            fields: 0,
            indexes: 0,
            relationships: 0,
        });
        expect(diff.removed).toEqual({
            tables: 1,
            fields: 0,
            indexes: 0,
            relationships: 0,
        });
        expect(diff.tableStatus.get('t1')).toBe('removed');
        expect(diff.tableStatus.get('t2')).toBe('added');
    });

    it('une table renommée est modifiée, pas supprimée puis ajoutée (RG-09)', () => {
        const diff = diffDiagrams(
            diagram([table('t1', 'client')]),
            diagram([table('t1', 'usager')])
        );
        expect(diff.added.tables).toBe(0);
        expect(diff.removed.tables).toBe(0);
        expect(diff.changed.tables).toBe(1);
        expect(diff.entries[0]?.changes).toEqual([
            { attribute: 'name', before: 'client', after: 'usager' },
        ]);
    });

    it('colonnes ajoutées, supprimées et modifiées : la table est modifiée une seule fois', () => {
        const a = diagram([
            table('t1', 'client', [
                field('f1', 'id'),
                field('f2', 'email', 'varchar'),
                field('f3', 'total'),
            ]),
        ]);
        const b = diagram([
            table('t1', 'client', [
                field('f1', 'id'),
                field('f2', 'courriel', 'varchar'),
                field('f4', 'statut', 'varchar'),
            ]),
        ]);
        const diff = diffDiagrams(a, b);
        expect(diff.added).toEqual({
            tables: 0,
            fields: 1,
            indexes: 0,
            relationships: 0,
        });
        expect(diff.removed).toEqual({
            tables: 0,
            fields: 1,
            indexes: 0,
            relationships: 0,
        });
        expect(diff.changed).toEqual({
            tables: 1,
            fields: 1,
            indexes: 0,
            relationships: 0,
        });
        expect(diff.tableStatus.get('t1')).toBe('changed');
        const renamed = diff.entries.find(
            (e) => e.object === 'field' && e.kind === 'changed'
        );
        expect(renamed?.tableName).toBe('client');
        expect(renamed?.name).toBe('courriel');
    });

    it('un changement de type de colonne est détecté', () => {
        const diff = diffDiagrams(
            diagram([table('t1', 'a', [field('f1', 'x', 'int')])]),
            diagram([table('t1', 'a', [field('f1', 'x', 'bigint')])])
        );
        expect(diff.entries[0]?.changes).toEqual([
            { attribute: 'type', before: 'int', after: 'bigint' },
        ]);
    });

    it('table renommée et colonne changée : comptée une seule fois comme modifiée', () => {
        const diff = diffDiagrams(
            diagram([table('t1', 'a', [field('f1', 'x', 'int')])]),
            diagram([table('t1', 'b', [field('f1', 'x', 'text')])])
        );
        expect(diff.changed.tables).toBe(1);
        expect(diff.changed.fields).toBe(1);
    });

    it('index et relations', () => {
        const idx = {
            id: 'i1',
            name: 'idx_a',
            unique: false,
            fieldIds: ['f1'],
        };
        const rel = {
            id: 'r1',
            name: 'fk_a',
            sourceTableId: 't1',
            targetTableId: 't2',
            sourceFieldId: 'f1',
            targetFieldId: 'f2',
            sourceCardinality: 'many',
            targetCardinality: 'one',
        };
        const a = diagram(
            [
                table('t1', 'a', [field('f1', 'x')], { indexes: [idx] }),
                table('t2', 'b', [field('f2', 'y')]),
            ],
            [rel]
        );
        const b = diagram(
            [
                table('t1', 'a', [field('f1', 'x')], {
                    indexes: [{ ...idx, unique: true }],
                }),
                table('t2', 'b', [field('f2', 'y')]),
            ],
            [
                { ...rel, targetCardinality: 'many' },
                { ...rel, id: 'r2', name: '' },
            ]
        );
        const diff = diffDiagrams(a, b);
        expect(diff.changed.indexes).toBe(1);
        expect(diff.changed.relationships).toBe(1);
        expect(diff.added.relationships).toBe(1);
        // relation sans nom : « source → cible »
        const nameless = diff.entries.find((e) => e.id === 'r2');
        expect(nameless?.name).toBe('a → b');
    });

    it('schémas sans tables ni relations : acceptés', () => {
        expect(diffDiagrams({}, {}).isEmpty).toBe(true);
    });

    it('refuse les structures inattendues', () => {
        const bad: unknown[] = [
            null,
            'texte',
            [],
            { tables: 'x' },
            { tables: [null] },
            { tables: [{ name: 'sans id' }] },
            { tables: [{ id: '' }] },
            { tables: [{ id: 'a' }, { id: 'a' }] },
            { tables: [{ id: 'a', fields: 'x' }] },
            { tables: [{ id: 'a', fields: [{ id: 'f' }, { id: 'f' }] }] },
            { tables: [], relationships: 5 },
        ];
        for (const value of bad) {
            expect(() => diffDiagrams(value, diagram([]))).toThrow(
                DiagramDiffError
            );
            expect(() => diffDiagrams(diagram([]), value)).toThrow(
                DiagramDiffError
            );
        }
    });

    it('refuse un schéma démesuré', () => {
        const tables = Array.from({ length: MAX_TABLES + 1 }, (_, i) => ({
            id: `t${i}`,
        }));
        expect(() => diffDiagrams({ tables }, diagram([]))).toThrow(
            DiagramDiffError
        );
    });

    it('ne se laisse pas piéger par des identifiants comme __proto__', () => {
        const a = diagram([table('__proto__', 'x'), table('constructor', 'y')]);
        const b = diagram([
            table('__proto__', 'x2'),
            table('constructor', 'y'),
        ]);
        const diff = diffDiagrams(a, b);
        expect(diff.changed.tables).toBe(1);
        expect(({} as Record<string, unknown>)['name']).toBeUndefined();
    });

    it('des valeurs non textuelles (objets) ne font pas planter et ne sont pas affichées', () => {
        const a = diagram([table('t1', 'a', [], { comments: { x: 1 } })]);
        const b = diagram([table('t1', 'a', [], { comments: 'note' })]);
        const diff = diffDiagrams(a, b);
        expect(diff.entries[0]?.changes[0]?.before).toBe('');
        expect(diff.entries[0]?.changes[0]?.after).toBe('note');
    });
});

describe('toDisplayText', () => {
    it('retire les caractères de contrôle et de sens de lecture, et tronque', () => {
        expect(toDisplayText('a\u0000b‮c\nd')).toBe('a b c d');
        expect(toDisplayText('x'.repeat(500)).length).toBe(121);
        expect(toDisplayText({})).toBe('');
        expect(toDisplayText(12)).toBe('12');
    });
});

describe('isChronological', () => {
    const v = (sequence: number | null, date: string | null = null) => ({
        isCurrent: false,
        sequence,
        date,
    });
    const current = { isCurrent: true, sequence: null, date: null };

    it('la plus petite séquence est la base', () => {
        expect(isChronological(v(3), v(9))).toBe(true);
        expect(isChronological(v(9), v(3))).toBe(false);
    });
    it("l'état actuel est toujours le plus récent", () => {
        expect(isChronological(v(9), current)).toBe(true);
        expect(isChronological(current, v(9))).toBe(false);
    });
    it("à séquence égale, la date tranche ; sinon l'ordre choisi est gardé", () => {
        expect(isChronological(v(5, '2026-01-02'), v(5, '2026-01-01'))).toBe(
            false
        );
        expect(isChronological(v(null), v(null))).toBe(true);
    });
});

describe('colorizeDiagram', () => {
    it("colore sur une copie, selon le côté, sans toucher à l'original", () => {
        const original = diagram([
            table('t1', 'a'),
            table('t2', 'b'),
            table('t3', 'c'),
        ]);
        const status = new Map([
            ['t1', 'removed'],
            ['t2', 'added'],
            ['t3', 'changed'],
        ] as const);
        const left = colorizeDiagram(original, status, [
            'removed',
            'changed',
        ]) as {
            tables: Array<{ id: string; color: string }>;
        };
        const right = colorizeDiagram(original, status, [
            'added',
            'changed',
        ]) as {
            tables: Array<{ id: string; color: string }>;
        };
        expect(left.tables.map((t) => t.color)).toEqual([
            '#ef4444',
            '#000000',
            '#f59e0b',
        ]);
        expect(right.tables.map((t) => t.color)).toEqual([
            '#000000',
            '#22c55e',
            '#f59e0b',
        ]);
        expect(
            (original.tables as Array<{ color: string }>).map((t) => t.color)
        ).toEqual(['#000000', '#000000', '#000000']);
    });
    it("refuse ce qui n'est pas un schéma", () => {
        expect(() => colorizeDiagram(null, new Map(), [])).toThrow(
            DiagramDiffError
        );
    });
});
