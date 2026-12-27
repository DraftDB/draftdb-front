import { useSyncExternalStore } from 'react';
import { getAuthSession, subscribeAuthSession } from '@/lib/auth/auth-session';

/** Compte connecté. Le JWT n'est pas exposé aux composants. */
export const useAuth = () => {
    const session = useSyncExternalStore(subscribeAuthSession, getAuthSession);
    return {
        compte: session?.compte,
        isAuthenticated: session !== null,
    };
};
