/**
 * Session du compte connecté (CU 0.1). Le JWT d'accès et le refresh token,
 * reçus dans la réponse JSON, vivent uniquement dans cette variable : jamais
 * dans le stockage du navigateur, un cookie ou un journal. Ils sont donc
 * perdus au rechargement de la page.
 */
export interface AuthSession {
    compte: { id: string; login: string };
    accessToken: string;
    /** Pas encore utilisé : le front n'appelle aucune route de refresh. */
    refreshToken: string;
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
