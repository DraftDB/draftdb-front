import equal from 'fast-deep-equal';
import type { DBTable } from '@/lib/domain/db-table';
import type { RedoUndoAction } from './redo-undo-action';

type Partielle = PartialExcept<DBTable, 'id'>;

/**
 * Propriétés qui ne disent rien du contenu du schéma : les remettre ne peut pas
 * défaire le travail d'un autre.
 */
const PRESENTATION = new Set<string>([
    'x',
    'y',
    'width',
    'color',
    'order',
    'expanded',
    'comments',
    'schema',
    'parentAreaId',
]);

/**
 * Action d'annulation limitée aux propriétés changées. null si rien ne change,
 * undefined si le contenu d'une table est touché.
 */
export const actionModifierTables = (
    avant: DBTable[],
    apres: DBTable[]
): RedoUndoAction | null | undefined => {
    const precedentes = new Map(avant.map((table) => [table.id, table]));
    const undo: Partielle[] = [];
    const redo: Partielle[] = [];
    for (const table of apres) {
        const precedente = precedentes.get(table.id);
        if (!precedente) {
            continue;
        }
        const cles = (
            Object.keys({ ...precedente, ...table }) as (keyof DBTable)[]
        ).filter((cle) => !equal(precedente[cle], table[cle]));
        if (cles.some((cle) => !PRESENTATION.has(cle))) {
            return undefined;
        }
        if (cles.length > 0) {
            const extraire = (source: DBTable) =>
                ({
                    id: table.id,
                    ...Object.fromEntries(
                        cles.map((cle) => [cle, source[cle]])
                    ),
                }) as Partielle;
            undo.push(extraire(precedente));
            redo.push(extraire(table));
        }
    }
    return undo.length > 0
        ? {
              action: 'modifierTables',
              undoData: { tables: undo },
              redoData: { tables: redo },
          }
        : null;
};

/** Reste annulable après une opération du serveur. */
export const survitAuServeur = ({ action }: RedoUndoAction): boolean =>
    action === 'modifierTables' ||
    action === 'updateArea' ||
    action === 'updateNote';
