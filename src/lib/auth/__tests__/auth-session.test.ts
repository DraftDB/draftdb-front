import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    clearAuthSession,
    getAuthSession,
    setAuthSession,
    subscribeAuthSession,
} from '../auth-session';

const session = {
    compte: { id: 'u1', login: 'alice' },
    accessToken: 'jeton-secret',
    refreshToken: 'refresh',
};

describe('auth-session', () => {
    beforeEach(() => {
        clearAuthSession();
        localStorage.clear();
        sessionStorage.clear();
    });

    it('garde puis efface la session', () => {
        expect(getAuthSession()).toBeNull();
        setAuthSession(session);
        expect(getAuthSession()).toBe(session);
        clearAuthSession();
        expect(getAuthSession()).toBeNull();
    });

    it('prévient les abonnés, jusqu’à leur désabonnement', () => {
        const listener = vi.fn();
        const unsubscribe = subscribeAuthSession(listener);
        setAuthSession(session);
        unsubscribe();
        clearAuthSession();
        expect(listener).toHaveBeenCalledTimes(1);
    });

    it('n’écrit rien dans le stockage du navigateur', () => {
        setAuthSession(session);
        expect(localStorage.length).toBe(0);
        expect(sessionStorage.length).toBe(0);
    });
});
