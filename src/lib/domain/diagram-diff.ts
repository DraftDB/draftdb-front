/**
 * Différences entre deux schémas (CU 3.3).
 *
 * Les éléments sont associés par identifiant (RG-09, P3) : une table ou une
 * colonne renommée est « modifiée », pas « supprimée puis ajoutée ». La
 * position (x, y), la largeur et la couleur d'une table ne comptent pas : un
 * simple déplacement n'est pas une différence (dossier, § 4.7.10).
 *
 * Les schémas viennent du serveur : rien n'y est supposé. Toute structure
 * inattendue lève `DiagramDiffError`, et les tailles sont plafonnées.
 * Aucune clé venue du serveur ne sert de nom de propriété : seules des `Map`
 * sont utilisées.
 *
 * Ce calcul est écrit ici plutôt que d'appeler `generateDiff` de ChartDB :
 * voir le LISEZ-MOI (section « generateDiff »).
 */

export type DiffKind = 'added' | 'removed' | 'changed';
export type DiffObject = 'table' | 'field' | 'index' | 'relationship';

export interface AttributeChange {
    attribute: string;
    before: string;
    after: string;
}

export interface DiffEntry {
    kind: DiffKind;
    object: DiffObject;
    id: string;
    /** Nom de la table concernée (vide pour une relation entre deux tables inconnues). */
    tableName: string;
    /** Nom de l'élément (table, colonne, index ou relation). */
    name: string;
    changes: AttributeChange[];
}

export interface DiffCounts {
    tables: number;
    fields: number;
    indexes: number;
    relationships: number;
}

export interface DiagramDiff {
    entries: DiffEntry[];
    added: DiffCounts;
    removed: DiffCounts;
    changed: DiffCounts;
    /** État de chaque table différente, par identifiant de table. */
    tableStatus: Map<string, DiffKind>;
    isEmpty: boolean;
}

export class DiagramDiffError extends Error {
    constructor() {
        super('Schéma illisible');
        this.name = 'DiagramDiffError';
    }
}

export const MAX_TABLES = 2000;
export const MAX_FIELDS_PER_TABLE = 1000;
export const MAX_INDEXES_PER_TABLE = 200;
export const MAX_RELATIONSHIPS = 5000;
const MAX_ID_LENGTH = 200;
const MAX_VALUE_LENGTH = 120;

const TABLE_ATTRIBUTES = ['name', 'schema', 'comments', 'isView'] as const;
const FIELD_ATTRIBUTES = [
    'name',
    'type',
    'primaryKey',
    'unique',
    'nullable',
    'default',
    'comments',
    'characterMaximumLength',
    'precision',
    'scale',
    'increment',
    'collation',
] as const;
const INDEX_ATTRIBUTES = ['name', 'unique', 'fieldIds', 'type'] as const;
const RELATIONSHIP_ATTRIBUTES = [
    'name',
    'sourceTableId',
    'targetTableId',
    'sourceFieldId',
    'targetFieldId',
    'sourceCardinality',
    'targetCardinality',
] as const;

type Raw = Record<string, unknown>;

function isRaw(value: unknown): value is Raw {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Texte sûr à afficher : sans caractère de contrôle, court. */
export function toDisplayText(value: unknown): string {
    let text: string;
    if (typeof value === 'string') {
        text = value;
    } else if (typeof value === 'number' || typeof value === 'boolean') {
        text = String(value);
    } else if (Array.isArray(value)) {
        text = value
            .map((item) =>
                typeof item === 'string' ||
                typeof item === 'number' ||
                typeof item === 'boolean'
                    ? String(item)
                    : '…'
            )
            .join(', ');
    } else {
        return '';
    }
    let cleaned = '';
    for (const character of text.normalize('NFC')) {
        const code = character.codePointAt(0) ?? 0;
        const control =
            code <= 0x1f ||
            (code >= 0x7f && code <= 0x9f) ||
            (code >= 0x200b && code <= 0x200f) ||
            (code >= 0x202a && code <= 0x202e) ||
            (code >= 0x2066 && code <= 0x2069) ||
            code === 0xfeff;
        cleaned += control ? ' ' : character;
    }
    cleaned = cleaned.replace(/\s+/g, ' ').trim();
    const characters = Array.from(cleaned);
    return characters.length > MAX_VALUE_LENGTH
        ? `${characters.slice(0, MAX_VALUE_LENGTH).join('')}…`
        : cleaned;
}

/** Valeur comparable d'un attribut : texte, jamais un objet. */
function comparable(value: unknown, attribute: string): string {
    if (attribute === 'type' && isRaw(value)) {
        const id = value['id'] ?? value['name'];
        return typeof id === 'string' ? id : '';
    }
    if (value === undefined || value === null) {
        return '';
    }
    if (typeof value === 'string') {
        return value;
    }
    if (typeof value === 'number' || typeof value === 'boolean') {
        return String(value);
    }
    if (Array.isArray(value)) {
        return value
            .map((item) =>
                typeof item === 'string' ||
                typeof item === 'number' ||
                typeof item === 'boolean'
                    ? String(item)
                    : '?'
            )
            .join(',');
    }
    return '?';
}

function readId(value: unknown): string {
    if (
        typeof value !== 'string' ||
        value === '' ||
        value.length > MAX_ID_LENGTH
    ) {
        throw new DiagramDiffError();
    }
    return value;
}

function readList(value: unknown, max: number): Raw[] {
    if (value === undefined || value === null) {
        return [];
    }
    if (!Array.isArray(value) || value.length > max) {
        throw new DiagramDiffError();
    }
    const items: Raw[] = [];
    for (const item of value) {
        if (!isRaw(item)) {
            throw new DiagramDiffError();
        }
        items.push(item);
    }
    return items;
}

function indexById(items: Raw[]): Map<string, Raw> {
    const map = new Map<string, Raw>();
    for (const item of items) {
        const id = readId(item['id']);
        if (map.has(id)) {
            throw new DiagramDiffError();
        }
        map.set(id, item);
    }
    return map;
}

interface ParsedTable {
    raw: Raw;
    fields: Map<string, Raw>;
    indexes: Map<string, Raw>;
}

interface ParsedDiagram {
    tables: Map<string, ParsedTable>;
    relationships: Map<string, Raw>;
}

function parseDiagram(value: unknown): ParsedDiagram {
    if (!isRaw(value)) {
        throw new DiagramDiffError();
    }
    const tables = new Map<string, ParsedTable>();
    for (const [id, raw] of indexById(readList(value['tables'], MAX_TABLES))) {
        tables.set(id, {
            raw,
            fields: indexById(readList(raw['fields'], MAX_FIELDS_PER_TABLE)),
            indexes: indexById(readList(raw['indexes'], MAX_INDEXES_PER_TABLE)),
        });
    }
    return {
        tables,
        relationships: indexById(
            readList(value['relationships'], MAX_RELATIONSHIPS)
        ),
    };
}

function changesBetween(
    before: Raw,
    after: Raw,
    attributes: readonly string[]
): AttributeChange[] {
    const changes: AttributeChange[] = [];
    for (const attribute of attributes) {
        const a = comparable(before[attribute], attribute);
        const b = comparable(after[attribute], attribute);
        if (a !== b) {
            changes.push({
                attribute,
                before: toDisplayText(
                    attribute === 'type' && isRaw(before[attribute])
                        ? a
                        : before[attribute]
                ),
                after: toDisplayText(
                    attribute === 'type' && isRaw(after[attribute])
                        ? b
                        : after[attribute]
                ),
            });
        }
    }
    return changes;
}

const emptyCounts = (): DiffCounts => ({
    tables: 0,
    fields: 0,
    indexes: 0,
    relationships: 0,
});

function tableName(table: ParsedTable | undefined): string {
    return table ? toDisplayText(table.raw['name']) : '';
}

/**
 * Compare `base` (la plus ancienne) et `target` (la plus récente) : « ajouté »
 * veut dire présent seulement dans `target`.
 */
export function diffDiagrams(base: unknown, target: unknown): DiagramDiff {
    const a = parseDiagram(base);
    const b = parseDiagram(target);

    const entries: DiffEntry[] = [];
    const added = emptyCounts();
    const removed = emptyCounts();
    const changed = emptyCounts();
    const tableStatus = new Map<string, DiffKind>();

    const counts: Record<DiffKind, DiffCounts> = { added, removed, changed };
    const key: Record<DiffObject, keyof DiffCounts> = {
        table: 'tables',
        field: 'fields',
        index: 'indexes',
        relationship: 'relationships',
    };
    const push = (
        kind: DiffKind,
        object: DiffObject,
        id: string,
        table: string,
        name: string,
        changes: AttributeChange[] = []
    ) => {
        entries.push({ kind, object, id, tableName: table, name, changes });
        // Les tables modifiées sont comptées à la fin, d'après leur statut.
        if (!(object === 'table' && kind === 'changed')) {
            counts[kind][key[object]] += 1;
        }
    };

    // Tables présentes avant : supprimées, ou comparées avec leur version récente.
    for (const [id, before] of a.tables) {
        const after = b.tables.get(id);
        if (after === undefined) {
            push('removed', 'table', id, tableName(before), tableName(before));
            tableStatus.set(id, 'removed');
            continue;
        }
        const name = tableName(after);
        let touched = false;

        const ownChanges = changesBetween(
            before.raw,
            after.raw,
            TABLE_ATTRIBUTES
        );
        if (ownChanges.length > 0) {
            push('changed', 'table', id, name, name, ownChanges);
            touched = true;
        }

        const sections: Array<
            [DiffObject, Map<string, Raw>, Map<string, Raw>, readonly string[]]
        > = [
            ['field', before.fields, after.fields, FIELD_ATTRIBUTES],
            ['index', before.indexes, after.indexes, INDEX_ATTRIBUTES],
        ];
        for (const [object, was, now, attributes] of sections) {
            for (const [childId, previous] of was) {
                const current = now.get(childId);
                if (current === undefined) {
                    push(
                        'removed',
                        object,
                        childId,
                        name,
                        toDisplayText(previous['name'])
                    );
                    touched = true;
                    continue;
                }
                const changes = changesBetween(previous, current, attributes);
                if (changes.length > 0) {
                    push(
                        'changed',
                        object,
                        childId,
                        name,
                        toDisplayText(current['name']),
                        changes
                    );
                    touched = true;
                }
            }
            for (const [childId, current] of now) {
                if (!was.has(childId)) {
                    push(
                        'added',
                        object,
                        childId,
                        name,
                        toDisplayText(current['name'])
                    );
                    touched = true;
                }
            }
        }
        if (touched) {
            tableStatus.set(id, 'changed');
        }
    }

    // Tables nouvelles : leurs colonnes font partie de la table, pas comptées à part.
    for (const [id, after] of b.tables) {
        if (!a.tables.has(id)) {
            push('added', 'table', id, tableName(after), tableName(after));
            tableStatus.set(id, 'added');
        }
    }

    // Relations : le nom, sinon « table source → table cible ».
    const relationName = (raw: Raw, diagram: ParsedDiagram): string => {
        const own = toDisplayText(raw['name']);
        if (own !== '') {
            return own;
        }
        const source = diagram.tables.get(comparable(raw['sourceTableId'], ''));
        const target = diagram.tables.get(comparable(raw['targetTableId'], ''));
        return `${tableName(source)} → ${tableName(target)}`;
    };
    for (const [id, before] of a.relationships) {
        const after = b.relationships.get(id);
        if (after === undefined) {
            push('removed', 'relationship', id, '', relationName(before, a));
            continue;
        }
        const changes = changesBetween(before, after, RELATIONSHIP_ATTRIBUTES);
        if (changes.length > 0) {
            push(
                'changed',
                'relationship',
                id,
                '',
                relationName(after, b),
                changes
            );
        }
    }
    for (const [id, after] of b.relationships) {
        if (!a.relationships.has(id)) {
            push('added', 'relationship', id, '', relationName(after, b));
        }
    }

    // Une table est « modifiée » une seule fois, qu'elle ait changé elle-même
    // ou par ses colonnes ou ses index.
    for (const status of tableStatus.values()) {
        if (status === 'changed') {
            changed.tables += 1;
        }
    }

    return {
        entries,
        added,
        removed,
        changed,
        tableStatus,
        isEmpty: entries.length === 0,
    };
}

/** Ordre chronologique : la plus ancienne sert de base (dossier, § 4.7.10). */
export interface ComparableSide {
    isCurrent: boolean;
    sequence: number | null;
    date: string | null;
}

export function isChronological(a: ComparableSide, b: ComparableSide): boolean {
    if (a.isCurrent !== b.isCurrent) {
        // L'état actuel est toujours le plus récent.
        return b.isCurrent;
    }
    if (
        a.sequence !== null &&
        b.sequence !== null &&
        a.sequence !== b.sequence
    ) {
        return a.sequence < b.sequence;
    }
    const dateA = a.date === null ? NaN : Date.parse(a.date);
    const dateB = b.date === null ? NaN : Date.parse(b.date);
    if (!Number.isNaN(dateA) && !Number.isNaN(dateB) && dateA !== dateB) {
        return dateA < dateB;
    }
    // Rien ne permet de trancher : l'ordre choisi par l'utilisateur est gardé.
    return true;
}

export const DIFF_COLORS: Record<DiffKind, string> = {
    added: '#22c55e',
    removed: '#ef4444',
    changed: '#f59e0b',
};

/**
 * Copie du schéma où les tables concernées prennent la couleur de leur
 * différence : l'original n'est pas modifié. `statuses` ne garde que les
 * états à montrer de ce côté (supprimées à gauche, ajoutées à droite).
 */
export function colorizeDiagram(
    diagram: unknown,
    tableStatus: Map<string, DiffKind>,
    showKinds: readonly DiffKind[]
): Raw {
    if (!isRaw(diagram)) {
        throw new DiagramDiffError();
    }
    const tables = diagram['tables'];
    if (!Array.isArray(tables)) {
        return { ...diagram };
    }
    return {
        ...diagram,
        tables: tables.map((table: unknown) => {
            if (!isRaw(table) || typeof table['id'] !== 'string') {
                return table;
            }
            const status = tableStatus.get(table['id']);
            return status !== undefined && showKinds.includes(status)
                ? { ...table, color: DIFF_COLORS[status] }
                : table;
        }),
    };
}
