import type { DBTable } from '@/lib/domain/db-table';
import type { DBRelationship } from '@/lib/domain/db-relationship';

/** Où se trouve l'élément visé par une alerte, pour le sélectionner à l'écran. */
export type LocatedElement =
    | { kind: 'table'; tableId: string; label: string }
    | { kind: 'field'; tableId: string; fieldId: string; label: string }
    | { kind: 'relationship'; relationshipId: string; label: string };

/**
 * Retrouve l'élément d'une alerte à partir de son identifiant ChartDB : une
 * table, une colonne (qui se rattache à sa table) ou une relation. Renvoie
 * null si l'identifiant est absent ou ne correspond à rien (élément supprimé
 * depuis, alerte du serveur sur un élément que l'éditeur ne connaît pas).
 */
export const locateElement = (
    id: string | null | undefined,
    tables: DBTable[],
    relationships: DBRelationship[]
): LocatedElement | null => {
    if (!id) {
        return null;
    }

    const table = tables.find((candidate) => candidate.id === id);
    if (table) {
        return { kind: 'table', tableId: table.id, label: table.name };
    }

    for (const candidate of tables) {
        const field = candidate.fields.find((f) => f.id === id);
        if (field) {
            return {
                kind: 'field',
                tableId: candidate.id,
                fieldId: field.id,
                label: `${candidate.name}.${field.name}`,
            };
        }
    }

    const relationship = relationships.find((r) => r.id === id);
    if (relationship) {
        return {
            kind: 'relationship',
            relationshipId: relationship.id,
            label: relationship.name,
        };
    }

    return null;
};
