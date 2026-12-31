import { useCallback, useContext, useSyncExternalStore } from 'react';
import { discussionsContext } from '@/context/discussions-context/discussions-context';
import type { StatutDiscussion } from '@/lib/domain/discussion';

export const useDiscussions = () => useContext(discussionsContext);

/** Nombre de discussions de ces éléments ; ne redessine que s'il change. */
export const useNombreDiscussions = (
    idsElements: readonly string[],
    statut: StatutDiscussion
): number => {
    const { etat, compter } = useDiscussions();
    return useSyncExternalStore(
        etat.abonner,
        useCallback(
            () =>
                idsElements.reduce(
                    (total, id) => total + compter(id, statut),
                    0
                ),
            [idsElements, compter, statut]
        )
    );
};
