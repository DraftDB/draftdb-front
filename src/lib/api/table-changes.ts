import type { DBTable } from '@/lib/domain/db-table';
import type { DBField } from '@/lib/domain/db-field';
import {
    FIELD_CHAMPS_KEYS,
    type FieldChampsKey,
    type PatchTableBody,
} from './tables-api';

/**
 * Un changement envoyé au serveur (une requête PATCH) et ce qu'il change dans
 * l'état local une fois accepté.
 */
export interface PlannedChange<T> {
    body: PatchTableBody;
    local: Partial<T>;
}

export interface ChangePlan<T> {
    /** Changements à envoyer, dans l'ordre. Une requête chacun (P2, RG-16). */
    changes: PlannedChange<T>[];
    /** Propriétés que cette route ne prend pas (position, couleur, commentaire…). */
    localOnly: Partial<T>;
}

const has = (object: object, key: string): boolean =>
    Object.prototype.hasOwnProperty.call(object, key);

const sameValue = (a: unknown, b: unknown): boolean =>
    JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Valeur envoyée pour une propriété de colonne éventuellement vidée. */
const champValue = (key: FieldChampsKey, value: unknown): unknown => {
    if (key === 'nullable') {
        return value ?? true;
    }
    if (key === 'unique' || key === 'increment') {
        return Boolean(value);
    }
    return value ?? null;
};

/** Partial sans les clés données. */
const omitKeys = <T extends object>(
    source: Partial<T>,
    keys: readonly string[]
): Partial<T> =>
    Object.fromEntries(
        Object.entries(source).filter(([key]) => !keys.includes(key))
    ) as Partial<T>;

/**
 * Changements d'une table (CU 2.2) : seul le nom a une route (renommer_table).
 * Position, largeur et couleur partent à part (`disposition-api.ts`) ; schéma,
 * commentaire… restent locaux.
 */
export const planTableChanges = (
    table: DBTable,
    partial: Partial<DBTable>
): ChangePlan<DBTable> => {
    const changes: PlannedChange<DBTable>[] = [];
    let localOnly: Partial<DBTable> = partial;

    if (has(partial, 'name')) {
        const name = (partial.name ?? '').trim();
        if (name !== table.name) {
            changes.push({
                body: { nature: 'renommer_table', name },
                local: { name },
            });
        }
        localOnly = omitKeys(localOnly, ['name']);
    }

    return { changes, localOnly };
};

/**
 * Changements d'une colonne (CU 2.2). Une requête par changement :
 *  - renommer_colonne pour le nom ;
 *  - modifier_colonne pour les propriétés du contrat (type, taille, précision,
 *    nullabilité, valeur par défaut, unicité, auto-incrément) ;
 *  - changer_cle_primaire pour primaryKey, avec la nouvelle liste complète.
 * Une propriété vidée (undefined) est envoyée explicitement : JSON.stringify
 * ignorerait undefined et le serveur ne saurait pas qu'elle a été effacée. Les
 * colonnes texte et numériques partent en null ; les booléens, NOT NULL en base,
 * reprennent leur valeur par défaut (nullable vrai, unique et increment faux).
 * Les noms sont envoyés sans espaces autour : RG-10 les refuse (422).
 * Ordre : le nom d'abord ; pour un ajout à la clé primaire, les propriétés
 * (nullable: false, RG-12) avant la clé ; pour un retrait, la clé avant.
 */
export const planFieldChanges = (
    table: DBTable,
    field: DBField,
    partial: Partial<DBField>
): ChangePlan<DBField> => {
    let localOnly: Partial<DBField> = partial;

    let rename: PlannedChange<DBField> | null = null;
    if (has(partial, 'name')) {
        const name = (partial.name ?? '').trim();
        if (name !== field.name) {
            rename = {
                body: {
                    nature: 'renommer_colonne',
                    id_colonne: field.id,
                    name,
                },
                local: { name },
            };
        }
        localOnly = omitKeys(localOnly, ['name']);
    }

    const changedKeys = FIELD_CHAMPS_KEYS.filter((key) => {
        if (!has(partial, key)) {
            return false;
        }
        const next = key === 'type' ? partial.type?.id : partial[key];
        const current = key === 'type' ? field.type.id : field[key];
        return !sameValue(champValue(key, next), champValue(key, current));
    });
    let modify: PlannedChange<DBField> | null = null;
    if (changedKeys.length > 0) {
        const champs: Partial<Record<FieldChampsKey, unknown>> = {};
        for (const key of changedKeys) {
            champs[key] = champValue(key, partial[key]);
        }
        modify = {
            body: {
                nature: 'modifier_colonne',
                id_colonne: field.id,
                champs,
            },
            local: Object.fromEntries(
                changedKeys.map((key) => [key, partial[key]])
            ) as Partial<DBField>,
        };
        localOnly = omitKeys(localOnly, changedKeys);
    }

    let primaryKey: PlannedChange<DBField> | null = null;
    let addsToPrimaryKey = false;
    if (
        has(partial, 'primaryKey') &&
        Boolean(partial.primaryKey) !== Boolean(field.primaryKey)
    ) {
        addsToPrimaryKey = Boolean(partial.primaryKey);
        primaryKey = {
            body: {
                nature: 'changer_cle_primaire',
                ids_colonnes: table.fields
                    .filter((f) =>
                        f.id === field.id ? addsToPrimaryKey : f.primaryKey
                    )
                    .map((f) => f.id),
            },
            local: { primaryKey: addsToPrimaryKey },
        };
        localOnly = omitKeys(localOnly, ['primaryKey']);
    }

    const changes = [
        rename,
        ...(addsToPrimaryKey ? [modify, primaryKey] : [primaryKey, modify]),
    ].filter((change): change is PlannedChange<DBField> => change !== null);

    return { changes, localOnly };
};

/** Ajout d'une colonne (CU 2.2) : l'objet DBField complet, id ChartDB compris (P3). */
export const planAddField = (field: DBField): PatchTableBody => ({
    nature: 'ajouter_colonne',
    field,
});

/** Suppression d'une colonne (CU 2.2). */
export const planRemoveField = (fieldId: string): PatchTableBody => ({
    nature: 'supprimer_colonne',
    id_colonne: fieldId,
});
