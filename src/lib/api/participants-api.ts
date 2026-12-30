import { z } from 'zod';
import { LOGIN_MAX_LENGTH } from '@/lib/domain/inscription-schema';
import { ApiError, apiRequest, getServerMessage } from './http-client';
import { isServeurIndisponible } from './http-core';

/**
 * Participants d'un projet (CU 1.2 à 1.4) : liste, invitation, rôles, retrait et
 * transmission du rôle de responsable.
 *
 * Le corps des réponses aux écritures n'est pas lu : la liste est relue ensuite.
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

// ---------------------------------------------------------------------------
// Liste et gestion des participants (CU 1.2 à 1.4)
// ---------------------------------------------------------------------------

export interface RolesParticipant {
    estConcepteur: boolean;
    estRelecteur: boolean;
}

export interface Participant extends RolesParticipant {
    id: string;
    login: string;
    estResponsable: boolean;
}

// Les champs inconnus sont ignorés.
const listeParticipantsSchema = z.object({
    participants: z.array(
        z
            .object({
                id_utilisateur: z.string(),
                login: z.string(),
                est_concepteur: z.boolean(),
                est_relecteur: z.boolean(),
                est_responsable: z.boolean(),
            })
            .transform(
                (participant): Participant => ({
                    id: participant.id_utilisateur,
                    login: participant.login,
                    estConcepteur: participant.est_concepteur,
                    estRelecteur: participant.est_relecteur,
                    estResponsable: participant.est_responsable,
                })
            )
    ),
});

const cheminProjet = (idProjet: string): string =>
    `/api/projets/${encodeURIComponent(idProjet)}`;

const cheminParticipant = (idProjet: string, idUtilisateur: string): string =>
    `${cheminProjet(idProjet)}/participants/${encodeURIComponent(idUtilisateur)}`;

/** Participants du projet, le responsable en premier (ordre du back). */
export const listerParticipants = async (
    idProjet: string,
    { signal }: { signal?: AbortSignal } = {}
): Promise<Participant[]> => {
    const delai = AbortSignal.timeout(TIMEOUT_MS);
    const reponse = await apiRequest<unknown>(
        `${cheminProjet(idProjet)}/participants`,
        { signal: signal ? AbortSignal.any([signal, delai]) : delai }
    );
    return listeParticipantsSchema.parse(reponse).participants;
};

/** Remplace les deux rôles du participant (CU 1.3). */
export const modifierRoles = async (
    idProjet: string,
    idUtilisateur: string,
    { estConcepteur, estRelecteur }: RolesParticipant
): Promise<void> => {
    await apiRequest<unknown>(cheminParticipant(idProjet, idUtilisateur), {
        method: 'PATCH',
        body: { est_concepteur: estConcepteur, est_relecteur: estRelecteur },
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
};

/** Retire une personne du projet (CU 1.4). À confirmer avant l'appel. */
export const retirerParticipant = async (
    idProjet: string,
    idUtilisateur: string
): Promise<void> => {
    await apiRequest<unknown>(cheminParticipant(idProjet, idUtilisateur), {
        method: 'DELETE',
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
};

/**
 * Transmet le rôle de responsable (CU 1.3). À confirmer avant l'appel : la
 * demande part déjà confirmée, sans passer par le 409 du back.
 */
export const transmettreResponsable = async (
    idProjet: string,
    idUtilisateur: string
): Promise<void> => {
    await apiRequest<unknown>(`${cheminProjet(idProjet)}/responsable`, {
        method: 'PUT',
        body: { id_utilisateur: idUtilisateur, confirme_transmission: true },
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
};

export type ParticipantsApiErrorKind =
    | 'unauthenticated'
    | 'forbidden'
    | 'participant_introuvable'
    | 'responsable_non_retirable'
    | 'not_found'
    | 'validation'
    | 'network'
    | 'unknown';

export interface ParticipantsApiErrorDescription {
    kind: ParticipantsApiErrorKind;
    descriptionKey: `participants_dialog.errors.${ParticipantsApiErrorKind}`;
    /** Motif exact du back, renseigné seulement pour `validation`. */
    serverMessage?: string;
}

const getParticipantsApiErrorKind = (
    error: unknown
): ParticipantsApiErrorKind => {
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
            return error.code === 'PARTICIPANT_INTROUVABLE'
                ? 'participant_introuvable'
                : 'not_found';
        case 409:
            return error.code === 'RESPONSABLE_NON_RETIRABLE'
                ? 'responsable_non_retirable'
                : 'unknown';
        case 422:
            return error.code === 'NON_PARTICIPANT'
                ? 'participant_introuvable'
                : 'validation';
        default:
            return 'unknown';
    }
};

export const describeParticipantsApiError = (
    error: unknown
): ParticipantsApiErrorDescription => {
    const kind = getParticipantsApiErrorKind(error);
    return {
        kind,
        descriptionKey: `participants_dialog.errors.${kind}`,
        serverMessage: kind === 'validation' ? getMotif(error) : undefined,
    };
};
