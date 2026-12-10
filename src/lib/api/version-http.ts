import { isForbiddenCodePoint } from '@/lib/domain/version-rules';

/**
 * Transport commun des routes `/api/projets/{id_projet}/versions` (CU 3.1 :
 * création, CU 3.2 : liste et consultation).
 *
 * Mesures de sécurité (voir aussi les tests) :
 * - l'identifiant de projet (et de version) doit être un UUID, puis il est
 *   encodé dans l'URL ;
 * - l'adresse de l'API doit rester sur la même origine (l'en-tête
 *   `X-User-Id` n'est jamais envoyé à un autre site) ;
 * - l'identité lue dans le navigateur doit être un UUID, sinon rien n'est envoyé ;
 * - ni cookies, ni redirections, ni cache ; pas de référent ;
 * - délai maximal, annulation possible, aucune relance automatique ;
 * - la réponse est limitée en taille ;
 * - les messages du serveur sont nettoyés avant affichage.
 */

export const USER_ID_STORAGE_KEY = 'draftdb_user_id';

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_ERROR_BYTES = 8 * 1024;
const MAX_MESSAGE_LENGTH = 200;

export type VersionApiErrorKind =
    | 'config'
    | 'unauthorized'
    | 'forbidden'
    | 'unavailable'
    | 'invalid'
    | 'server'
    | 'network'
    | 'timeout'
    | 'aborted'
    | 'bad_response';

interface VersionApiErrorOptions {
    status?: number;
    detail?: string;
    /** Vrai quand une création est partie : la version a peut-être été créée. */
    outcomeUncertain?: boolean;
}

export class VersionApiError extends Error {
    readonly kind: VersionApiErrorKind;
    readonly status: number | null;
    /** Message du serveur, déjà nettoyé. À afficher comme du texte seulement. */
    readonly detail: string | null;
    readonly outcomeUncertain: boolean;

    constructor(
        kind: VersionApiErrorKind,
        options: VersionApiErrorOptions = {}
    ) {
        // Le message ne reprend jamais le contenu de la réponse du serveur.
        super(`Requête de version impossible (${kind})`);
        this.name = 'VersionApiError';
        this.kind = kind;
        this.status = options.status ?? null;
        this.detail = options.detail ?? null;
        this.outcomeUncertain = options.outcomeUncertain ?? false;
    }
}

export interface VersionRequestOptions {
    signal?: AbortSignal;
    timeoutMs?: number;
    /** Pour les tests. */
    fetchImpl?: typeof fetch;
    baseUrl?: string;
    envUserId?: string;
    storage?: Pick<Storage, 'getItem'> | null;
    currentOrigin?: string;
}

export function isUuid(value: unknown): value is string {
    return typeof value === 'string' && UUID_PATTERN.test(value);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readEnv(name: 'VITE_API_URL' | 'VITE_USER_ID'): string {
    const env = import.meta.env as Record<string, unknown> | undefined;
    const value = env?.[name];
    return typeof value === 'string' ? value : '';
}

function hasUnsafeUrlCharacter(value: string): boolean {
    for (const character of value) {
        const code = character.charCodeAt(0);
        if (code <= 0x20 || code === 0x7f || character === '\\') {
            return true;
        }
    }
    return false;
}

function cleanPath(path: string): string {
    const trimmed = path.replace(/\/+$/, '');
    const segments = trimmed.split('/');
    if (segments.some((segment) => segment === '.' || segment === '..')) {
        throw new VersionApiError('config');
    }
    return trimmed;
}

/**
 * Normalise `VITE_API_URL` en chemin relatif ('' pour '/'). Une adresse
 * absolue n'est acceptée que sur l'origine de la page : sinon l'identité de
 * l'utilisateur partirait vers un autre site.
 */
export function resolveApiBase(
    raw: string | undefined,
    currentOrigin: string | undefined = globalThis.location?.origin
): string {
    const value = (raw ?? '').trim();
    if (value === '' || hasUnsafeUrlCharacter(value)) {
        throw new VersionApiError('config');
    }
    if (value.startsWith('/') && !value.startsWith('//')) {
        if (value.includes('?') || value.includes('#')) {
            throw new VersionApiError('config');
        }
        return cleanPath(value);
    }
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        throw new VersionApiError('config');
    }
    const isHttp = url.protocol === 'http:' || url.protocol === 'https:';
    if (
        !isHttp ||
        url.username !== '' ||
        url.password !== '' ||
        url.search !== '' ||
        url.hash !== '' ||
        currentOrigin === undefined ||
        url.origin !== currentOrigin
    ) {
        throw new VersionApiError('config');
    }
    return cleanPath(url.pathname);
}

function readStoredUserId(
    storage: Pick<Storage, 'getItem'> | null | undefined
): string | null {
    try {
        return storage?.getItem(USER_ID_STORAGE_KEY) ?? null;
    } catch {
        // Stockage inaccessible (navigation privée, politique du navigateur).
        return null;
    }
}

function defaultStorage(): Pick<Storage, 'getItem'> | null {
    try {
        return globalThis.localStorage ?? null;
    } catch {
        return null;
    }
}

/**
 * Identité provisoire (en attendant l'authentification) : la valeur du
 * navigateur passe avant `VITE_USER_ID`. Elle doit être un UUID : une valeur
 * modifiée à la main ne doit jamais devenir un en-tête.
 */
export function resolveUserId(
    envUserId: string | undefined,
    storage: Pick<Storage, 'getItem'> | null | undefined
): string {
    const stored = readStoredUserId(storage);
    if (isUuid(stored)) {
        return stored;
    }
    if (isUuid(envUserId)) {
        return envUserId;
    }
    throw new VersionApiError('unauthorized');
}

/** Rend un message du serveur sûr à afficher : texte brut, court, sans contrôle. */
export function sanitizeServerMessage(
    value: unknown,
    maxLength = MAX_MESSAGE_LENGTH
): string | null {
    if (typeof value !== 'string') {
        return null;
    }
    let cleaned = '';
    for (const character of value.normalize('NFC')) {
        const code = character.codePointAt(0) ?? 0;
        cleaned += isForbiddenCodePoint(code, false) ? ' ' : character;
    }
    cleaned = cleaned.replace(/\s+/g, ' ').trim();
    if (cleaned === '') {
        return null;
    }
    const characters = Array.from(cleaned);
    return characters.length > maxLength
        ? `${characters.slice(0, maxLength).join('')}…`
        : cleaned;
}

async function readBodyCapped(
    response: Response,
    maxBytes: number,
    uncertain: boolean
): Promise<string> {
    const tooLarge = () =>
        new VersionApiError('bad_response', {
            status: response.status,
            outcomeUncertain: uncertain,
        });
    const declared = Number(response.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > maxBytes) {
        await response.body?.cancel().catch(() => undefined);
        throw tooLarge();
    }

    const reader = response.body?.getReader();
    if (!reader) {
        const text = await response.text();
        if (text.length > maxBytes) {
            throw tooLarge();
        }
        return text;
    }

    const decoder = new TextDecoder('utf-8', { fatal: true });
    let received = 0;
    let text = '';
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done) {
                break;
            }
            received += value.byteLength;
            if (received > maxBytes) {
                await reader.cancel().catch(() => undefined);
                throw tooLarge();
            }
            text += decoder.decode(value, { stream: true });
        }
        text += decoder.decode();
    } catch (error) {
        if (error instanceof VersionApiError) {
            throw error;
        }
        if (error instanceof TypeError) {
            // UTF-8 invalide.
            throw tooLarge();
        }
        throw error;
    }
    return text;
}

function extractErrorDetail(text: string): string | null {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        return null;
    }
    if (!isRecord(data)) {
        return null;
    }
    const detail = data['detail'];
    if (typeof detail === 'string') {
        return sanitizeServerMessage(detail);
    }
    if (Array.isArray(detail) && isRecord(detail[0])) {
        return sanitizeServerMessage(detail[0]['msg']);
    }
    return null;
}

function isJson(response: Response): boolean {
    const type = response.headers.get('content-type') ?? '';
    return type.toLowerCase().startsWith('application/json');
}

function linkSignals(
    external: AbortSignal | undefined,
    timeoutMs: number
): { signal: AbortSignal; timedOut: () => boolean; dispose: () => void } {
    const controller = new AbortController();
    let didTimeout = false;
    const timer = setTimeout(() => {
        didTimeout = true;
        controller.abort();
    }, timeoutMs);
    const onExternalAbort = () => controller.abort();
    if (external?.aborted) {
        controller.abort();
    } else {
        external?.addEventListener('abort', onExternalAbort, { once: true });
    }
    return {
        signal: controller.signal,
        timedOut: () => didTimeout,
        dispose: () => {
            clearTimeout(timer);
            external?.removeEventListener('abort', onExternalAbort);
        },
    };
}

export interface VersionRequest {
    method: 'GET' | 'POST';
    projectId: string;
    /** Absent : liste ou création. Présent : consultation d'une version. */
    versionId?: string;
    /**
     * `project` : lecture de l'état actuel (`GET /api/projets/{id}`, CU 1.6),
     * pour comparer une version avec l'état courant (CU 3.3). Par défaut,
     * les routes de versions.
     */
    route?: 'versions' | 'project';
    /** Corps JSON déjà sérialisé (POST seulement). */
    body?: string;
    /** 201 pour une création, 200 pour une lecture. */
    expectedStatus: 200 | 201;
    maxSuccessBytes: number;
}

/**
 * Envoie une requête et renvoie le texte de la réponse de succès. Le contenu
 * est validé par l'appelant.
 *
 * Seule une création (POST) a un résultat incertain après une coupure : une
 * lecture peut être refaite sans risque.
 */
export async function requestVersionApi(
    request: VersionRequest,
    options: VersionRequestOptions = {}
): Promise<string> {
    // 1. Tout est vérifié avant d'envoyer quoi que ce soit.
    if (!isUuid(request.projectId)) {
        throw new VersionApiError('config');
    }
    if (request.versionId !== undefined && !isUuid(request.versionId)) {
        throw new VersionApiError('config');
    }
    const base = resolveApiBase(
        options.baseUrl ?? readEnv('VITE_API_URL'),
        options.currentOrigin ?? globalThis.location?.origin
    );
    const userId = resolveUserId(
        options.envUserId ?? readEnv('VITE_USER_ID'),
        options.storage === undefined ? defaultStorage() : options.storage
    );
    const doFetch = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    const uncertain = request.method === 'POST';
    const versionPart =
        request.versionId === undefined
            ? ''
            : `/${encodeURIComponent(request.versionId)}`;
    const projectUrl = `${base}/api/projets/${encodeURIComponent(request.projectId)}`;
    if (
        request.route === 'project' &&
        (request.method !== 'GET' || request.versionId !== undefined)
    ) {
        throw new VersionApiError('config');
    }
    const url =
        request.route === 'project'
            ? projectUrl
            : `${projectUrl}/versions${versionPart}`;

    const headers: Record<string, string> = {
        Accept: 'application/json',
        'X-User-Id': userId,
    };
    if (request.body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }

    const link = linkSignals(
        options.signal,
        options.timeoutMs ?? DEFAULT_TIMEOUT_MS
    );
    try {
        // Déjà annulé par l'appelant : rien n'est envoyé, rien n'est incertain.
        if (link.signal.aborted) {
            throw new VersionApiError('aborted');
        }
        // 2. Un seul envoi : jamais de relance automatique.
        const init: RequestInit = {
            method: request.method,
            headers,
            credentials: 'omit',
            cache: 'no-store',
            redirect: 'error',
            referrerPolicy: 'no-referrer',
            signal: link.signal,
        };
        if (request.body !== undefined) {
            init.body = request.body;
        }
        const response = await doFetch(url, init);

        // 3. Réponse du serveur.
        const status = response.status;
        if (status === request.expectedStatus) {
            if (!isJson(response)) {
                throw new VersionApiError('bad_response', {
                    status,
                    outcomeUncertain: uncertain,
                });
            }
            return await readBodyCapped(
                response,
                request.maxSuccessBytes,
                uncertain
            );
        }
        if (status === 401) {
            throw new VersionApiError('unauthorized', { status });
        }
        if (status === 403) {
            throw new VersionApiError('forbidden', { status });
        }
        if (status === 404 || status === 405 || status === 501) {
            // Route absente du serveur (pas encore livrée), version ou projet introuvable.
            await response.body?.cancel().catch(() => undefined);
            throw new VersionApiError('unavailable', { status });
        }
        if (status >= 400 && status < 500) {
            let detail: string | null = null;
            if (isJson(response)) {
                try {
                    detail = extractErrorDetail(
                        await readBodyCapped(response, MAX_ERROR_BYTES, false)
                    );
                } catch {
                    detail = null;
                }
            } else {
                await response.body?.cancel().catch(() => undefined);
            }
            throw new VersionApiError('invalid', {
                status,
                detail: detail ?? undefined,
            });
        }
        await response.body?.cancel().catch(() => undefined);
        if (status >= 500) {
            throw new VersionApiError('server', {
                status,
                outcomeUncertain: uncertain,
            });
        }
        // Tout autre code (200 pour une création, 204...) n'est pas celui du contrat.
        throw new VersionApiError('bad_response', {
            status,
            outcomeUncertain: uncertain,
        });
    } catch (error) {
        if (error instanceof VersionApiError) {
            throw error;
        }
        if (link.signal.aborted) {
            throw new VersionApiError(link.timedOut() ? 'timeout' : 'aborted', {
                outcomeUncertain: uncertain,
            });
        }
        throw new VersionApiError('network', { outcomeUncertain: uncertain });
    } finally {
        link.dispose();
    }
}
