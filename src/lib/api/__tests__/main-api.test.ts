import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/env', () => ({ API_URL: '/' }));

import { JETON, sessionDeTest } from '@/test/session';
import { setAuthSession } from '@/lib/auth/auth-session';
import {
    accepterDemande,
    annulerDemande,
    demanderMain,
    descriptionErreurMain,
    libererMain,
    refuserDemande,
} from '../main-api';
import { ApiError } from '../http-client';
import {
    describeImportApiError,
    isImportConfirmationRequired,
} from '../import-api';
import {
    describeRelationApiError,
    describeRelationDeleteApiError,
    describeRelationUpdateApiError,
} from '../relations-api';
import { describeTableApiError } from '../tables-api';

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => new Response('{}'));
    vi.stubGlobal('fetch', fetchMock);
    setAuthSession(sessionDeTest());
});
afterEach(() => vi.unstubAllGlobals());

describe('prise de main : routes', () => {
    it.each([
        ['demander', () => demanderMain('p/1'), 'POST', '/demandes'],
        ['annuler', () => annulerDemande('p/1'), 'DELETE', '/demandes/moi'],
        [
            'accepter',
            () => accepterDemande('p/1', 'd/1'),
            'POST',
            '/demandes/d%2F1/acceptation',
        ],
        [
            'refuser',
            () => refuserDemande('p/1', 'd/1'),
            'POST',
            '/demandes/d%2F1/refus',
        ],
        ['rendre ou retirer', () => libererMain('p/1'), 'DELETE', ''],
    ])('%s', async (_cas, appel, methode, fin) => {
        await appel();
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe(`/api/projets/p%2F1/main${fin}`);
        expect(init).toMatchObject({
            method: methode,
            headers: { Authorization: `Bearer ${JETON}` },
        });
        expect(init?.body).toBeUndefined();
    });
});

const refus = (status: number, code?: string) =>
    new ApiError({ status, code, message: 'motif' });

describe('prise de main : erreurs', () => {
    it.each([
        [0, undefined, 'network'],
        [503, undefined, 'network'],
        [401, undefined, 'unauthenticated'],
        [403, undefined, 'forbidden'],
        // Quelqu'un a répondu avant : l'état affiché suit déjà.
        [409, 'DEMANDE_TRAITEE', 'deja_change'],
        [409, 'MAIN_LIBRE', 'deja_change'],
        [404, 'DEMANDE_INTROUVABLE', 'deja_change'],
        [404, undefined, 'unknown'],
        [500, undefined, 'unknown'],
    ])('%i %s : %s', (status, code, cas) => {
        expect(descriptionErreurMain(refus(status, code))).toBe(
            `prise_de_main.erreurs.${cas}`
        );
    });
});

describe('écriture refusée : quelqu’un d’autre a la main', () => {
    const error = new ApiError({
        status: 409,
        code: 'MAIN_DETENUE',
        message: 'zoe a la main.',
        details: { detail: { code: 'MAIN_DETENUE' } },
    });

    it('l’import ne propose pas de confirmer un remplacement', () => {
        expect(isImportConfirmationRequired(error)).toBe(false);
        expect(describeImportApiError(error)).toMatchObject({
            descriptionKey: 'api_errors.import.main_detenue',
        });
    });

    it.each([
        ['table', () => describeTableApiError(error, 'update')],
        ['ajout de relation', () => describeRelationApiError(error)],
        ['relation modifiée', () => describeRelationUpdateApiError(error)],
        ['relation supprimée', () => describeRelationDeleteApiError(error)],
    ])('%s : le message dit qui a la main', (_cas, decrire) => {
        expect(decrire().serverMessage).toBe('zoe a la main.');
    });
});
