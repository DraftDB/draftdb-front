import equal from 'fast-deep-equal';
import type { DBTable } from '@/lib/domain/db-table';
import type { RedoUndoAction } from './redo-undo-action';

type Partielle = PartialExcept<DBTable, 'id'>;

/**
 * Propriétés qui ne disent rien du contenu du schéma : elles restent
 * annulables après une opération du serveur (voir `remettre`).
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
        // La place entière, pour voir si un autre l'a changée depuis.
        if (cles.includes('x') !== cles.includes('y')) {
            cles.push(cles.includes('x') ? 'y' : 'x');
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

/** Le serveur arrondit les positions à deux décimales. */
const pareil = (a: unknown, b: unknown): boolean =>
    typeof a === 'number' && typeof b === 'number'
        ? Math.abs(a - b) < 0.01
        : equal(a, b);

/**
 * Passe ces tables de `de` à `vers`. Une propriété qui n'est plus à `de` a été
 * changée depuis par un autre : elle reste. Une table disparue est ignorée.
 */
export const remettre =
    (de: { tables: Partielle[] }, vers: { tables: Partielle[] }) =>
    (tables: DBTable[]): Partielle[] =>
        tables.map((table) => {
            const attendue = de.tables.find(({ id }) => id === table.id);
            const cible = vers.tables.find(({ id }) => id === table.id);
            if (!attendue || !cible) {
                return { id: table.id };
            }
            const intacte = (cle: string) =>
                !(cle in attendue) ||
                pareil(
                    table[cle as keyof DBTable],
                    attendue[cle as keyof DBTable]
                );
            // Une place va par deux.
            const placeIntacte = intacte('x') && intacte('y');
            return Object.fromEntries(
                Object.entries(cible).filter(([cle]) =>
                    cle === 'x' || cle === 'y' ? placeIntacte : intacte(cle)
                )
            ) as Partielle;
        });

/** Reste annulable après une opération du serveur. */
export const survitAuServeur = ({ action }: RedoUndoAction): boolean =>
    action === 'modifierTables' ||
    action === 'updateArea' ||
    action === 'updateNote';
