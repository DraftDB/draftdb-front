import { z } from 'zod';
import type { AuthSession } from '@/lib/auth/auth-session';
import type { InscriptionFormValues } from '@/lib/domain/inscription-schema';
import { ApiError, apiRequest, getServerMessage } from './http-client';

/**
 * Création de compte (CU 0.1) : `POST /api/auth/inscription`.
 *
 * ATTENTION : la route et le format de la réponse 201 sont ceux proposés par
 * le CU, à aligner sur le contrat du back. Tout ce qui dépend du contrat est
 * dans ce fichier.
 */
const INSCRIPTION_PATH = '/api/auth/inscription';
const TIMEOUT_MS = 15_000;

// Les champs inconnus sont ignorés, dont un éventuel refresh token.
const inscriptionResponseSchema = z.object({
    compte: z.object({
        id_utilisateur: z.string().min(1),
        login: z.string().min(1),
    }),
    access_token: z.string().min(1),
});

/** Réponse de succès au contenu inattendu : pas de connexion possible. */
export class InscriptionReponseInvalideError extends Error {
    constructor() {
        // Le message ne reprend jamais le contenu de la réponse.
        super('Réponse d’inscription invalide');
        this.name = 'InscriptionReponseInvalideError';
    }
}

/** Champs listés un à un : la confirmation ne peut pas partir. */
export const toInscriptionBody = ({
    login,
    mot_de_passe,
}: InscriptionFormValues) => ({ login: login.trim(), mot_de_passe });

export const inscrire = async (
    values: InscriptionFormValues
): Promise<AuthSession> => {
    const payload = await apiRequest<unknown>(INSCRIPTION_PATH, {
        method: 'POST',
        body: toInscriptionBody(values),
        // Le visiteur n'a pas encore de compte : aucune identification.
        auth: false,
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const parsed = inscriptionResponseSchema.safeParse(payload);
    if (!parsed.success) {
        throw new InscriptionReponseInvalideError();
    }
    const { compte, access_token } = parsed.data;
    return {
        compte: { id: compte.id_utilisateur, login: compte.login },
        accessToken: access_token,
    };
};

export type InscriptionApiErrorKind =
    | 'validation'
    | 'network'
    | 'unavailable'
    | 'invalid_response'
    | 'unknown';

export const getInscriptionApiErrorKind = (
    error: unknown
): InscriptionApiErrorKind => {
    if (error instanceof InscriptionReponseInvalideError) {
        return 'invalid_response';
    }
    if (!(error instanceof ApiError)) {
        return 'unknown';
    }
    switch (error.status) {
        case 0:
            return 'network';
        case 404:
        case 405:
            return 'unavailable';
        case 409:
        case 422:
            return 'validation';
        default:
            return 'unknown';
    }
};

export const describeInscriptionApiError = (error: unknown) => {
    const kind = getInscriptionApiErrorKind(error);
    return {
        kind,
        descriptionKey: `api_errors.inscription.${kind}` as const,
        /** Motif exact du back (login déjà pris, etc.). */
        serverMessage:
            kind === 'validation' ? getServerMessage(error) : undefined,
    };
};
