import type { AuthSession } from '@/lib/auth/auth-session';

export const JETON = 'jeton.de.test';

/** Session de test : le compte connecté des appels à l'API. */
export const sessionDeTest = (
    overrides: Partial<AuthSession> = {}
): AuthSession => ({
    compte: { id: 'u1', login: 'alice' },
    accessToken: JETON,
    expiresAt: Date.UTC(2030, 0, 1),
    ...overrides,
});

/** Corps `Connexion` du contrat d'API. */
export const reponseConnexion = (
    jeton = JETON,
    { id = 'u1', login = 'alice' } = {}
) => ({
    utilisateur: { id_utilisateur: id, login },
    jeton_acces: jeton,
    jeton_acces_expire_le: '2030-01-01T00:00:00Z',
});
