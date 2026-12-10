import { describe, it, expect } from 'vitest';
import { exportBaseSQL } from '../export-sql-script';
import {
    isSafeSQLExpression,
    isSafeSQLTypeName,
    sanitizeCharacterMaximumLength,
    sanitizeDiagramForSQLExport,
    sanitizeSQLComment,
    sanitizeSQLIdentifier,
    sanitizeSQLTypeName,
} from '../sanitize-diagram';
import { DatabaseType } from '@/lib/domain/database-type';
import type { Diagram } from '@/lib/domain/diagram';
import type { DBTable } from '@/lib/domain/db-table';
import type { DBField } from '@/lib/domain/db-field';
import type { DBRelationship } from '@/lib/domain/db-relationship';

/**
 * Texte réellement exécuté par le SGBD : chaînes littérales, noms protégés
 * et commentaires remplacés par des espaces. `backslash` : l'antislash
 * échappe le caractère suivant dans une chaîne (MySQL/MariaDB).
 */
const executableSQL = (sql: string, backslash = false): string => {
    let out = '';
    let i = 0;
    while (i < sql.length) {
        const char = sql[i];
        const next = sql[i + 1];
        if (char === '-' && next === '-') {
            while (i < sql.length && sql[i] !== '\n' && sql[i] !== '\r') i++;
            out += ' ';
        } else if (char === '/' && next === '*') {
            const end = sql.indexOf('*/', i + 2);
            i = end === -1 ? sql.length : end + 2;
            out += ' ';
        } else if (char === "'" || char === '"' || char === '`') {
            i++;
            while (i < sql.length) {
                if (backslash && char === "'" && sql[i] === '\\') {
                    i += 2;
                } else if (sql[i] === char && sql[i + 1] === char) {
                    i += 2;
                } else if (sql[i] === char) {
                    i++;
                    break;
                } else {
                    i++;
                }
            }
            out += ' X ';
        } else {
            out += char;
            i++;
        }
    }
    return out;
};

const INJECTED = /;\s*DROP\s+TABLE/i;

const expectNoInjection = (sql: string, backslash = false) => {
    expect(executableSQL(sql, backslash)).not.toMatch(INJECTED);
};

let idCounter = 0;
const testId = () => `id-${++idCounter}`;

const createField = (overrides: Partial<DBField>): DBField =>
    ({
        id: testId(),
        name: 'field',
        type: { id: 'integer', name: 'integer' },
        primaryKey: false,
        nullable: true,
        unique: false,
        createdAt: 0,
        ...overrides,
    }) as DBField;

const createTable = (overrides: Partial<DBTable>): DBTable =>
    ({
        id: testId(),
        name: 'users',
        fields: [
            createField({
                name: 'id',
                primaryKey: true,
                nullable: false,
            }),
        ],
        indexes: [],
        createdAt: 0,
        x: 0,
        y: 0,
        color: '#ffffff',
        isView: false,
        ...overrides,
    }) as DBTable;

const createDiagram = (
    databaseType: DatabaseType,
    tables: DBTable[],
    relationships: DBRelationship[] = []
): Diagram =>
    ({
        id: testId(),
        name: 'diagram',
        databaseType,
        tables,
        relationships,
        createdAt: new Date(0),
        updatedAt: new Date(0),
    }) as Diagram;

const tableWithField = (field: Partial<DBField>, table?: Partial<DBTable>) =>
    createTable({
        ...table,
        fields: [
            createField({ name: 'id', primaryKey: true, nullable: false }),
            createField({ name: 'payload', ...field }),
        ],
    });

const PAYLOAD = 'int; DROP TABLE users; --';

describe('sanitize-diagram : fonctions unitaires', () => {
    it('retire des noms les caractères qui ferment un nom protégé', () => {
        expect(sanitizeSQLIdentifier('a"b`c]d;e\nf')).toBe('abcdef');
        expect(sanitizeSQLIdentifier('nom de table')).toBe('nom de table');
        expect(sanitizeSQLIdentifier('état_civil')).toBe('état_civil');
    });

    it('accepte les types courants et refuse ceux qui sortent de leur place', () => {
        for (const type of [
            'integer',
            'character varying',
            'timestamp with time zone',
            'int[]',
            'user-defined',
            'numeric(10,2)',
            'public.humeur',
        ]) {
            expect(isSafeSQLTypeName(type)).toBe(true);
            expect(sanitizeSQLTypeName(type)).toBe(type);
        }
        expect(isSafeSQLTypeName(PAYLOAD)).toBe(false);
        expect(isSafeSQLTypeName('int--')).toBe(false);
        expect(isSafeSQLTypeName('int)')).toBe(false);
        expect(sanitizeSQLTypeName(PAYLOAD)).not.toMatch(/[;]|--/);
    });

    it('ne garde que des tailles numériques', () => {
        expect(sanitizeCharacterMaximumLength('255')).toBe('255');
        expect(sanitizeCharacterMaximumLength('10, 2')).toBe('10, 2');
        expect(sanitizeCharacterMaximumLength('max')).toBe('max');
        expect(sanitizeCharacterMaximumLength('-1')).toBe('-1');
        expect(sanitizeCharacterMaximumLength(null)).toBeNull();
        expect(sanitizeCharacterMaximumLength('1);DROP x')).toBeUndefined();
    });

    it("n'accepte une expression que si elle reste à sa place", () => {
        for (const expression of [
            "nextval('users_id_seq'::regclass)",
            "'it''s'",
            "'a;b -- c'",
            'now()',
            '0',
            'prix > 0 AND (remise < 50)',
        ]) {
            expect(isSafeSQLExpression(expression)).toBe(true);
        }
        for (const expression of [
            "'x'; DROP TABLE users; --'",
            "nextval('s'); DROP TABLE users",
            'x > 0); DROP TABLE users; --',
            '0 -- commentaire',
            '0 /* x */',
            '0 # x',
            "'non fermée",
            'f(',
            '1\nDROP TABLE users',
            "'a\\'; DROP TABLE users; -- '",
        ]) {
            expect(isSafeSQLExpression(expression)).toBe(false);
        }
    });

    it('transforme les retours chariot des commentaires en retours à la ligne', () => {
        expect(sanitizeSQLComment('a\rDROP\r\nb\u0000')).toBe('a\nDROP\nb');
        expect(sanitizeSQLComment(null)).toBeNull();
    });

    it('ne modifie pas le diagramme reçu', () => {
        const diagram = createDiagram(DatabaseType.POSTGRESQL, [
            tableWithField({
                type: { id: 'x', name: PAYLOAD },
                default: "'x'; DROP TABLE users; --'",
            }),
        ]);
        const snapshot = JSON.stringify(diagram);
        sanitizeDiagramForSQLExport(diagram);
        exportBaseSQL({
            diagram,
            targetDatabaseType: DatabaseType.POSTGRESQL,
        });
        expect(JSON.stringify(diagram)).toBe(snapshot);
    });
});

describe('export SQL : aucune instruction injectée', () => {
    const fieldPayloads: Array<[string, Partial<DBField>]> = [
        ['nom de type', { type: { id: 'x', name: PAYLOAD } }],
        [
            'taille',
            {
                type: { id: 'varchar', name: 'varchar' },
                characterMaximumLength: '1);DROP TABLE users;--',
            },
        ],
        ['défaut entre apostrophes', { default: "'x'; DROP TABLE users; --'" }],
        ['défaut nextval', { default: "nextval('s'); DROP TABLE users; --" }],
        ['défaut fonction', { default: 'f(); DROP TABLE users; --' }],
        ['commentaire \\r', { comments: 'x\r; DROP TABLE users; --' }],
    ];

    const targets: Array<[DatabaseType, DatabaseType, boolean]> = [
        [DatabaseType.POSTGRESQL, DatabaseType.POSTGRESQL, false],
        [DatabaseType.MYSQL, DatabaseType.MYSQL, true],
        [DatabaseType.POSTGRESQL, DatabaseType.MYSQL, true],
        [DatabaseType.POSTGRESQL, DatabaseType.SQL_SERVER, false],
        [DatabaseType.SQL_SERVER, DatabaseType.SQL_SERVER, false],
        [DatabaseType.SQLITE, DatabaseType.SQLITE, false],
        [DatabaseType.GENERIC, DatabaseType.POSTGRESQL, false],
    ];

    for (const [source, target, backslash] of targets) {
        for (const [label, field] of fieldPayloads) {
            it(`${source} → ${target} : ${label}`, () => {
                const sql = exportBaseSQL({
                    diagram: createDiagram(source, [tableWithField(field)]),
                    targetDatabaseType: target,
                });
                expect(sql).toContain('payload');
                expectNoInjection(sql, backslash);
            });
        }

        it(`${source} → ${target} : nom de table avec guillemet`, () => {
            const sql = exportBaseSQL({
                diagram: createDiagram(source, [
                    createTable({ name: 'x"; DROP TABLE users; --' }),
                ]),
                targetDatabaseType: target,
            });
            expectNoInjection(sql, backslash);
        });

        it(`${source} → ${target} : expression CHECK`, () => {
            const sql = exportBaseSQL({
                diagram: createDiagram(source, [
                    createTable({
                        checkConstraints: [
                            {
                                id: testId(),
                                expression: 'id > 0); DROP TABLE users; --',
                                createdAt: 0,
                            },
                        ],
                    }),
                ]),
                targetDatabaseType: target,
            });
            expectNoInjection(sql, backslash);
        });

        it(`${source} → ${target} : nom de relation`, () => {
            const users = createTable({ name: 'users' });
            const orders = createTable({
                name: 'orders',
                fields: [
                    createField({ name: 'id', primaryKey: true }),
                    createField({ name: 'user_id' }),
                ],
            });
            const sql = exportBaseSQL({
                diagram: createDiagram(
                    source,
                    [users, orders],
                    [
                        {
                            id: testId(),
                            name: 'fk; DROP TABLE users; --',
                            sourceTableId: orders.id,
                            targetTableId: users.id,
                            sourceFieldId: orders.fields[1].id,
                            targetFieldId: users.fields[0].id,
                            sourceCardinality: 'many',
                            targetCardinality: 'one',
                            createdAt: 0,
                        },
                    ]
                ),
                targetDatabaseType: target,
            });
            expectNoInjection(sql, backslash);
        });
    }

    it('MySQL : un antislash dans un commentaire ne ferme pas la chaîne', () => {
        const comment = "x\\'; DROP TABLE users; -- ";
        for (const source of [DatabaseType.MYSQL, DatabaseType.POSTGRESQL]) {
            const sql = exportBaseSQL({
                diagram: createDiagram(source, [
                    tableWithField(
                        { comments: comment },
                        { comments: comment }
                    ),
                ]),
                targetDatabaseType: DatabaseType.MYSQL,
            });
            expect(sql).toContain("COMMENT 'x\\\\''; DROP TABLE users; --'");
            expectNoInjection(sql, true);
        }
    });

    it('garde les valeurs légitimes', () => {
        const sql = exportBaseSQL({
            diagram: createDiagram(DatabaseType.POSTGRESQL, [
                createTable({
                    fields: [
                        createField({
                            name: 'id',
                            primaryKey: true,
                            default: "nextval('users_id_seq'::regclass)",
                        }),
                        createField({
                            name: 'nom',
                            type: { id: 'varchar', name: 'varchar' },
                            characterMaximumLength: '255',
                            default: "'it''s'",
                        }),
                    ],
                }),
            ]),
            targetDatabaseType: DatabaseType.POSTGRESQL,
        });
        expect(sql).toContain('varchar(255)');
        expect(sql).toContain("DEFAULT 'it''s'");
    });
});

describe('sanitize-diagram : cas particuliers', () => {
    it('garde les délimiteurs d’un nom déjà protégé, pas ce qui en sort', () => {
        expect(sanitizeSQLIdentifier('`mysql-table`')).toBe('`mysql-table`');
        expect(sanitizeSQLIdentifier('[dbo]')).toBe('[dbo]');
        expect(sanitizeSQLIdentifier('"x"; DROP TABLE users; --"')).toBe(
            '"x DROP TABLE users --"'
        );
        const sql = exportBaseSQL({
            diagram: createDiagram(DatabaseType.POSTGRESQL, [
                createTable({ name: '"x"; DROP TABLE users; --"' }),
            ]),
            targetDatabaseType: DatabaseType.POSTGRESQL,
        });
        expectNoInjection(sql);
    });

    it('corrige un défaut ré-échappé au lieu de le retirer', () => {
        const sanitized = sanitizeDiagramForSQLExport(
            createDiagram(DatabaseType.POSTGRESQL, [
                tableWithField({ default: "'''open''" }),
            ])
        );
        expect(sanitized.tables?.[0].fields[1].default).toBe("'open'");
    });

    it('flux DBML : garde les expressions, assainit le reste', () => {
        const sanitized = sanitizeDiagramForSQLExport(
            createDiagram(DatabaseType.POSTGRESQL, [
                tableWithField({
                    default: "'Ancient\\'s Wisdom'",
                    type: { id: 'x', name: PAYLOAD },
                }),
            ]),
            { keepExpressions: true }
        );
        const field = sanitized.tables?.[0].fields[1];
        expect(field?.default).toBe("'Ancient\\'s Wisdom'");
        expect(field?.type.name).not.toContain(';');
    });
});
