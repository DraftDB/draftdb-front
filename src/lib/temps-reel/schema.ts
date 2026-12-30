import { z } from 'zod';
import { toLocalTable } from '@/lib/api/projets-api';
import type { DBDependency } from '@/lib/domain/db-dependency';
import type { DBField } from '@/lib/domain/db-field';
import { getTableIndexesWithPrimaryKey } from '@/lib/domain/db-index';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import type { DBTable } from '@/lib/domain/db-table';
import type { Diagram } from '@/lib/domain/diagram';
import type { Disposition } from './dispositions';
import type { Operation } from './messages';

/** Ce qu'une opération du serveur change dans le schéma affiché. */
export type Effet =
    | { type: 'table'; table: DBTable }
    | { type: 'table_retiree'; id: string }
    | { type: 'relation'; relation: Omit<DBRelationship, 'createdAt'> }
    | { type: 'relation_retiree'; id: string }
    | { type: 'disposition'; tables: ({ id: string } & Disposition)[] };

// Le strict nécessaire à l'éditeur ; le reste est gardé tel quel.
const champs = <T extends z.ZodRawShape>(forme: T) =>
    z.object(forme).passthrough();
const tableSchema = champs({
    id: z.string(),
    name: z.string(),
    x: z.number(),
    y: z.number(),
    fields: z.array(
        champs({
            id: z.string(),
            name: z.string(),
            type: champs({ id: z.string(), name: z.string() }),
        })
    ),
});
const cardinalite = z.enum(['one', 'many']);
const relationSchema = champs({
    id: z.string(),
    name: z.string(),
    sourceTableId: z.string(),
    sourceFieldId: z.string(),
    targetTableId: z.string(),
    targetFieldId: z.string(),
    sourceCardinality: cardinalite,
    targetCardinality: cardinalite,
});

const dispositionSchema = z.object({
    disposition: z.array(
        z.object({
            id: z.string(),
            x: z.number(),
            y: z.number(),
            width: z.number().nullable(),
            color: z.string().nullable(),
        })
    ),
});

/** Effet de l'opération, ou null si seule une relecture du projet le donne. */
export const lireEffet = ({
    cible,
    action,
    idEntite,
    recharger,
    apres,
}: Operation): Effet | null => {
    if (recharger) {
        return null;
    }
    const estEcriture = action === 'ajout' || action === 'modification';
    if ((cible === 'table' || cible === 'colonne') && estEcriture) {
        const { data } = tableSchema.safeParse(apres);
        return data
            ? {
                  type: 'table',
                  table: toLocalTable(data as unknown as DBTable, Date.now()),
              }
            : null;
    }
    if (cible === 'relation' && estEcriture) {
        const { data } = relationSchema.safeParse(apres);
        return data ? { type: 'relation', relation: data } : null;
    }
    if (action === 'suppression' && idEntite !== null) {
        if (cible === 'table') {
            return { type: 'table_retiree', id: idEntite };
        }
        if (cible === 'relation') {
            return { type: 'relation_retiree', id: idEntite };
        }
    }
    if (cible === 'projet' && action === 'modification') {
        const { data } = dispositionSchema.safeParse(apres);
        return data ? { type: 'disposition', tables: data.disposition } : null;
    }
    return null;
};

/** Les propriétés sans route serveur restent celles de l'éditeur. */
const fusionnerColonne = (locale: DBField, serveur: DBField): DBField => ({
    ...serveur,
    createdAt: locale.createdAt,
    isArray: locale.isArray,
    collation: locale.collation,
    comments: locale.comments,
    check: locale.check,
});

/**
 * Table affichée mise à jour depuis le serveur : son nom, ses colonnes et sa
 * disposition. Le commentaire, l'ordre des colonnes et les index ne sont pas
 * envoyés au serveur : ils restent ceux de l'éditeur.
 */
const fusionnerTable = (locale: DBTable, serveur: DBTable): DBTable => {
    const recues = new Map(serveur.fields.map((field) => [field.id, field]));
    const connues = new Set(locale.fields.map(({ id }) => id));
    const table: DBTable = {
        ...locale,
        name: serveur.name,
        x: serveur.x,
        y: serveur.y,
        width: serveur.width ?? undefined,
        color: serveur.color ?? locale.color,
        fields: [
            ...locale.fields.flatMap((field) => {
                const recue = recues.get(field.id);
                return recue ? [fusionnerColonne(field, recue)] : [];
            }),
            ...serveur.fields.filter(({ id }) => !connues.has(id)),
        ],
        // Celui de la clé primaire garde son nom : ses colonnes sont recalculées.
        indexes: locale.indexes.filter(
            ({ fieldIds, isPrimaryKey }) =>
                isPrimaryKey || fieldIds.every((id) => recues.has(id))
        ),
    };
    return { ...table, indexes: getTableIndexesWithPrimaryKey({ table }) };
};

/** Tables du serveur, chacune avec ce que l'éditeur est seul à connaître. */
export const fusionnerTables = (
    locales: DBTable[],
    serveur: DBTable[]
): DBTable[] => {
    const connues = new Map(locales.map((table) => [table.id, table]));
    return serveur.map((table) => {
        const locale = connues.get(table.id);
        return locale ? fusionnerTable(locale, table) : table;
    });
};

/** Même liste (même référence) si rien n'est retiré. */
const garder = <T>(liste: T[], predicat: (element: T) => boolean): T[] =>
    liste.every(predicat) ? liste : liste.filter(predicat);

/** Remplace l'élément de même id, ou l'ajoute à la fin. */
const poser = <T extends { id: string }>(
    liste: T[],
    id: string,
    calculer: (actuel: T | undefined) => T
): T[] =>
    liste.some((element) => element.id === id)
        ? liste.map((element) =>
              element.id === id ? calculer(element) : element
          )
        : [...liste, calculer(undefined)];

export const tablesApres = (tables: DBTable[], effet: Effet): DBTable[] => {
    switch (effet.type) {
        case 'table':
            return poser(tables, effet.table.id, (locale) =>
                locale ? fusionnerTable(locale, effet.table) : effet.table
            );
        case 'table_retiree':
            return garder(tables, ({ id }) => id !== effet.id);
        default:
            return tables;
    }
};

/**
 * Le serveur range la clé étrangère en source : les schémas, gardés seulement
 * dans l'éditeur, suivent leur table si le sens a changé.
 */
const memeSens = (
    locale: DBRelationship,
    { sourceTableId }: Pick<DBRelationship, 'sourceTableId'>
): DBRelationship =>
    locale.sourceTableId !== sourceTableId &&
    locale.targetTableId === sourceTableId
        ? {
              ...locale,
              sourceSchema: locale.targetSchema,
              targetSchema: locale.sourceSchema,
          }
        : locale;

export const relationsApres = (
    relations: DBRelationship[],
    effet: Effet
): DBRelationship[] => {
    switch (effet.type) {
        case 'relation':
            return poser(relations, effet.relation.id, (locale) => ({
                createdAt: Date.now(),
                ...(locale && memeSens(locale, effet.relation)),
                ...effet.relation,
            }));
        case 'relation_retiree':
            return garder(relations, ({ id }) => id !== effet.id);
        case 'table_retiree':
            return garder(
                relations,
                ({ sourceTableId, targetTableId }) =>
                    sourceTableId !== effet.id && targetTableId !== effet.id
            );
        case 'table': {
            // Une colonne supprimée emporte ses relations (RG-15).
            const { id, fields } = effet.table;
            const colonnes = new Set(fields.map((field) => field.id));
            return garder(
                relations,
                (relation) =>
                    (relation.sourceTableId !== id ||
                        colonnes.has(relation.sourceFieldId)) &&
                    (relation.targetTableId !== id ||
                        colonnes.has(relation.targetFieldId))
            );
        }
        default:
            return relations;
    }
};

export const dependancesApres = (
    dependances: DBDependency[],
    effet: Effet
): DBDependency[] =>
    effet.type === 'table_retiree'
        ? garder(
              dependances,
              ({ tableId, dependentTableId }) =>
                  tableId !== effet.id && dependentTableId !== effet.id
          )
        : dependances;

/** Éléments locaux, puis ceux du serveur que l'éditeur n'a pas. */
const reunir = <T extends { id: string }>(
    locaux: T[] = [],
    serveur: T[] = []
): T[] => {
    const connus = new Set(locaux.map(({ id }) => id));
    return [...locaux, ...serveur.filter(({ id }) => !connus.has(id))];
};

/**
 * Projet affiché, mis à jour depuis une relecture du serveur. Zones, notes et
 * types personnalisés n'ont pas de route : ils restent locaux, sauf si toutes
 * les tables ont changé (import de dump), où ceux du serveur vont avec elles.
 */
export const fusionnerProjet = (local: Diagram, serveur: Diagram): Diagram => {
    const recues = serveur.tables ?? [];
    const connues = new Set(local.tables?.map(({ id }) => id));
    const ids = new Set(recues.map(({ id }) => id));
    const commun = {
        ...local,
        tables: fusionnerTables(local.tables ?? [], recues),
        relationships: serveur.relationships ?? [],
        dependencies: garder(
            local.dependencies ?? [],
            ({ tableId, dependentTableId }) =>
                ids.has(tableId) && ids.has(dependentTableId)
        ),
    };
    if (recues.length === 0 || recues.some(({ id }) => connues.has(id))) {
        return commun;
    }
    if (connues.size === 0) {
        // Rien à remplacer : ce qui était posé sur le canevas vide reste.
        return {
            ...commun,
            databaseType: serveur.databaseType,
            dependencies: serveur.dependencies,
            areas: reunir(local.areas, serveur.areas),
            customTypes: reunir(local.customTypes, serveur.customTypes),
            notes: reunir(local.notes, serveur.notes),
        };
    }
    return {
        ...commun,
        databaseType: serveur.databaseType,
        dependencies: serveur.dependencies,
        areas: serveur.areas,
        customTypes: serveur.customTypes,
        notes: serveur.notes,
    };
};
