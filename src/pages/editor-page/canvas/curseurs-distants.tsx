import React, { useSyncExternalStore } from 'react';
import { useStore, ViewportPortal } from '@xyflow/react';
import { useChartDB } from '@/hooks/use-chartdb';
import { useCollaboration } from '@/hooks/use-collaboration';
import { useTempsReel } from '@/hooks/use-temps-reel';
import { couleurDe } from '@/lib/temps-reel/couleurs';

/** Curseurs des autres personnes, à la même taille quel que soit le zoom. */
export const CurseursDistants: React.FC = () => {
    const { curseurs } = useCollaboration();
    const visibles = useSyncExternalStore(curseurs.abonner, curseurs.lire);
    const zoom = useStore(({ transform }) => transform[2]);
    const { personnes } = useTempsReel();
    const { schemaEnPause } = useChartDB();

    // En pause, le canevas montre autre chose : ils pointeraient à côté.
    if (schemaEnPause || visibles.length === 0) {
        return null;
    }
    return (
        <ViewportPortal>
            {visibles.map(({ idConnexion, idUtilisateur, x, y }) => {
                const personne = personnes.find(
                    ({ id }) => id === idUtilisateur
                );
                if (!personne) {
                    return null;
                }
                const couleur = couleurDe(idUtilisateur);
                return (
                    <div
                        key={idConnexion}
                        aria-hidden
                        data-hors-export
                        data-testid="curseur-distant"
                        className="pointer-events-none absolute left-0 top-0 z-[1001] flex origin-top-left items-start transition-transform duration-75 ease-linear motion-reduce:transition-none"
                        style={{
                            transform: `translate(${x}px, ${y}px) scale(${1 / zoom})`,
                        }}
                    >
                        <svg width="16" height="18" viewBox="0 0 16 18">
                            <path
                                d="M1 1v14l4-3.6h6.2z"
                                fill={couleur}
                                stroke="white"
                                strokeWidth="1.5"
                                strokeLinejoin="round"
                            />
                        </svg>
                        <span
                            className="mt-3 max-w-40 truncate rounded-full px-2 py-0.5 text-xs font-medium text-white"
                            style={{ backgroundColor: couleur }}
                        >
                            {personne.login}
                        </span>
                    </div>
                );
            })}
        </ViewportPortal>
    );
};
