/**
 * Session du compte connecté (CU 0.2). Le JWT d'accès vit uniquement dans
 * cette variable : jamais dans le stockage du navigateur, une URL ou un
 * journal. Il est donc perdu au rechargement de la page, puis redemandé avec le
 * refresh token, que le serveur garde dans un cookie HttpOnly : aucun script,
 * celui-ci compris, ne peut le lire.
 */
export interface AuthSession {
    compte: { id: string; login: string };
    accessToken: string;
    /** Fin de validité du JWT d'accès, en millisecondes. */
    expiresAt: number;
}

export type MotifDeconnexion =
    /** Aucune connexion trouvée au chargement. */
    | 'absente'
    /** Le serveur ne reconnaît plus la connexion. */
    | 'expiree'
    /** Déconnexion demandée, fermée côté serveur. */
    | 'volontaire'
    /** Déconnexion demandée, mais le serveur n'a pas pu fermer la connexion. */
    | 'volontaire_non_fermee';

export type AuthState =
    /** Au chargement : le serveur n'a pas encore répondu. */
    | { statut: 'inconnu' }
    | { statut: 'connecte'; session: AuthSession }
    | { statut: 'deconnecte'; motif: MotifDeconnexion };

let state: AuthState = { statut: 'inconnu' };
let generation = 0;
const listeners = new Set<() => void>();

const setState = (next: AuthState): void => {
    state = next;
    generation += 1;
    listeners.forEach((listener) => listener());
};

export const getAuthState = (): AuthState => state;

export const getAuthSession = (): AuthSession | null =>
    state.statut === 'connecte' ? state.session : null;

/**
 * Change à chaque connexion ou déconnexion. Une réponse du serveur demandée à
 * une génération précédente ne doit plus modifier la session.
 */
export const getAuthGeneration = (): number => generation;

export const setAuthSession = (session: AuthSession): void =>
    setState({ statut: 'connecte', session });

export const clearAuthSession = (motif: MotifDeconnexion = 'absente'): void =>
    setState({ statut: 'deconnecte', motif });

/** Retour à l'état du chargement de la page (tests). */
export const resetAuthSession = (): void => setState({ statut: 'inconnu' });

export const subscribeAuthSession = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};
