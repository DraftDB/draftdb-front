import type { DBTable } from '@/lib/domain/db-table';
import type { DBRelationship } from '@/lib/domain/db-relationship';

/**
 * Empreinte de ce qui compte pour la cohérence : noms, schémas, types, clés
 * primaires, unicité, relations. Elle sert à savoir si le schéma a changé
 * depuis une vérification du serveur. Déplacer une table, la recolorer ou
 * commenter une colonne ne la change pas.
 */
export const getSchemaSignature = (
    tables: DBTable[],
    relationships: DBRelationship[]
): string =>
    JSON.stringify([
        tables.map((table) => [
            table.id,
            table.name,
            table.schema ?? null,
            table.fields.map((field) => [
                field.id,
                field.name,
                field.type.id,
                Boolean(field.primaryKey),
                Boolean(field.unique),
            ]),
        ]),
        relationships.map((relationship) => [
            relationship.id,
            relationship.name,
            relationship.sourceTableId,
            relationship.sourceFieldId,
            relationship.targetTableId,
            relationship.targetFieldId,
            relationship.sourceCardinality,
            relationship.targetCardinality,
        ]),
    ]);
