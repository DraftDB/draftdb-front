import React from 'react';
import { Skeleton } from '@/components/skeleton/skeleton';

const LARGEURS = ['w-28', 'w-20', 'w-36', 'w-24', 'w-32', 'w-16', 'w-28'];

/**
 * Silhouette de l'éditeur pendant son chargement. Chaque bloc est à la place
 * de ce qu'il annonce, pour que rien ne saute à l'arrivée du contenu.
 */
export const EditorSkeleton: React.FC = () => (
    <div aria-busy="true" className="flex min-h-0 flex-1">
        <div className="hidden w-16 shrink-0 flex-col items-center gap-6 pt-6 md:flex">
            {LARGEURS.map((_, index) => (
                <Skeleton key={index} className="size-8 rounded-xl" />
            ))}
        </div>
        <div className="hidden w-1/4 min-w-[350px] flex-col rounded-t-2xl bg-card px-2 pt-3 md:flex">
            <div className="flex gap-2 pb-2">
                <Skeleton className="h-8 flex-1 rounded-lg" />
                <Skeleton className="h-8 w-32 rounded-lg" />
            </div>
            {LARGEURS.map((largeur, index) => (
                <div key={index} className="flex h-12 items-center gap-3 px-3">
                    <Skeleton className="size-3 rounded-[4px]" />
                    <Skeleton className={`h-4 ${largeur}`} />
                </div>
            ))}
        </div>
        <div className="flex-1 border-t md:ml-2 md:rounded-tl-2xl md:border-l" />
    </div>
);
