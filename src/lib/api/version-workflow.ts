import { VersionApiError, requestVersionApi } from '@/lib/api/version-http';
import type { VersionRequestOptions } from '@/lib/api/version-http';
import { parseVersionSummary } from '@/lib/api/version-history';
import type { VersionSummary, VersionVerdict } from '@/lib/api/version-history';

/**
 * Circuit d'approbation d'une version nommée (RG-19) :
 * `POST /api/projets/{id_projet}/versions/{id_version}/soumission` (CU 3.4) et
 * `…/decision` (CU 3.5).
 * Le serveur vérifie le rôle et le statut ; il répond la version à jour et
 * l'annonce à toute la séance (message temps réel `version`).
 */

const MAX_SUCCESS_BYTES = 64 * 1024;

function parseUpdatedVersion(text: string): VersionSummary {
    let version: VersionSummary | null = null;
    try {
        version = parseVersionSummary(JSON.parse(text));
    } catch {
        // Traité comme une réponse non conforme.
    }
    if (version === null) {
        throw new VersionApiError('bad_response', { outcomeUncertain: true });
    }
    return version;
}

export async function submitVersion(
    projectId: string,
    versionId: string,
    options: VersionRequestOptions = {}
): Promise<VersionSummary> {
    const text = await requestVersionApi(
        {
            method: 'POST',
            projectId,
            versionId,
            action: 'soumission',
            expectedStatus: 200,
            maxSuccessBytes: MAX_SUCCESS_BYTES,
        },
        options
    );
    return parseUpdatedVersion(text);
}

export async function decideVersion(
    projectId: string,
    versionId: string,
    decision: { verdict: VersionVerdict; motif: string | null },
    options: VersionRequestOptions = {}
): Promise<VersionSummary> {
    const text = await requestVersionApi(
        {
            method: 'POST',
            projectId,
            versionId,
            action: 'decision',
            body: JSON.stringify({
                verdict: decision.verdict,
                motif: decision.motif,
            }),
            expectedStatus: 201,
            maxSuccessBytes: MAX_SUCCESS_BYTES,
        },
        options
    );
    return parseUpdatedVersion(text);
}

/** Dernière version approuvée avant celle-ci : la base de la relecture. */
export function findPreviousApproved(
    versions: VersionSummary[],
    { numero }: VersionSummary
): VersionSummary | null {
    let previous: VersionSummary | null = null;
    for (const version of versions) {
        if (
            version.statut === 'APPROUVEE' &&
            version.numero !== null &&
            numero !== null &&
            version.numero < numero &&
            version.numero > (previous?.numero ?? 0)
        ) {
            previous = version;
        }
    }
    return previous;
}
