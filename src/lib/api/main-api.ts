import { apiRequest, ApiError } from './http-client';
import { isServeurIndisponible } from './http-core';

/**
 * Prise de main (CU 2.6 et 2.7, contrat § 3.21).
 *
 * Le corps des réponses n'est pas lu : le même état arrive par le canal temps
 * réel, dans l'ordre des changements.
 */

const TIMEOUT_MS = 15_000;

const appeler = async (
    idProjet: string,
    method: 'POST' | 'DELETE',
    fin = ''
): Promise<void> => {
    await apiRequest<unknown>(
        `/api/projets/${encodeURIComponent(idProjet)}/main${fin}`,
        { method, signal: AbortSignal.timeout(TIMEOUT_MS) }
    );
};

/** Le responsable l'obtient aussitôt ; un concepteur attend sa réponse. */
export const demanderMain = (idProjet: string): Promise<void> =>
    appeler(idProjet, 'POST', '/demandes');

export const annulerDemande = (idProjet: string): Promise<void> =>
    appeler(idProjet, 'DELETE', '/demandes/moi');

export const accepterDemande = (
    idProjet: string,
    idPrise: string
): Promise<void> =>
    appeler(
        idProjet,
        'POST',
        `/demandes/${encodeURIComponent(idPrise)}/acceptation`
    );

export const refuserDemande = (
    idProjet: string,
    idPrise: string
): Promise<void> =>
    appeler(idProjet, 'POST', `/demandes/${encodeURIComponent(idPrise)}/refus`);

/** Rend sa propre main ; le responsable retire ainsi celle d'un autre. */
export const libererMain = (idProjet: string): Promise<void> =>
    appeler(idProjet, 'DELETE');

/** Quelqu'un a agi avant, ou double clic : l'état a déjà changé. */
const DEJA_CHANGE = [
    'MAIN_DEJA_OBTENUE',
    'DEMANDE_DEJA_FAITE',
    'DEMANDE_INTROUVABLE',
    'DEMANDE_TRAITEE',
    'MAIN_LIBRE',
];

/** Clé de traduction de l'erreur. */
export const descriptionErreurMain = (error: unknown) => {
    if (isServeurIndisponible(error)) {
        return 'prise_de_main.erreurs.network';
    }
    if (error instanceof ApiError) {
        if (error.code && DEJA_CHANGE.includes(error.code)) {
            return 'prise_de_main.erreurs.deja_change';
        }
        if (error.status === 401) {
            return 'prise_de_main.erreurs.unauthenticated';
        }
        if (error.status === 403) {
            return 'prise_de_main.erreurs.forbidden';
        }
    }
    return 'prise_de_main.erreurs.unknown';
};
