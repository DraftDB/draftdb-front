import React, { useEffect, useMemo, useRef } from 'react';
import { listerDiscussions } from '@/lib/api/discussions-api';
import { creerSeanceDiscussions } from '@/lib/discussions/seance-discussions';
import { discussionsContext } from './discussions-context';

export interface DiscussionsVersionProviderProps {
    idProjet: string;
    idVersion: string;
    /** Identifiants des éléments sur le serveur -> dans le schéma affiché. */
    idsAffiches: ReadonlyMap<string, string>;
    reveler: () => void;
}

/** Discussions telles qu'elles étaient à la date d'une version (EX-13). */
export const DiscussionsVersionProvider: React.FC<
    React.PropsWithChildren<DiscussionsVersionProviderProps>
> = ({ idProjet, idVersion, idsAffiches, reveler, children }) => {
    const revelerRef = useRef(reveler);
    revelerRef.current = reveler;
    const valeur = useMemo(
        () => ({
            ...creerSeanceDiscussions({
                idProjet,
                reveler: () => revelerRef.current(),
                lister: async (id, options) =>
                    (
                        await listerDiscussions(id, { ...options, idVersion })
                    ).map((discussion) => ({
                        ...discussion,
                        idElement:
                            idsAffiches.get(discussion.idElement) ??
                            discussion.idElement,
                    })),
            }),
            actif: true,
            peutEcrire: false,
        }),
        [idProjet, idVersion, idsAffiches]
    );
    useEffect(() => {
        void valeur.charger();
        return valeur.arreter;
    }, [valeur]);

    return (
        <discussionsContext.Provider value={valeur}>
            {children}
        </discussionsContext.Provider>
    );
};
