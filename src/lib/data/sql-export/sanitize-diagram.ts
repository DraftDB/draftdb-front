import type { Diagram } from '@/lib/domain/diagram';
import type { DBTable } from '@/lib/domain/db-table';
import type { DBField } from '@/lib/domain/db-field';
import type { DBIndex } from '@/lib/domain/db-index';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import type { DBCustomType } from '@/lib/domain/db-custom-type';
import type { DBCheckConstraint } from '@/lib/domain/db-check-constraint';

/**
 * Assainissement du diagramme avant la génération d'un script SQL.
 *
 * Les exporteurs recopient tels quels les noms, types, tailles, valeurs par
 * défaut et expressions CHECK dans le script. Or ces valeurs viennent d'autres
 * participants (mode API) ou d'un fichier importé : sans contrôle, un type
 * `int; DROP TABLE users; --` produit un script qui supprime une table chez
 * celui qui l'exécute. Ce module rend chaque valeur inoffensive une fois
 * recopiée, quel que soit le dialecte :
 *
 * - noms : les caractères qui ferment un nom protégé (`"`, `` ` ``, `]`),
 *   le `;` et les caractères de contrôle sont retirés ;
 * - commentaires : les retours chariot deviennent des retours à la ligne (un
 *   `\r` termine un commentaire `--` pour PostgreSQL), les autres caractères
 *   de contrôle sont retirés ;
 * - types : seuls lettres, chiffres, espaces et `_ . , - ( ) [ ]` sont gardés,
 *   sans `--` ni parenthèses déséquilibrées ;
 * - taille (`characterMaximumLength`) : un entier, `n,m`, `max` ou `-1`,
 *   sinon elle est retirée ; précision et échelle : des entiers, sinon retirées ;
 * - valeurs par défaut et expressions CHECK : retirées si elles contiennent,
 *   hors chaîne littérale, un `;`, un début de commentaire, un caractère de
 *   contrôle ou des parenthèses déséquilibrées.
 *
 * Fonction pure : le diagramme reçu n'est pas modifié.
 */

// Caractères de contrôle C0 et DEL.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;
// Caractères de contrôle sauf \n et \t, gardés dans les commentaires.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_EXCEPT_NEWLINE = /[\u0000-\u0008\u000b-\u001f\u007f]/g;

// eslint-disable-next-line no-control-regex
const HAS_CONTROL_CHAR = /[\u0000-\u001f\u007f]/;

const stripIdentifier = (name: string): string =>
    name.replace(CONTROL_CHARS, '').replace(/["`\];]/g, '');

const ALREADY_QUOTED = /^(?:"(.*)"|`(.*)`|\[(.*)\])$/s;

/**
 * Nom sans caractère capable de fermer un nom protégé. Un nom déjà protégé
 * (`"x"`, `` `x` ``, `[x]`, gardé tel quel par les exporteurs) garde ses
 * délimiteurs ; seul son contenu est nettoyé.
 */
export const sanitizeSQLIdentifier = (name: string): string => {
    const quoted = ALREADY_QUOTED.exec(name);
    if (quoted) {
        const inner = quoted[1] ?? quoted[2] ?? quoted[3] ?? '';
        const open = name[0];
        const close = name[name.length - 1];
        return `${open}${stripIdentifier(inner)}${close}`;
    }
    return stripIdentifier(name);
};

const sanitizeOptionalIdentifier = <T extends string | null | undefined>(
    name: T
): T => (typeof name === 'string' ? sanitizeSQLIdentifier(name) : name) as T;

export const sanitizeSQLComment = <T extends string | null | undefined>(
    comment: T
): T =>
    (typeof comment === 'string'
        ? comment
              .replace(/\r\n?/g, '\n')
              .replace(CONTROL_CHARS_EXCEPT_NEWLINE, '')
        : comment) as T;

const hasBalancedParentheses = (value: string): boolean => {
    let depth = 0;
    for (const char of value) {
        if (char === '(') depth++;
        if (char === ')') depth--;
        if (depth < 0) return false;
    }
    return depth === 0;
};

const SAFE_TYPE_NAME = /^[\p{L}\p{N}_ .,()[\]-]*$/u;

export const isSafeSQLTypeName = (typeName: string): boolean =>
    SAFE_TYPE_NAME.test(typeName) &&
    !typeName.includes('--') &&
    hasBalancedParentheses(typeName);

/**
 * Nom de type sûr : inchangé s'il est déjà sûr, sinon réduit aux caractères
 * autorisés (le script échouera, mais n'exécutera rien d'autre).
 */
export const sanitizeSQLTypeName = (typeName: string): string => {
    if (isSafeSQLTypeName(typeName)) {
        return typeName;
    }
    return typeName
        .replace(/[^\p{L}\p{N}_ .,[\]-]/gu, '')
        .replace(/-{2,}/g, '-');
};

const SAFE_LENGTH = /^(\d+(\s*,\s*\d+)?|max|-1)$/i;

export const sanitizeCharacterMaximumLength = (
    value: string | null | undefined
): string | null | undefined => {
    if (value === null || value === undefined) {
        return value;
    }
    const trimmed = String(value).trim();
    return SAFE_LENGTH.test(trimmed) ? trimmed : undefined;
};

const sanitizeInteger = (
    value: number | null | undefined
): number | null | undefined => {
    if (value === null || value === undefined) {
        return value;
    }
    return Number.isInteger(value) ? value : undefined;
};

/**
 * Vrai si l'expression ne peut pas sortir de sa position dans l'instruction :
 * hors chaîne littérale ('…' ou "…", guillemet doublé pour l'échapper), pas de
 * `;`, de début de commentaire (`--`, `/*`, `#`) ni de parenthèse
 * déséquilibrée ; nulle part de caractère de contrôle ; chaînes bien fermées.
 *
 * L'antislash n'est jamais traité comme un échappement : MySQL le lit comme
 * tel, donc une chaîne qu'il prolongerait est vue ici comme refermée, et ce
 * qui suit est contrôlé (le test refuse plus, jamais moins).
 */
export const isSafeSQLExpression = (expression: string): boolean => {
    if (HAS_CONTROL_CHAR.test(expression)) {
        return false;
    }
    let quote: string | null = null;
    let depth = 0;
    for (let i = 0; i < expression.length; i++) {
        const char = expression[i];
        const next = expression[i + 1];
        if (quote) {
            if (char === quote) {
                if (next === quote) {
                    i++;
                } else {
                    quote = null;
                }
            }
            continue;
        }
        if (char === "'" || char === '"' || char === '`') {
            quote = char;
        } else if (char === ';' || char === '#') {
            return false;
        } else if (
            (char === '-' && next === '-') ||
            (char === '/' && next === '*') ||
            (char === '*' && next === '/')
        ) {
            return false;
        } else if (char === '(') {
            depth++;
        } else if (char === ')') {
            depth--;
            if (depth < 0) {
                return false;
            }
        }
    }
    return quote === null && depth === 0;
};

// Défaut ré-échappé par des imports/exports successifs : '''open'' -> 'open'.
const OVER_ESCAPED_LITERAL = /^'{2,}([^']*)'+$|^'+([^']*)'{2,}$/;

const sanitizeExpression = (
    expression: string | null | undefined
): string | null | undefined => {
    if (typeof expression !== 'string' || isSafeSQLExpression(expression)) {
        return expression;
    }
    const overEscaped = OVER_ESCAPED_LITERAL.exec(expression.trim());
    if (overEscaped) {
        return `'${overEscaped[1] ?? overEscaped[2]}'`;
    }
    return undefined;
};

export interface SanitizeOptions {
    /**
     * Garde les valeurs par défaut et expressions CHECK telles quelles. Pour le
     * flux DBML seulement : le script y est analysé par @dbml/core pour
     * produire du DBML, jamais exécuté, et le DBML garde les valeurs d'origine
     * (par exemple `'Ancient\'s Wisdom'`). Le reste est assaini quand même.
     */
    keepExpressions?: boolean;
}

const SAFE_INDEX_TYPE = /^[A-Za-z_]+$/;

const sanitizeField = (
    field: DBField,
    { keepExpressions = false }: SanitizeOptions
): DBField => ({
    ...field,
    name: sanitizeSQLIdentifier(field.name),
    type: field.type
        ? {
              ...field.type,
              name: sanitizeSQLTypeName(field.type.name ?? ''),
          }
        : field.type,
    characterMaximumLength: sanitizeCharacterMaximumLength(
        field.characterMaximumLength
    ),
    precision: sanitizeInteger(field.precision),
    scale: sanitizeInteger(field.scale),
    default: keepExpressions
        ? field.default
        : sanitizeExpression(field.default),
    check: keepExpressions ? field.check : sanitizeExpression(field.check),
    collation: sanitizeOptionalIdentifier(field.collation),
    comments: sanitizeSQLComment(field.comments),
});

const sanitizeIndex = (index: DBIndex): DBIndex => ({
    ...index,
    name: sanitizeSQLIdentifier(index.name),
    type:
        index.type && !SAFE_INDEX_TYPE.test(index.type)
            ? undefined
            : index.type,
    comments: sanitizeSQLComment(index.comments),
});

const sanitizeCheckConstraints = (
    constraints: DBCheckConstraint[] | null | undefined,
    { keepExpressions = false }: SanitizeOptions
): DBCheckConstraint[] | null | undefined =>
    constraints && !keepExpressions
        ? constraints.filter((constraint) =>
              isSafeSQLExpression(constraint.expression ?? '')
          )
        : constraints;

const sanitizeTable = (table: DBTable, options: SanitizeOptions): DBTable => ({
    ...table,
    name: sanitizeSQLIdentifier(table.name),
    schema: sanitizeOptionalIdentifier(table.schema),
    fields: (table.fields ?? []).map((field) => sanitizeField(field, options)),
    indexes: (table.indexes ?? []).map(sanitizeIndex),
    checkConstraints: sanitizeCheckConstraints(table.checkConstraints, options),
    comments: sanitizeSQLComment(table.comments),
});

const sanitizeRelationship = (
    relationship: DBRelationship
): DBRelationship => ({
    ...relationship,
    name: sanitizeSQLIdentifier(relationship.name ?? ''),
    sourceSchema: sanitizeOptionalIdentifier(relationship.sourceSchema),
    targetSchema: sanitizeOptionalIdentifier(relationship.targetSchema),
});

const sanitizeCustomType = (customType: DBCustomType): DBCustomType => ({
    ...customType,
    name: sanitizeSQLIdentifier(customType.name),
    schema: sanitizeOptionalIdentifier(customType.schema),
    values: customType.values?.map((value) => value.replace(CONTROL_CHARS, '')),
    fields: customType.fields?.map((field) => ({
        field: sanitizeSQLIdentifier(field.field),
        type: sanitizeSQLTypeName(field.type),
    })),
});

export const sanitizeDiagramForSQLExport = (
    diagram: Diagram,
    options: SanitizeOptions = {}
): Diagram => ({
    ...diagram,
    tables: diagram.tables?.map((table) => sanitizeTable(table, options)),
    relationships: diagram.relationships?.map(sanitizeRelationship),
    customTypes: diagram.customTypes?.map(sanitizeCustomType),
});
