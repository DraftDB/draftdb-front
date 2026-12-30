import React, { useCallback, useSyncExternalStore } from 'react';
import { useChartDB } from '@/hooks/use-chartdb';
import { useCollaboration } from '@/hooks/use-collaboration';
import { useTempsReel } from '@/hooks/use-temps-reel';
import { couleurDe } from '@/lib/temps-reel/couleurs';

/** Contour de la table que d'autres personnes ont sélectionnée. */
export const SelectionDistante: React.FC<{ idTable: string }> = ({
    idTable,
}) => {
    const { selections } = useCollaboration();
    const ids = useSyncExternalStore(
        selections.abonner,
        useCallback(() => selections.lire().get(idTable), [selections, idTable])
    );
    const { personnes } = useTempsReel();
    const { schemaEnPause } = useChartDB();
    const presentes = personnes.filter(({ id }) => ids?.includes(id));

    if (schemaEnPause || presentes.length === 0) {
        return null;
    }
    const couleur = couleurDe(presentes[0].id);
    return (
        <div
            aria-hidden
            data-hors-export
            data-testid="selection-distante"
            className="pointer-events-none absolute -inset-1.5 rounded-xl border-2"
            style={{ borderColor: couleur }}
        >
            <span
                className="absolute bottom-full left-2 mb-0.5 max-w-[90%] truncate rounded-full px-2 py-0.5 text-xs font-medium text-white"
                style={{ backgroundColor: couleur }}
            >
                {presentes.map(({ login }) => login).join(', ')}
            </span>
        </div>
    );
};
