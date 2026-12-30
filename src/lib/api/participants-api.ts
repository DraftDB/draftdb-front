import { z } from 'zod';
import { LOGIN_MAX_LENGTH } from '@/lib/domain/inscription-schema';
import { ApiError, apiRequest, getServerMessage } from './http-client';
import { isServeurIndisponible } from './http-core';

/**
 * Invitation d'un participant (CU 1.2) :
 * `POST /api/projets/{id_projet}/participants`.
 *
 * ATTENTION : le format de la réponse 201 (§ 5.1.8 du dossier) n'est pas encore
 * connu. Son corps n'est donc pas lu : un statut de succès suffit.
 */

const TIMEOUT_MS = 15_000;

export interface InvitationForm {
    login: string;
    estConcepteur: boolean;
    estRelecteur: boolean;
}

export interface InvitationFormErrors {
    login?: 'required' | 'too_long';
    roles?: 'required';
}

/** Login tel qu'il est envoyé : sans espaces de bord, comme à l'inscription. */
export const normaliserInvitation = (form: InvitationForm): InvitationForm => ({
    ...form,
    login: form.login.trim(),
});

/** Contrôle avant envoi (RG-01, RG-06). Le serveur reste l'autorité (422). */
export const validateInvitation = (
    form: InvitationForm
): InvitationFormErrors => {
    const { login, estConcepteur, estRelecteur } = normaliserInvitation(form);
    const errors: InvitationFormErrors = {};
    if (login === '') {
        errors.login = 'required';
    } else if (login.length > LOGIN_MAX_LENGTH) {
        errors.login = 'too_long';
    }
    if (!estConcepteur && !estRelecteur) {
        errors.roles = 'required';
    }
    return errors;
};

export const inviterParticipant = async (
    idProjet: string,
    form: InvitationForm
): Promise<void> => {
    const { login, estConcepteur, estRelecteur } = normaliserInvitation(form);
    await apiRequest<unknown>(
        `/api/projets/${encodeURIComponent(idProjet)}/participants`,
        {
            method: 'POST',
            body: {
                login,
                est_concepteur: estConcepteur,
                est_relecteur: estRelecteur,
            },
            // Délai dépassé : ApiError de statut 0, comme une erreur réseau.
            signal: AbortSignal.timeout(TIMEOUT_MS),
        }
    );
};

export type InvitationApiErrorKind =
    | 'unauthenticated'
    | 'forbidden'
    | 'utilisateur_inconnu'
    | 'not_found'
    | 'deja_participant'
    | 'aucun_role'
    | 'validation'
    | 'network'
    | 'unknown';

export interface InvitationApiErrorDescription {
    kind: InvitationApiErrorKind;
    /** Partie du formulaire en cause ; `general` : bas de la boîte. */
    champ: 'login' | 'roles' | 'general';
    descriptionKey: `invite_participant_dialog.errors.${InvitationApiErrorKind}`;
    /** Motif exact du back, renseigné seulement pour un 422 sans code connu. */
    serverMessage?: string;
}

const getInvitationApiErrorKind = (error: unknown): InvitationApiErrorKind => {
    if (isServeurIndisponible(error)) {
        return 'network';
    }
    if (!(error instanceof ApiError)) {
        return 'unknown';
    }
    switch (error.status) {
        case 401:
            return 'unauthenticated';
        case 403:
            return 'forbidden';
        case 404:
            // Projet introuvable, ou route absente du serveur.
            return 'not_found';
        case 409:
            return 'deja_participant';
        case 422:
            // Un login inconnu est une donnée du corps refusée, pas un 404.
            if (error.code === 'UTILISATEUR_INCONNU') {
                return 'utilisateur_inconnu';
            }
            return error.code === 'AUCUN_ROLE' ? 'aucun_role' : 'validation';
        default:
            return 'unknown';
    }
};

const CHAMPS: Partial<
    Record<InvitationApiErrorKind, InvitationApiErrorDescription['champ']>
> = {
    utilisateur_inconnu: 'login',
    deja_participant: 'login',
    aucun_role: 'roles',
};

const erreurMetierSchema = z.object({
    detail: z.object({ message: z.string().min(1) }),
});

/** Motif d'un 422 : texte, liste Pydantic, ou `{"code", "message"}`. */
const getMotif = (error: unknown): string | undefined =>
    getServerMessage(error) ??
    (error instanceof ApiError
        ? erreurMetierSchema.safeParse(error.details).data?.detail.message
        : undefined);

export const describeInvitationApiError = (
    error: unknown
): InvitationApiErrorDescription => {
    const kind = getInvitationApiErrorKind(error);
    return {
        kind,
        champ: CHAMPS[kind] ?? 'general',
        descriptionKey: `invite_participant_dialog.errors.${kind}`,
        serverMessage: kind === 'validation' ? getMotif(error) : undefined,
    };
};
