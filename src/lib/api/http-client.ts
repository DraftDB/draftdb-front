import {
    SessionIndisponibleError,
    executerAvecSession,
} from '@/lib/auth/auth-service';
import { ApiError, sendRequest } from './http-core';
import type { ApiRequestOptions } from './http-core';

export {
    ApiError,
    getServerMessage,
    isApiConfigured,
    isUuid,
} from './http-core';
export type { ApiErrorInit, ApiRequestOptions } from './http-core';

/**
 * Requête au nom du compte connecté. Sur un 401, le jeton est rafraîchi puis la
 * requête relancée une seule fois (voir `auth-service.ts`).
 */
export async function apiRequest<T>(
    path: string,
    options: ApiRequestOptions = {}
): Promise<T> {
    try {
        return await executerAvecSession((jeton) =>
            sendRequest<T>(path, { ...options, jeton })
        );
    } catch (error) {
        if (error instanceof SessionIndisponibleError) {
            // Serveur injoignable pendant le rafraîchissement : même cas qu'une
            // erreur réseau. Pas de session : même cas qu'un 401.
            throw new ApiError({
                status: error.cas === 'injoignable' ? 0 : 401,
                message: error.message,
            });
        }
        throw error;
    }
}
