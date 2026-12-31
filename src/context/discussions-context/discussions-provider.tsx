import React, { useEffect, useMemo, useRef } from 'react';
import { useChartDB } from '@/hooks/use-chartdb';
import { useLayout } from '@/hooks/use-layout';
import { isApiConfigured, isUuid } from '@/lib/api/http-core';
import { creerSeanceDiscussions } from '@/lib/discussions/seance-discussions';
import { discussionsContext, discussionsNeutres } from './discussions-context';

/**
 * Discussions du projet ouvert. À monter au-dessus de TempsReelProvider, qui
 * les fait relire à chaque connexion et y ajoute les messages reçus.
 */
export const DiscussionsProvider: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    const { diagramId } = useChartDB();
    const { showSidePanel, selectSidebarSection } = useLayout();
    const revelerRef = useRef(() => {});
    revelerRef.current = () => {
        showSidePanel();
        selectSidebarSection('discussions');
    };

    // En mode API, l'UUID du projet est l'identifiant du diagramme.
    const idProjet =
        isApiConfigured() && isUuid(diagramId) ? diagramId : undefined;
    const valeur = useMemo(
        () =>
            idProjet
                ? {
                      ...creerSeanceDiscussions({
                          idProjet,
                          reveler: () => revelerRef.current(),
                      }),
                      actif: true,
                      peutEcrire: true,
                  }
                : discussionsNeutres,
        [idProjet]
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
