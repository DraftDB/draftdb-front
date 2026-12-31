import {
    VersionApiError,
    isRecord,
    isUuid,
    requestVersionApi,
    sanitizeServerMessage,
} from '@/lib/api/version-http';
import type { VersionRequestOptions } from '@/lib/api/version-http';
import type { VersionNature } from '@/lib/domain/version-label';

/**
 * Historique des versions (CU 3.2) :
 * - `GET /api/projets/{id_projet}/versions` : liste légère, sans diagramme ;
 * - `GET /api/projets/{id_projet}/versions/{id_version}` : `{ version, diagramme }`.
 *
 * ATTENTION : ces routes ne sont pas encore livrées par le back. La forme des
 * réponses suit le dossier de conception du CU 3.2 (§ 4.6) : à aligner sur
 * `docs/CONTRAT_API.md` dès qu'il les décrit. Tout ce qui en dépend est ici.
 *
 * Le diagramme figé vient du serveur : il n'est jamais écrit dans le
 * navigateur (ni IndexedDB, ni localStorage), il vit en mémoire le temps de la
 * consultation.
 */

const MAX_LIST_BYTES = 1024 * 1024;
// Environ 1 Mo pour 200 tables d'après le dossier : marge pour un gros schéma.
const MAX_SNAPSHOT_BYTES = 8 * 1024 * 1024;
const MAX_VERSIONS = 5000;

export type VersionVerdict = 'APPROUVEE' | 'REFUSEE';

/** Décision d'un relecteur (CU 3.5). Elle ne change plus (RG-20). */
export interface VersionDecision {
    verdict: VersionVerdict;
    motif: string | null;
    date: string | null;
    idRelecteur: string | null;
    relecteur: string | null;
}

export interface VersionSummary {
    id: string;
    nature: VersionNature;
    numero: number | null;
    nom: string | null;
    description: string;
    statut: string | null;
    numeroSequence: number | null;
    dateCreation: string | null;
    /** Demande d'approbation (CU 3.4) ; null tant que la version n'est pas soumise. */
    dateSoumission: string | null;
    idSoumetteur: string | null;
    soumetteur: string | null;
    decision: VersionDecision | null;
}

export interface ConsultedVersion {
    version: VersionSummary;
    /** Instantané au format ChartDB. Non fiable : à valider avant affichage. */
    diagramme: Record<string, unknown>;
}

function invalidResponse(): VersionApiError {
    // Une lecture n'a pas d'effet à craindre : le résultat n'est pas incertain.
    return new VersionApiError('bad_response');
}

function readNature(value: unknown): VersionNature | null {
    if (typeof value !== 'string') {
        return null;
    }
    const normalized = value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toUpperCase();
    return normalized === 'NOMMEE' || normalized === 'AUTOMATIQUE'
        ? normalized
        : null;
}

function readOptionalText(value: unknown, maxLength: number): string | null {
    if (typeof value !== 'string') {
        return null;
    }
    if (Array.from(value).length > maxLength) {
        return null;
    }
    return sanitizeServerMessage(value, maxLength);
}

function readDate(value: unknown): string | null {
    return typeof value === 'string' &&
        value.length <= 40 &&
        !Number.isNaN(Date.parse(value))
        ? value
        : null;
}

function readDecision(value: unknown): VersionDecision | null {
    if (!isRecord(value)) {
        return null;
    }
    const verdict = value['verdict'];
    if (verdict !== 'APPROUVEE' && verdict !== 'REFUSEE') {
        return null;
    }
    return {
        verdict,
        motif: readOptionalText(value['motif'], 1000),
        date: readDate(value['date_decision']),
        idRelecteur: readOptionalText(value['id_relecteur'], 64),
        relecteur: readOptionalText(value['relecteur'], 200),
    };
}

/** Valide une version de la liste. Renvoie `null` si elle n'est pas conforme. */
export function parseVersionSummary(value: unknown): VersionSummary | null {
    if (!isRecord(value)) {
        return null;
    }
    const id = value['id_version'] ?? value['id'];
    const nature = readNature(value['nature']);
    if (!isUuid(id) || nature === null) {
        return null;
    }

    const rawNumero = value['numero'];
    const rawSequence = value['numero_sequence'];
    const rawStatut = value['statut'];
    return {
        id,
        nature,
        numero:
            typeof rawNumero === 'number' &&
            Number.isSafeInteger(rawNumero) &&
            rawNumero >= 1
                ? rawNumero
                : null,
        nom: readOptionalText(value['nom'], 200),
        description: readOptionalText(value['description'], 2000) ?? '',
        statut:
            typeof rawStatut === 'string' && /^[A-Z_]{1,20}$/.test(rawStatut)
                ? rawStatut
                : null,
        numeroSequence:
            typeof rawSequence === 'number' &&
            Number.isSafeInteger(rawSequence) &&
            rawSequence >= 0
                ? rawSequence
                : null,
        dateCreation: readDate(value['date_creation']),
        dateSoumission: readDate(value['date_soumission']),
        idSoumetteur: readOptionalText(value['id_soumetteur'], 64),
        soumetteur: readOptionalText(value['soumetteur'], 200),
        decision: readDecision(value['decision']),
    };
}

/**
 * Valide la liste. Un tableau, ou un objet `{ versions: [...] }`. Une version
 * non conforme fait refuser toute la liste : un contrat qui ne correspond pas
 * doit se voir tout de suite plutôt que cacher des versions.
 */
export function parseVersionList(text: string): VersionSummary[] {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        throw invalidResponse();
    }
    const items = Array.isArray(data)
        ? data
        : isRecord(data) && Array.isArray(data['versions'])
          ? data['versions']
          : null;
    if (items === null || items.length > MAX_VERSIONS) {
        throw invalidResponse();
    }
    const versions: VersionSummary[] = [];
    for (const item of items) {
        const version = parseVersionSummary(item);
        if (version === null) {
            throw invalidResponse();
        }
        versions.push(version);
    }
    return versions;
}

/**
 * Valide la réponse d'une consultation. Format réel du back (Swagger) :
 * un objet à plat avec les champs de la version et `diagramme`
 * (`{ id_version, id_projet, nature, …, id_auteur, diagramme }`). La forme
 * `{ version: {...}, diagramme }` reste acceptée.
 */
export function parseConsultedVersion(text: string): ConsultedVersion {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        throw invalidResponse();
    }
    if (!isRecord(data)) {
        throw invalidResponse();
    }
    const version = parseVersionSummary(
        isRecord(data['version']) ? data['version'] : data
    );
    const diagramme = data['diagramme'];
    if (version === null || !isRecord(diagramme)) {
        throw invalidResponse();
    }
    return { version, diagramme };
}

export async function listVersions(
    projectId: string,
    options: VersionRequestOptions = {}
): Promise<VersionSummary[]> {
    const text = await requestVersionApi(
        {
            method: 'GET',
            projectId,
            expectedStatus: 200,
            maxSuccessBytes: MAX_LIST_BYTES,
        },
        options
    );
    return parseVersionList(text);
}

export async function fetchVersion(
    projectId: string,
    versionId: string,
    options: VersionRequestOptions = {}
): Promise<ConsultedVersion> {
    const text = await requestVersionApi(
        {
            method: 'GET',
            projectId,
            versionId,
            expectedStatus: 200,
            maxSuccessBytes: MAX_SNAPSHOT_BYTES,
        },
        options
    );
    return parseConsultedVersion(text);
}

/**
 * État actuel du projet (CU 1.6, `GET /api/projets/{id_projet}`), pour le
 * comparer à une version (CU 3.3). Seul le diagramme est lu : `diagramme`.
 * Cette lecture n'est pas tracée au journal. Comme pour une version, le
 * diagramme reste en mémoire et n'est jamais écrit dans le navigateur.
 */
export async function fetchCurrentDiagram(
    projectId: string,
    options: VersionRequestOptions = {}
): Promise<Record<string, unknown>> {
    const text = await requestVersionApi(
        {
            method: 'GET',
            projectId,
            route: 'project',
            expectedStatus: 200,
            maxSuccessBytes: MAX_SNAPSHOT_BYTES,
        },
        options
    );
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        throw invalidResponse();
    }
    if (!isRecord(data) || !isRecord(data['diagramme'])) {
        throw invalidResponse();
    }
    return data['diagramme'];
}
