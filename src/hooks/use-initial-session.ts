import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { rafraichirSession } from '@/lib/auth/auth-service';
import { ecouterAutresOnglets } from '@/lib/auth/onglets';

/**
 * Au chargement de la page, demande au serveur si une connexion est ouverte
 * (cookie). Suit aussi les connexions et déconnexions des autres onglets.
 */
export const useInitialSession = () => {
    const { statut, motif } = useAuth();
    const [injoignable, setInjoignable] = useState(false);

    const charger = useCallback(async () => {
        setInjoignable(false);
        if ((await rafraichirSession()) === 'injoignable') {
            setInjoignable(true);
        }
    }, []);

    useEffect(() => {
        if (statut === 'inconnu') {
            void charger();
        }
    }, [statut, charger]);

    useEffect(() => ecouterAutresOnglets(), []);

    return { statut, motif, injoignable, reessayer: charger };
};
