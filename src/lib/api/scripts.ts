import {
    VersionApiError,
    isRecord,
    isUuid,
    parseAlerts,
    requestVersionApi,
} from '@/lib/api/version-http';
import type {
    ServerAlert,
    VersionRequestOptions,
} from '@/lib/api/version-http';
import { DatabaseType } from '@/lib/domain/database-type';

/**
 * Scripts SQL générés par le serveur : `POST /api/projets/{id_projet}/scripts/…`
 * (CU 3.7 : création, CU 3.6 : migration). Le serveur conserve chaque script, rattaché à la version
 * qu'il décrit (RG-22) : c'est pourquoi le navigateur n'en produit pas lui-même
 * en mode API.
 *
 * Le contenu et le nom du fichier ne sont ni nettoyés ni reformatés : le fichier
 * livré doit être identique à celui que le serveur conserve.
 */

const MAX_SCRIPT_BYTES = 8 * 1024 * 1024;
// Un refus peut lister chaque erreur du schéma.
const MAX_ERROR_BYTES = 1024 * 1024;
const MAX_FILE_NAME_LENGTH = 255;
// Générer un gros schéma prend plus de temps qu'une lecture.
const TIMEOUT_MS = 60_000;

export const SCRIPT_DIALECTS = ['mysql', 'postgresql'] as const;
export type ScriptDialect = (typeof SCRIPT_DIALECTS)[number];
/** SGBD proposé d'office : celui du projet, s'il a un dialecte. */
export const defaultDialect = (
    databaseType: DatabaseType
): ScriptDialect | null => {
    switch (databaseType) {
        case DatabaseType.POSTGRESQL:
            return 'postgresql';
        case DatabaseType.MYSQL:
        case DatabaseType.MARIADB:
            return 'mysql';
        default:
            return null;
    }
};

export type ScriptNature = 'CREATION' | 'MIGRATION';

export interface GeneratedScript {
    id: string;
    nature: ScriptNature;
    dialect: ScriptDialect;
    fileName: string;
    content: string;
    sourceVersionId: string | null;
    targetVersionId: string;
    losses: ServerAlert[];
    warnings: ServerAlert[];
}

export interface CreationScriptRequest {
    dialect: ScriptDialect;
    /** null : l'état courant, que le serveur enregistre d'abord en version. */
    versionId: string | null;
}

export interface MigrationScriptRequest {
    dialect: ScriptDialect;
    sourceVersionId: string;
    /** Version approuvée. */
    targetVersionId: string;
    /** Faux : le serveur refuse (409) et liste les pertes, s'il y en a. */
    lossesConfirmed: boolean;
}

/**
 * Valide la réponse. Une perte ou un avertissement illisible fait refuser tout
 * le script : il ne doit pas être livré sans eux.
 */
export function parseScript(
    text: string,
    expected: { nature: ScriptNature; dialect: ScriptDialect }
): GeneratedScript {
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
    const id = data['id_script'];
    const fileName = data['nom_fichier'];
    const content = data['contenu'];
    const source = data['id_version_depart'] ?? null;
    const target = data['id_version_arrivee'];
    const losses = parseAlerts(data['pertes']);
    const warnings = parseAlerts(data['avertissements']);
    if (
        !isUuid(id) ||
        data['nature'] !== expected.nature ||
        data['dialecte'] !== expected.dialect ||
        typeof fileName !== 'string' ||
        fileName.trim() === '' ||
        fileName.length > MAX_FILE_NAME_LENGTH ||
        typeof content !== 'string' ||
        !(source === null || isUuid(source)) ||
        !isUuid(target) ||
        losses === null ||
        warnings === null
    ) {
        throw invalid();
    }
    return {
        id,
        nature: expected.nature,
        dialect: expected.dialect,
        fileName,
        content,
        sourceVersionId: source,
        targetVersionId: target,
        losses,
        warnings,
    };
}

export async function generateCreationScript(
    projectId: string,
    { dialect, versionId }: CreationScriptRequest,
    options: VersionRequestOptions = {}
): Promise<GeneratedScript> {
    const text = await requestVersionApi(
        {
            method: 'POST',
            projectId,
            route: 'scripts/creation',
            body: JSON.stringify({ dialecte: dialect, id_version: versionId }),
            expectedStatus: 201,
            maxSuccessBytes: MAX_SCRIPT_BYTES,
            maxErrorBytes: MAX_ERROR_BYTES,
        },
        { timeoutMs: TIMEOUT_MS, ...options }
    );
    return parseScript(text, { nature: 'CREATION', dialect });
}

export async function generateMigrationScript(
    projectId: string,
    request: MigrationScriptRequest,
    options: VersionRequestOptions = {}
): Promise<GeneratedScript> {
    const { dialect, sourceVersionId, targetVersionId } = request;
    const text = await requestVersionApi(
        {
            method: 'POST',
            projectId,
            route: 'scripts/migration',
            body: JSON.stringify({
                dialecte: dialect,
                id_version_depart: sourceVersionId,
                id_version_arrivee: targetVersionId,
                pertes_confirmees: request.lossesConfirmed,
            }),
            expectedStatus: 201,
            maxSuccessBytes: MAX_SCRIPT_BYTES,
            maxErrorBytes: MAX_ERROR_BYTES,
        },
        { timeoutMs: TIMEOUT_MS, ...options }
    );
    const script = parseScript(text, { nature: 'MIGRATION', dialect });
    if (
        script.sourceVersionId?.toLowerCase() !==
            sourceVersionId.toLowerCase() ||
        script.targetVersionId.toLowerCase() !== targetVersionId.toLowerCase()
    ) {
        throw new VersionApiError('bad_response', { outcomeUncertain: true });
    }
    return script;
}
