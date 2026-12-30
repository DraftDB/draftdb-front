import { API_URL } from '@/lib/env';

/**
 * Requêtes HTTP sans session : erreurs, adresse, envoi et lecture. Les pages et
 * les API métier passent par `http-client.ts`, qui ajoute le jeton d'accès.
 */

export interface ApiErrorInit {
    status: number;
    code?: string;
    message: string;
    details?: unknown;
}

/** status 0 = erreur réseau (pas de réponse du serveur). */
export class ApiError extends Error {
    status: number;
    code?: string;
    details?: unknown;

    constructor({ status, code, message, details }: ApiErrorInit) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

/**
 * Vrai si le back n'a pas répondu : réseau coupé, ou proxy (nginx) qui répond à
 * sa place parce que le back est arrêté (502, 503) ou trop lent (504).
 */
export const isServeurIndisponible = (error: unknown): boolean =>
    error instanceof ApiError && [0, 502, 503, 504].includes(error.status);

export const baseUrl = (): string => (API_URL ?? '').trim().replace(/\/+$/, '');

/** Vrai si API_URL n'est pas vide, "/" compris. */
export const isApiConfigured = (): boolean => (API_URL ?? '').trim() !== '';

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Vrai si l'id a la forme d'un UUID, comme les id_projet du back. */
export const isUuid = (id: string | undefined | null): id is string =>
    typeof id === 'string' && UUID_PATTERN.test(id);

export interface ApiRequestOptions {
    method?: string;
    body?: unknown;
    query?: Record<string, string | number | boolean | undefined | null>;
    signal?: AbortSignal;
    /** La requête survit à la fermeture de la page (corps de 64 Kio au plus). */
    keepalive?: boolean;
}

export interface SendRequestOptions extends ApiRequestOptions {
    /** JWT d'accès, envoyé dans l'en-tête Authorization. */
    jeton?: string;
}

/** Seules routes où le navigateur envoie et reçoit des cookies. */
const AUTH_PREFIX = '/api/auth/';

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

const buildError = (status: number, payload: unknown): ApiError => {
    const fallback = `HTTP ${status}`;
    if (isRecord(payload)) {
        const { detail } = payload;
        if (typeof detail === 'string') {
            return new ApiError({
                status,
                message: detail,
                details: payload,
            });
        }
        // detail objet : le code est lu même sans message (ex. les 409
        // CONFIRMATION_REQUISE du back). details reste le corps complet, comme
        // dans les autres branches, pour getServerMessage et les appelants.
        if (
            isRecord(detail) &&
            (typeof detail.code === 'string' ||
                typeof detail.message === 'string')
        ) {
            return new ApiError({
                status,
                code: typeof detail.code === 'string' ? detail.code : undefined,
                message:
                    typeof detail.message === 'string'
                        ? detail.message
                        : fallback,
                details: payload,
            });
        }
        if (typeof payload.message === 'string') {
            return new ApiError({
                status,
                code:
                    typeof payload.code === 'string' ? payload.code : undefined,
                message: payload.message,
                details: payload,
            });
        }
    }
    return new ApiError({ status, message: fallback, details: payload });
};

export async function sendRequest<T>(
    path: string,
    {
        method = 'GET',
        body,
        query,
        signal,
        keepalive,
        jeton,
    }: SendRequestOptions = {}
): Promise<T> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query ?? {})) {
        if (value !== undefined && value !== null) {
            params.append(key, String(value));
        }
    }
    const qs = params.toString();
    const url = `${baseUrl()}${path.startsWith('/') ? '' : '/'}${path}${
        qs ? `?${qs}` : ''
    }`;

    const headers: Record<string, string> = {
        Accept: 'application/json',
        ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}),
    };
    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }

    let response: Response;
    try {
        response = await fetch(url, {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined,
            signal,
            keepalive,
            // Le refresh token est dans un cookie HttpOnly de /api/auth.
            credentials: path.startsWith(AUTH_PREFIX) ? 'same-origin' : 'omit',
        });
    } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') {
            throw e;
        }
        throw new ApiError({
            status: 0,
            message: e instanceof Error ? e.message : 'Network error',
            details: e,
        });
    }

    const text = await response.text().catch(() => '');
    let payload: unknown;
    if (text) {
        try {
            payload = JSON.parse(text);
        } catch {
            payload = text;
        }
    }

    if (!response.ok) {
        throw buildError(response.status, payload);
    }
    return payload as T;
}

/**
 * Motif du 409 « quelqu'un d'autre a la main » (RG-29), qui la nomme ;
 * undefined pour toute autre erreur.
 */
export const getMainDetenueMessage = (error: unknown): string | undefined =>
    error instanceof ApiError && error.code === 'MAIN_DETENUE'
        ? error.message
        : undefined;

/**
 * Message lisible renvoyé par le serveur : le detail texte, ou le premier
 * message pydantic suivi de son emplacement sans « body »
 * (ex. « Field required (fields.0.name) »). undefined si rien d'exploitable.
 */
export const getServerMessage = (error: unknown): string | undefined => {
    if (!(error instanceof ApiError) || !isRecord(error.details)) {
        return undefined;
    }
    const { detail } = error.details;
    if (typeof detail === 'string') {
        return detail || undefined;
    }
    if (Array.isArray(detail)) {
        const first = detail.find(
            (d): d is Record<string, unknown> =>
                isRecord(d) && typeof d.msg === 'string'
        );
        if (first) {
            const loc = Array.isArray(first.loc)
                ? first.loc.filter((p) => p !== 'body').join('.')
                : '';
            return loc ? `${first.msg} (${loc})` : String(first.msg);
        }
    }
    return undefined;
};
