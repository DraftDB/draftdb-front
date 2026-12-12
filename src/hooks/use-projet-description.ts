import { useCallback, useSyncExternalStore } from 'react';
import {
    getProjetDescription,
    PROJET_DESCRIPTION_EVENT,
} from '@/lib/api/projet-description';

/**
 * Description du projet ouvert (mode API), mise à jour dès que l'ouverture du
 * projet la reçoit du serveur. undefined en mode local ou sans description.
 */
export const useProjetDescription = (idProjet: string): string | undefined => {
    const subscribe = useCallback((onChange: () => void) => {
        window.addEventListener(PROJET_DESCRIPTION_EVENT, onChange);
        // Autre onglet : l'événement storage suffit.
        window.addEventListener('storage', onChange);
        return () => {
            window.removeEventListener(PROJET_DESCRIPTION_EVENT, onChange);
            window.removeEventListener('storage', onChange);
        };
    }, []);
    const getSnapshot = useCallback(
        () => getProjetDescription(idProjet),
        [idProjet]
    );
    return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
};
