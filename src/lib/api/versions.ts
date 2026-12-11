import {
    VersionApiError,
    isRecord,
    requestVersionApi,
    sanitizeServerMessage,
} from '@/lib/api/version-http';
import type { VersionRequestOptions } from '@/lib/api/version-http';
import type { VersionPayload } from '@/lib/domain/version-rules';

/**
 * Création d'une version nommée (CU 3.1) : `POST /api/projets/{id_projet}/versions`.
 *
 * ATTENTION : le back n'expose pas encore cette route (sprint 1 : CU 1.1, 1.5,
 * 1.6, 2.1 et 2.3). La route, le corps `{ nom, description }` et la réponse 201
 * ci-dessous suivent le dossier de conception (RG-17 à RG-19) et les
 * conventions des autres routes. Ils sont à aligner sur `docs/CONTRAT_API.md`
 * dès que le back les publie.
 *
 * Le transport (identité, origine, cookies, délai, taille de la réponse,
 * messages du serveur) est commun à toutes les routes de versions :
 * voir `version-http.ts`. Ce fichier ne garde que ce qui est propre à la
 * création : le corps envoyé et la validation de la réponse.
 */

// Ces noms étaient définis ici avant le CU 3.2 : ils restent exportés d'ici.
export {
    USER_ID_STORAGE_KEY,
    VersionApiError,
    isUuid,
    resolveApiBase,
    resolveUserId,
    sanitizeServerMessage,
} from '@/lib/api/version-http';
export type { VersionApiErrorKind } from '@/lib/api/version-http';

// La réponse ne contient pas l'instantané du diagramme (environ 1 Mo) :
// quelques ko suffisent.
const MAX_SUCCESS_BYTES = 64 * 1024;

export type CreateVersionOptions = VersionRequestOptions;

export interface CreatedVersion {
    id: string | null;
    numero: number;
    nom: string;
    description: string;
    statut: string;
    numeroSequence: number | null;
    dateCreation: string | null;
}

function readBoundedString(
    value: unknown,
    maxLength: number,
    required: boolean
): string | null {
    if (typeof value !== 'string') {
        return null;
    }
    const cleaned = sanitizeServerMessage(value);
    if (cleaned === null) {
        return required ? null : '';
    }
    return Array.from(value).length <= maxLength ? cleaned : null;
}

/** Valide la réponse 201 champ par champ. Les champs inconnus sont ignorés. */
export function parseCreatedVersion(text: string): CreatedVersion {
    const invalid = () =>
        new VersionApiError('bad_response', { outcomeUncertain: true });
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        throw invalid();
    }
    if (!isRecord(data)) {
        throw invalid();
    }

    const numero = data['numero'];
    if (
        typeof numero !== 'number' ||
        !Number.isSafeInteger(numero) ||
        numero < 1
    ) {
        throw invalid();
    }
    const nom = readBoundedString(data['nom'], 200, true);
    const statut = readBoundedString(data['statut'], 20, true);
    if (nom === null || statut === null || !/^[A-Z_]{1,20}$/.test(statut)) {
        throw invalid();
    }
    const description =
        data['description'] === undefined || data['description'] === null
            ? ''
            : readBoundedString(data['description'], 2000, false);
    if (description === null) {
        throw invalid();
    }

    const rawSequence = data['numero_sequence'];
    const numeroSequence =
        typeof rawSequence === 'number' &&
        Number.isSafeInteger(rawSequence) &&
        rawSequence >= 0
            ? rawSequence
            : null;
    const rawId = data['id_version'] ?? data['id'];
    const id =
        typeof rawId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(rawId)
            ? rawId
            : null;
    const rawDate = data['date_creation'];
    const dateCreation =
        typeof rawDate === 'string' &&
        rawDate.length <= 40 &&
        !Number.isNaN(Date.parse(rawDate))
            ? rawDate
            : null;

    return {
        id,
        numero,
        nom,
        description,
        statut,
        numeroSequence,
        dateCreation,
    };
}

export async function createNamedVersion(
    projectId: string,
    payload: VersionPayload,
    options: CreateVersionOptions = {}
): Promise<CreatedVersion> {
    const text = await requestVersionApi(
        {
            method: 'POST',
            projectId,
            // Le corps est reconstruit : aucun autre champ ne peut partir.
            body: JSON.stringify({
                nom: payload.nom,
                description: payload.description,
            }),
            expectedStatus: 201,
            maxSuccessBytes: MAX_SUCCESS_BYTES,
        },
        options
    );
    return parseCreatedVersion(text);
}
