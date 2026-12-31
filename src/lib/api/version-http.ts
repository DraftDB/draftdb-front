import {
    SessionIndisponibleError,
    executerAvecSession,
} from '@/lib/auth/auth-service';
import { isForbiddenCodePoint } from '@/lib/domain/version-rules';

/**
 * Transport commun des routes `/api/projets/{id_projet}/versions` (CU 3.1 :
 * création, CU 3.2 : liste et consultation) et `…/scripts` (CU 3.6 et 3.7).
 *
 * Mesures de sécurité (voir aussi les tests) :
 * - l'identifiant de projet (et de version) doit être un UUID, puis il est
 *   encodé dans l'URL ;
 * - l'adresse de l'API doit rester sur la même origine (le JWT d'accès n'est
 *   jamais envoyé à un autre site) ;
 * - sans session ouverte, rien n'est envoyé ;
 * - ni cookies, ni redirections, ni cache ; pas de référent ;
 * - délai maximal, annulation possible ; une seule relance, et seulement après
 *   un 401 (le serveur n'a alors rien fait) et un nouveau jeton ;
 * - la réponse est limitée en taille ;
 * - les messages du serveur sont nettoyés avant affichage.
 */

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_ERROR_BYTES = 8 * 1024;
const MAX_MESSAGE_LENGTH = 200;
const MAX_ALERT_LENGTH = 1000;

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

/** Perte, avertissement ou erreur du schéma. Codes : liste ouverte. */
export interface ServerAlert {
    code: string;
    /** Déjà nettoyé. À afficher comme du texte seulement. */
    message: string;
    elementId: string | null;
}

interface VersionApiErrorOptions {
    status?: number;
    detail?: string;
    code?: string;
    alerts?: ServerAlert[];
    /** Vrai quand une création est partie : la version a peut-être été créée. */
    outcomeUncertain?: boolean;
}

export class VersionApiError extends Error {
    readonly kind: VersionApiErrorKind;
    readonly status: number | null;
    /** Message du serveur, déjà nettoyé. À afficher comme du texte seulement. */
    readonly detail: string | null;
    /** Code métier du serveur (`detail.code`). */
    readonly code: string | null;
    /** `pertes` ou `erreurs` jointes au refus. */
    readonly alerts: ServerAlert[];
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
        this.code = options.code ?? null;
        this.alerts = options.alerts ?? [];
        this.outcomeUncertain = options.outcomeUncertain ?? false;
    }
}

export interface VersionRequestOptions {
    signal?: AbortSignal;
    timeoutMs?: number;
    /** Pour les tests. */
    fetchImpl?: typeof fetch;
    baseUrl?: string;
    currentOrigin?: string;
}

export function isUuid(value: unknown): value is string {
    return typeof value === 'string' && UUID_PATTERN.test(value);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readApiUrl(): string {
    const env = import.meta.env as Record<string, unknown> | undefined;
    const value = env?.['VITE_API_URL'];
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
 * absolue n'est acceptée que sur l'origine de la page : sinon le jeton de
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

/** Valide une liste d'alertes. Renvoie `null` si l'une d'elles est illisible. */
export function parseAlerts(value: unknown): ServerAlert[] | null {
    if (!Array.isArray(value)) {
        return null;
    }
    const alerts: ServerAlert[] = [];
    for (const item of value) {
        const message = isRecord(item)
            ? sanitizeServerMessage(item['message'], MAX_ALERT_LENGTH)
            : null;
        if (
            !isRecord(item) ||
            message === null ||
            typeof item['code'] !== 'string'
        ) {
            return null;
        }
        const elementId = item['id_element'];
        alerts.push({
            code: item['code'],
            message,
            elementId: typeof elementId === 'string' ? elementId : null,
        });
    }
    return alerts;
}

type ErrorBody = Pick<VersionApiErrorOptions, 'detail' | 'code' | 'alerts'>;

function parseErrorBody(text: string): ErrorBody {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        return {};
    }
    if (!isRecord(data)) {
        return {};
    }
    const detail = data['detail'];
    if (typeof detail === 'string') {
        return { detail: sanitizeServerMessage(detail) ?? undefined };
    }
    if (Array.isArray(detail) && isRecord(detail[0])) {
        return { detail: sanitizeServerMessage(detail[0]['msg']) ?? undefined };
    }
    if (isRecord(detail)) {
        const code = detail['code'];
        const rawAlerts = detail['pertes'] ?? detail['erreurs'];
        const alerts =
            rawAlerts === undefined ? undefined : parseAlerts(rawAlerts);
        if (alerts === null) {
            // Une perte illisible ne doit jamais être passée sous silence.
            throw new VersionApiError('bad_response');
        }
        return {
            detail: sanitizeServerMessage(detail['message']) ?? undefined,
            code:
                typeof code === 'string' && /^[A-Z_]{1,50}$/.test(code)
                    ? code
                    : undefined,
            alerts,
        };
    }
    return {};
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
     * les routes de versions. `scripts/…` : génération d'un script SQL.
     */
    route?: 'versions' | 'project' | 'scripts/creation' | 'scripts/migration';
    /** Sous-route d'une version (POST, avec `versionId`). */
    action?: 'soumission' | 'decision';
    /** Corps JSON déjà sérialisé (POST seulement). */
    body?: string;
    /** 201 pour une création, 200 pour une lecture. */
    expectedStatus: 200 | 201;
    maxSuccessBytes: number;
    /** Taille maximale d'un refus : 8 ko, plus s'il porte une liste. */
    maxErrorBytes?: number;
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
        options.baseUrl ?? readApiUrl(),
        options.currentOrigin ?? globalThis.location?.origin
    );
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
    if (
        request.action !== undefined &&
        (request.method !== 'POST' || request.versionId === undefined)
    ) {
        throw new VersionApiError('config');
    }
    const actionPart = request.action === undefined ? '' : `/${request.action}`;
    const isScript = request.route?.startsWith('scripts/') ?? false;
    if (
        isScript &&
        (request.method !== 'POST' || request.versionId !== undefined)
    ) {
        throw new VersionApiError('config');
    }
    const url =
        request.route === 'project'
            ? projectUrl
            : isScript
              ? `${projectUrl}/${request.route}`
              : `${projectUrl}/versions${versionPart}${actionPart}`;

    // 2. Envoi au nom du compte connecté, relancé une fois après un 401.
    try {
        return await executerAvecSession((jeton) =>
            sendOnce(request, options, url, jeton)
        );
    } catch (error) {
        if (error instanceof SessionIndisponibleError) {
            // Rien n'a été fait par le serveur : le résultat n'est pas incertain.
            throw new VersionApiError(
                error.cas === 'injoignable' ? 'network' : 'unauthorized'
            );
        }
        throw error;
    }
}

async function sendOnce(
    request: VersionRequest,
    options: VersionRequestOptions,
    url: string,
    jeton: string
): Promise<string> {
    const doFetch = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    const uncertain = request.method === 'POST';
    const headers: Record<string, string> = {
        Accept: 'application/json',
        Authorization: `Bearer ${jeton}`,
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

        // Réponse du serveur.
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
            let body: ErrorBody = {};
            if (isJson(response)) {
                let text = '';
                try {
                    text = await readBodyCapped(
                        response,
                        request.maxErrorBytes ?? MAX_ERROR_BYTES,
                        false
                    );
                } catch {
                    // Refus illisible : seul le code HTTP est connu.
                }
                body = parseErrorBody(text);
            } else {
                await response.body?.cancel().catch(() => undefined);
            }
            throw new VersionApiError('invalid', { status, ...body });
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
