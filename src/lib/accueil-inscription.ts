import { isApiConfigured } from '@/lib/api/http-client';

/**
 * Mode API : une ouverture de l'application sur « / » arrive sur la création
 * de compte (CU 0.1). À appeler une seule fois, avant la création du routeur :
 * les retours à « / » dans l'application ouvrent donc bien l'éditeur.
 */
export const ouvrirSurInscription = (): void => {
    if (isApiConfigured() && window.location.pathname === '/') {
        window.history.replaceState(null, '', '/inscription');
    }
};
