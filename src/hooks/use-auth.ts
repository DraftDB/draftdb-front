import { useSyncExternalStore } from 'react';
import { getAuthState, subscribeAuthSession } from '@/lib/auth/auth-session';

/** Compte connecté. Le JWT n'est pas exposé aux composants. */
export const useAuth = () => {
    const state = useSyncExternalStore(subscribeAuthSession, getAuthState);
    return {
        statut: state.statut,
        compte: state.statut === 'connecte' ? state.session.compte : undefined,
        isAuthenticated: state.statut === 'connecte',
        motif: state.statut === 'deconnecte' ? state.motif : undefined,
    };
};
