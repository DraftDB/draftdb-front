import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    clearAuthSession,
    getAuthGeneration,
    getAuthSession,
    getAuthState,
    resetAuthSession,
    setAuthSession,
    subscribeAuthSession,
} from '../auth-session';

const session = {
    compte: { id: 'u1', login: 'alice' },
    accessToken: 'jeton-secret',
    expiresAt: Date.UTC(2030, 0, 1),
};

describe('auth-session', () => {
    beforeEach(() => {
        resetAuthSession();
        localStorage.clear();
        sessionStorage.clear();
    });

    it('au chargement, l’état est inconnu, pas déconnecté', () => {
        expect(getAuthState()).toEqual({ statut: 'inconnu' });
        expect(getAuthSession()).toBeNull();
    });

    it('garde puis efface la session', () => {
        setAuthSession(session);
        expect(getAuthSession()).toBe(session);
        expect(getAuthState().statut).toBe('connecte');
        clearAuthSession('expiree');
        expect(getAuthSession()).toBeNull();
        expect(getAuthState()).toEqual({
            statut: 'deconnecte',
            motif: 'expiree',
        });
    });

    it('prévient les abonnés, jusqu’à leur désabonnement', () => {
        const listener = vi.fn();
        const unsubscribe = subscribeAuthSession(listener);
        setAuthSession(session);
        unsubscribe();
        clearAuthSession();
        expect(listener).toHaveBeenCalledTimes(1);
    });

    it('change de génération à chaque connexion et déconnexion', () => {
        const start = getAuthGeneration();
        setAuthSession(session);
        const connected = getAuthGeneration();
        clearAuthSession();
        expect(new Set([start, connected, getAuthGeneration()]).size).toBe(3);
    });

    it('n’écrit rien dans le stockage du navigateur', () => {
        setAuthSession(session);
        expect(localStorage.length).toBe(0);
        expect(sessionStorage.length).toBe(0);
    });
});
