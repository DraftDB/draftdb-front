import { z } from 'zod';
import type { AuthSession } from '@/lib/auth/auth-session';
import type { InscriptionFormValues } from '@/lib/domain/inscription-schema';
import {
    ApiError,
    getServerMessage,
    isServeurIndisponible,
    sendRequest,
} from './http-core';

/**
 * Comptes (CU 0.1 à 0.3) : appels bruts des routes `/api/auth`. Tout ce qui
 * dépend du contrat du back est dans ce fichier. La session, les verrous et la
 * relance après un 401 sont dans `lib/auth/auth-service.ts`, qui est le seul à
 * utiliser ces fonctions.
 *
 * Le refresh token n'apparaît jamais ici : il est dans un cookie HttpOnly.
 */
const TIMEOUT_MS = 15_000;
// L'utilisateur attend la réponse avant de quitter la page.
const DECONNEXION_TIMEOUT_MS = 5_000;

// Les champs inconnus sont ignorés.
const connexionSchema = z.object({
    utilisateur: z.object({
        id_utilisateur: z.string().min(1),
        login: z.string().min(1),
    }),
    // Caractères permis dans un en-tête Bearer (RFC 6750).
    jeton_acces: z.string().regex(/^[A-Za-z0-9._~+/-]+=*$/),
    jeton_acces_expire_le: z
        .string()
        .transform((value) => Date.parse(value))
        .refine((value) => !Number.isNaN(value)),
});

/** Réponse de succès au contenu inattendu : pas de connexion possible. */
export class AuthReponseInvalideError extends Error {
    constructor() {
        // Le message ne reprend jamais le contenu de la réponse.
        super('Réponse de connexion invalide');
        this.name = 'AuthReponseInvalideError';
    }
}

const toAuthSession = (payload: unknown): AuthSession => {
    const parsed = connexionSchema.safeParse(payload);
    if (!parsed.success) {
        throw new AuthReponseInvalideError();
    }
    const { utilisateur, jeton_acces, jeton_acces_expire_le } = parsed.data;
    return {
        compte: { id: utilisateur.id_utilisateur, login: utilisateur.login },
        accessToken: jeton_acces,
        expiresAt: jeton_acces_expire_le,
    };
};

const poster = (route: string, body?: unknown, timeoutMs = TIMEOUT_MS) =>
    sendRequest<unknown>(`/api/auth/${route}`, {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(timeoutMs),
    });

/** Champs listés un à un : la confirmation ne peut pas partir. */
export const toInscriptionBody = ({
    login,
    mot_de_passe,
}: InscriptionFormValues) => ({ login: login.trim(), mot_de_passe });

export const inscrire = async (
    values: InscriptionFormValues
): Promise<AuthSession> =>
    toAuthSession(await poster('inscription', toInscriptionBody(values)));

export interface Identifiants {
    login: string;
    mot_de_passe: string;
}

export const seConnecter = async ({
    login,
    mot_de_passe,
}: Identifiants): Promise<AuthSession> =>
    toAuthSession(
        await poster('connexion', { login: login.trim(), mot_de_passe })
    );

/** Nouveau JWT d'accès, avec le cookie. Rejette un 401 si la connexion est finie. */
export const rafraichir = async (): Promise<AuthSession> =>
    toAuthSession(await poster('rafraichir'));

export const seDeconnecter = async (): Promise<void> => {
    await poster('deconnexion', undefined, DECONNEXION_TIMEOUT_MS);
};

export interface ChangementMotDePasse {
    mot_de_passe_actuel: string;
    nouveau_mot_de_passe: string;
}

export const changerMotDePasse = async (
    { mot_de_passe_actuel, nouveau_mot_de_passe }: ChangementMotDePasse,
    jeton: string
): Promise<void> => {
    await sendRequest('/api/auth/mot-de-passe', {
        method: 'PUT',
        body: { mot_de_passe_actuel, nouveau_mot_de_passe },
        jeton,
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
};

export type AuthOperation = 'inscription' | 'connexion' | 'mot_de_passe';

export type AuthApiErrorKind =
    | 'identifiants'
    | 'bloque'
    | 'trop_de_requetes'
    | 'actuel_faux'
    | 'validation'
    | 'network'
    | 'unavailable'
    | 'invalid_response'
    | 'unknown';

const getAuthApiErrorKind = (
    operation: AuthOperation,
    error: unknown
): AuthApiErrorKind => {
    if (error instanceof AuthReponseInvalideError) {
        return 'invalid_response';
    }
    if (!(error instanceof ApiError)) {
        return 'unknown';
    }
    if (isServeurIndisponible(error)) {
        return 'network';
    }
    switch (error.status) {
        case 401:
            return operation === 'connexion' ? 'identifiants' : 'unknown';
        case 404:
        case 405:
            return 'unavailable';
        case 409:
            return 'validation';
        case 422:
            return error.code === 'MOT_DE_PASSE_ACTUEL_FAUX'
                ? 'actuel_faux'
                : 'validation';
        case 429:
            // nginx limite aussi le débit (TROP_DE_REQUETES) : le compte n'est
            // pas bloqué, il suffit d'attendre quelques secondes.
            return error.code === 'COMPTE_BLOQUE'
                ? 'bloque'
                : 'trop_de_requetes';
        default:
            return 'unknown';
    }
};

const blocageSchema = z.object({
    detail: z.object({ bloque_jusqu_au: z.string() }),
});

const getBloqueJusquAu = (error: unknown): Date | undefined => {
    const parsed = blocageSchema.safeParse(
        error instanceof ApiError ? error.details : undefined
    );
    if (!parsed.success) {
        return undefined;
    }
    const date = new Date(parsed.data.detail.bloque_jusqu_au);
    return Number.isNaN(date.getTime()) ? undefined : date;
};

export interface AuthApiErrorDescription {
    kind: AuthApiErrorKind;
    titleKey: string;
    descriptionKey: string;
    /** Motif exact du back (login déjà pris, etc.), pour un refus de saisie. */
    serverMessage?: string;
    /** Fin du blocage, si le back l'a donnée. */
    bloqueJusquAu?: Date;
}

export const describeAuthApiError = (
    operation: AuthOperation,
    error: unknown
): AuthApiErrorDescription => {
    const kind = getAuthApiErrorKind(operation, error);
    const bloqueJusquAu =
        kind === 'bloque' ? getBloqueJusquAu(error) : undefined;
    // Les deux 429 ont le même message pour toutes les opérations.
    let descriptionKey = `api_errors.${operation}.${kind}`;
    if (kind === 'bloque') {
        descriptionKey = `api_errors.compte_bloque.${bloqueJusquAu ? 'jusqu_a' : 'sans_heure'}`;
    } else if (kind === 'trop_de_requetes') {
        descriptionKey = 'api_errors.trop_de_requetes';
    }
    return {
        kind,
        titleKey: `api_errors.${operation}.title`,
        descriptionKey,
        serverMessage:
            kind === 'validation' ? getServerMessage(error) : undefined,
        bloqueJusquAu,
    };
};
