import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({
    API_URL: 'http://api.test',
    USER_ID: 'user-provisoire',
}));
vi.mock('@/lib/env', () => mockEnv);

import {
    InscriptionReponseInvalideError,
    describeInscriptionApiError,
    inscrire,
} from '../auth-api';
import { ApiError } from '../http-client';

const values = {
    login: '  alice ',
    mot_de_passe: 'motdepasse-12',
    confirmation_mot_de_passe: 'motdepasse-12',
};

const response201 = {
    utilisateur: { id_utilisateur: 'u1', login: 'alice' },
    jeton_acces: 'jwt',
    jeton_acces_expire_le: '2030-01-01T00:15:00Z',
    refresh_token: 'refresh',
    refresh_token_expire_le: '2030-01-31T00:00:00Z',
};

const jsonResponse = (body: unknown, status: number) =>
    new Response(JSON.stringify(body), { status });

describe('auth-api', () => {
    const fetchMock = vi.fn();

    beforeEach(() => {
        localStorage.clear();
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('POST : login et mot de passe seulement, sans identification', async () => {
        localStorage.setItem('draftdb_user_id', 'user-navigateur');
        fetchMock.mockResolvedValue(jsonResponse(response201, 201));
        await inscrire(values);

        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('http://api.test/api/auth/inscription');
        expect(init.method).toBe('POST');
        expect(JSON.parse(init.body)).toEqual({
            login: 'alice',
            mot_de_passe: 'motdepasse-12',
        });
        expect(init.headers['Content-Type']).toBe('application/json');
        expect(init.headers).not.toHaveProperty('X-User-Id');
        expect(init.headers).not.toHaveProperty('Authorization');
        expect(init.signal).toBeInstanceOf(AbortSignal);
    });

    it('201 : utilisateur, jeton_acces et refresh_token deviennent la session', async () => {
        fetchMock.mockResolvedValue(jsonResponse(response201, 201));
        await expect(inscrire(values)).resolves.toEqual({
            compte: { id: 'u1', login: 'alice' },
            accessToken: 'jwt',
            refreshToken: 'refresh',
        });
    });

    it.each([
        {},
        { ...response201, jeton_acces: '' },
        { ...response201, refresh_token: undefined },
        { ...response201, utilisateur: undefined },
        {
            compte: { id_utilisateur: 'u1', login: 'alice' },
            access_token: 'jwt',
        },
        '<!doctype html>',
    ])('réponse inattendue %j : erreur dédiée', async (body) => {
        fetchMock.mockResolvedValue(jsonResponse(body, 201));
        await expect(inscrire(values)).rejects.toBeInstanceOf(
            InscriptionReponseInvalideError
        );
    });

    it.each([
        [0, 'network'],
        [404, 'unavailable'],
        [405, 'unavailable'],
        [409, 'validation'],
        [422, 'validation'],
        [500, 'unknown'],
    ])('statut %i : cas %s', (status, kind) => {
        const error = new ApiError({ status, message: 'x' });
        expect(describeInscriptionApiError(error).kind).toBe(kind);
    });

    it.each([
        ['Ce login est déjà pris', 'Ce login est déjà pris'],
        [
            [{ loc: ['body', 'login'], msg: 'Trop long', input: 'secret' }],
            'Trop long (login)',
        ],
    ])('422 : reprend le message du serveur', (detail, expected) => {
        const error = new ApiError({
            status: 422,
            message: 'x',
            details: { detail },
        });
        expect(describeInscriptionApiError(error).serverMessage).toBe(expected);
    });

    it('délai dépassé : traité comme une erreur réseau', async () => {
        fetchMock.mockRejectedValue(
            new DOMException('timeout', 'TimeoutError')
        );
        const error = await inscrire(values).catch((e: unknown) => e);
        expect(describeInscriptionApiError(error).kind).toBe('network');
    });
});
