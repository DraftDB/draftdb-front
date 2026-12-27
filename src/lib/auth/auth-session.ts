/**
 * Session du compte connecté (CU 0.1). Le JWT d'accès vit uniquement dans
 * cette variable : jamais dans le stockage du navigateur ni dans un journal.
 * Il est donc perdu au rechargement de la page.
 *
 * Le refresh token n'est pas ici : le serveur le pose en cookie HttpOnly.
 */
export interface AuthSession {
    compte: { id: string; login: string };
    accessToken: string;
}

let session: AuthSession | null = null;
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((listener) => listener());

export const getAuthSession = (): AuthSession | null => session;

export const setAuthSession = (next: AuthSession): void => {
    session = next;
    notify();
};

export const clearAuthSession = (): void => {
    session = null;
    notify();
};

export const subscribeAuthSession = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};
