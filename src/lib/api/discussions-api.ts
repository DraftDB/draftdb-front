import { discussionSchema } from '@/lib/domain/discussion';
import type { Discussion } from '@/lib/domain/discussion';
import { ApiError, apiRequest } from './http-client';
import { isServeurIndisponible } from './http-core';

/** Discussions d'un projet (CU 2.8 à 2.11), ouvertes à tout participant. */

const TIMEOUT_MS = 15_000;

const chemin = (idProjet: string): string =>
    `/api/projets/${encodeURIComponent(idProjet)}/discussions`;

/**
 * Toutes, réglées et éléments supprimés compris ; avec `idVersion`, telles
 * qu'elles étaient à la date de cette version (EX-13).
 */
export const listerDiscussions = async (
    idProjet: string,
    { signal, idVersion }: { signal?: AbortSignal; idVersion?: string } = {}
): Promise<Discussion[]> => {
    const delai = AbortSignal.timeout(TIMEOUT_MS);
    const reponse = await apiRequest<unknown>(chemin(idProjet), {
        query: { id_version: idVersion },
        signal: signal ? AbortSignal.any([signal, delai]) : delai,
    });
    if (!Array.isArray(reponse)) {
        throw new Error('Liste de discussions inattendue');
    }
    return reponse.flatMap(
        (discussion) => discussionSchema.safeParse(discussion).data ?? []
    );
};

/**
 * null : l'écriture a réussi, mais la réponse est illisible. Ce n'est pas une
 * erreur, qui ferait envoyer le message une deuxième fois.
 */
const ecrire = async (url: string, body: unknown): Promise<Discussion | null> =>
    discussionSchema.safeParse(
        await apiRequest<unknown>(url, {
            method: 'POST',
            body,
            signal: AbortSignal.timeout(TIMEOUT_MS),
        })
    ).data ?? null;

export const ouvrirDiscussion = (
    idProjet: string,
    idElement: string,
    contenu: string
): Promise<Discussion | null> =>
    ecrire(chemin(idProjet), { id_element: idElement, contenu });

/** Refusé (409 `DISCUSSION_REGLEE`) si la discussion est réglée. */
export const repondreDiscussion = (
    idProjet: string,
    idDiscussion: string,
    contenu: string
): Promise<Discussion | null> =>
    ecrire(`${chemin(idProjet)}/${encodeURIComponent(idDiscussion)}/messages`, {
        contenu,
    });

/** `decision` : null si rien n'est noté. */
export const cloturerDiscussion = (
    idProjet: string,
    idDiscussion: string,
    decision: string | null
): Promise<Discussion | null> =>
    ecrire(`${chemin(idProjet)}/${encodeURIComponent(idDiscussion)}/cloture`, {
        decision,
    });

/** `raison` : null si rien n'est noté. */
export const rouvrirDiscussion = (
    idProjet: string,
    idDiscussion: string,
    raison: string | null
): Promise<Discussion | null> =>
    ecrire(
        `${chemin(idProjet)}/${encodeURIComponent(idDiscussion)}/reouverture`,
        { raison }
    );

const casErreur = (error: unknown) => {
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
            return error.code === 'ELEMENT_INTROUVABLE'
                ? 'element_introuvable'
                : 'not_found';
        case 409:
            return error.code === 'DISCUSSION_REGLEE'
                ? 'discussion_reglee'
                : error.code === 'DISCUSSION_OUVERTE'
                  ? 'discussion_ouverte'
                  : 'unknown';
        case 422:
            return 'validation';
        default:
            return 'unknown';
    }
};

/** Clé de traduction de l'erreur. */
export const cleErreurDiscussion = (error: unknown) =>
    `discussions_panel.errors.${casErreur(error)}` as const;
export type CleErreurDiscussion = ReturnType<typeof cleErreurDiscussion>;
