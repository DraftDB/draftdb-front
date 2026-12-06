import { ApiError, apiRequest } from './http-client';

/**
 * Un problème signalé par le serveur : `{code, message, id_element}`, comme les
 * avertissements des autres cas. Le code reste ouvert : c'est le serveur qui
 * décide des règles et peut en ajouter. L'éditeur affiche le message tel quel.
 */
export interface CoherenceAlert {
    code: string;
    message: string;
    /** Identifiant ChartDB de la table, de la colonne ou de la relation concernée. */
    id_element?: string;
}

/** Erreurs puis avertissements, classés par le serveur. */
export interface CoherenceReport {
    erreurs: CoherenceAlert[];
    avertissements: CoherenceAlert[];
}

/** Réponse de GET /api/projets/{id}/coherence (CU 2.5) : lecture seule, rien n'est écrit. */
export interface CoherenceResponse {
    /** Numéro de séquence du projet à l'instant de la lecture : l'état vérifié. */
    numero_sequence: number;
    erreurs: CoherenceAlert[];
    avertissements: CoherenceAlert[];
}

export interface ServerCoherence extends CoherenceReport {
    numero_sequence: number | undefined;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

/** Une alerte sans code ou sans message n'est pas affichable : elle est écartée. */
const toAlerts = (value: unknown): CoherenceAlert[] =>
    Array.isArray(value)
        ? value.flatMap((item): CoherenceAlert[] =>
              isRecord(item) &&
              typeof item.code === 'string' &&
              typeof item.message === 'string'
                  ? [
                        {
                            code: item.code,
                            message: item.message,
                            ...(typeof item.id_element === 'string'
                                ? { id_element: item.id_element }
                                : {}),
                        },
                    ]
                  : []
          )
        : [];

/**
 * Lit la réponse du serveur sans lui faire confiance : un tableau absent
 * devient une liste vide, une alerte illisible est écartée. Renvoie null si la
 * réponse n'est pas un objet ou si elle n'a ni `erreurs` ni `avertissements`
 * (réponse inattendue, à ne pas prendre pour « aucun problème »).
 */
export const parseCoherenceResponse = (
    raw: unknown
): ServerCoherence | null => {
    if (
        !isRecord(raw) ||
        (!Array.isArray(raw.erreurs) && !Array.isArray(raw.avertissements))
    ) {
        return null;
    }
    return {
        numero_sequence:
            typeof raw.numero_sequence === 'number'
                ? raw.numero_sequence
                : undefined,
        erreurs: toAlerts(raw.erreurs),
        avertissements: toAlerts(raw.avertissements),
    };
};

/**
 * GET /api/projets/{id}/coherence. En mode API, l'id du diagramme est l'id du
 * projet. Contrat : document CU 2.5.
 */
export const getCoherence = (
    projetId: string,
    signal?: AbortSignal
): Promise<unknown> =>
    apiRequest<unknown>(
        `/api/projets/${encodeURIComponent(projetId)}/coherence`,
        { method: 'GET', signal }
    );

export type CoherenceApiErrorKind =
    | 'network'
    | 'unauthenticated'
    | 'forbidden'
    | 'unknown';

/**
 * Déduit le cas d'erreur du seul statut HTTP : 0 réseau, 401, 403, sinon
 * inconnu. Le contrat du CU 2.5 n'a pas d'autre réponse d'erreur.
 */
export const getCoherenceApiErrorKind = (
    error: unknown
): CoherenceApiErrorKind => {
    if (!(error instanceof ApiError)) {
        return 'unknown';
    }
    switch (error.status) {
        case 0:
            return 'network';
        case 401:
            return 'unauthenticated';
        case 403:
            return 'forbidden';
        default:
            return 'unknown';
    }
};

export interface CoherenceApiErrorDescription {
    kind: CoherenceApiErrorKind;
    titleKey: 'api_errors.coherence.title';
    descriptionKey: `api_errors.coherence.${CoherenceApiErrorKind}`;
}

export const describeCoherenceApiError = (
    error: unknown
): CoherenceApiErrorDescription => {
    const kind = getCoherenceApiErrorKind(error);
    return {
        kind,
        titleKey: 'api_errors.coherence.title',
        descriptionKey: `api_errors.coherence.${kind}`,
    };
};
