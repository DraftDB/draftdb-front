import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({ API_URL: '/' }));
vi.mock('@/lib/env', () => mockEnv);

import { JETON, reponseConnexion } from '@/test/session';
import {
    AuthReponseInvalideError,
    changerMotDePasse,
    describeAuthApiError,
    inscrire,
    rafraichir,
    seConnecter,
    seDeconnecter,
} from '../auth-api';
import { ApiError } from '../http-core';

const values = {
    login: '  alice ',
    mot_de_passe: 'motdepasse-12',
    confirmation_mot_de_passe: 'motdepasse-12',
};
const connexion = reponseConnexion();

const jsonResponse = (body: unknown, status: number) =>
    new Response(JSON.stringify(body), { status });

const echec = (promise: Promise<unknown>) => promise.catch((e: unknown) => e);

describe('auth-api', () => {
    const fetchMock = vi.fn();

    beforeEach(() => {
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it.each([
        ['inscrire', () => inscrire(values), 'inscription', 201],
        ['seConnecter', () => seConnecter(values), 'connexion', 200],
    ])(
        '%s : login et mot de passe seulement, sans jeton',
        async (_nom, appeler, route, status) => {
            fetchMock.mockResolvedValue(jsonResponse(connexion, status));
            await expect(appeler()).resolves.toEqual({
                compte: { id: 'u1', login: 'alice' },
                accessToken: JETON,
                expiresAt: Date.UTC(2030, 0, 1),
            });

            expect(fetchMock).toHaveBeenCalledTimes(1);
            const [url, init] = fetchMock.mock.calls[0];
            expect(url).toBe(`/api/auth/${route}`);
            expect(init.method).toBe('POST');
            expect(JSON.parse(init.body)).toEqual({
                login: 'alice',
                mot_de_passe: 'motdepasse-12',
            });
            expect(init.headers['Content-Type']).toBe('application/json');
            expect(init.headers).not.toHaveProperty('Authorization');
            expect(init.credentials).toBe('same-origin');
            expect(init.signal).toBeInstanceOf(AbortSignal);
        }
    );

    it.each([
        ['rafraichir', () => rafraichir(), 'rafraichir'],
        ['seDeconnecter', () => seDeconnecter(), 'deconnexion'],
    ])('%s : le cookie seul, aucun corps', async (_nom, appeler, route) => {
        fetchMock.mockResolvedValue(jsonResponse(connexion, 200));
        await appeler();
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe(`/api/auth/${route}`);
        expect(init.method).toBe('POST');
        expect(init.body).toBeUndefined();
        expect(init.credentials).toBe('same-origin');
        expect(init.headers).not.toHaveProperty('Authorization');
    });

    it('changerMotDePasse : PUT avec le jeton, sans la confirmation', async () => {
        fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
        const changement = {
            mot_de_passe_actuel: ' ancien ',
            nouveau_mot_de_passe: ' nouveau-mot-1 ',
            confirmation_mot_de_passe: ' nouveau-mot-1 ',
        };
        await changerMotDePasse(changement, JETON);
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('/api/auth/mot-de-passe');
        expect(init.method).toBe('PUT');
        expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
        // Les espaces font partie du mot de passe.
        expect(JSON.parse(init.body)).toEqual({
            mot_de_passe_actuel: ' ancien ',
            nouveau_mot_de_passe: ' nouveau-mot-1 ',
        });
    });

    it.each([
        {},
        { ...connexion, jeton_acces: '' },
        { ...connexion, jeton_acces: 'jeton\r\nX-Admin: 1' },
        { ...connexion, jeton_acces_expire_le: 'demain' },
        { ...connexion, utilisateur: undefined },
        {
            compte: { id_utilisateur: 'u1', login: 'alice' },
            access_token: 'jwt',
        },
        '<!doctype html>',
    ])('réponse inattendue %j : erreur dédiée', async (body) => {
        fetchMock.mockResolvedValue(jsonResponse(body, 201));
        const error = await echec(inscrire(values));
        expect(error).toBeInstanceOf(AuthReponseInvalideError);
        expect(describeAuthApiError('inscription', error).kind).toBe(
            'invalid_response'
        );
    });

    it.each([
        ['inscription', 0, 'network'],
        ['inscription', 404, 'unavailable'],
        ['inscription', 405, 'unavailable'],
        ['inscription', 409, 'validation'],
        ['inscription', 422, 'validation'],
        ['inscription', 500, 'unknown'],
        ['connexion', 401, 'identifiants'],
        ['connexion', 422, 'validation'],
        ['connexion', 502, 'network'],
        ['connexion', 503, 'network'],
        ['connexion', 504, 'network'],
        ['mot_de_passe', 401, 'unknown'],
        ['mot_de_passe', 422, 'validation'],
    ] as const)('%s, statut %i : cas %s', (operation, status, kind) => {
        const error = new ApiError({ status, message: 'x' });
        expect(describeAuthApiError(operation, error)).toMatchObject({
            kind,
            titleKey: `api_errors.${operation}.title`,
            descriptionKey: `api_errors.${operation}.${kind}`,
        });
    });

    it('422 MOT_DE_PASSE_ACTUEL_FAUX : cas dédié', async () => {
        const detail = { code: 'MOT_DE_PASSE_ACTUEL_FAUX', message: 'Faux.' };
        fetchMock.mockResolvedValue(jsonResponse({ detail }, 422));
        const error = await echec(
            changerMotDePasse(
                { mot_de_passe_actuel: 'a', nouveau_mot_de_passe: 'b' },
                JETON
            )
        );
        expect(describeAuthApiError('mot_de_passe', error).kind).toBe(
            'actuel_faux'
        );
    });

    it.each([
        ['connexion', () => seConnecter(values)],
        ['inscription', () => inscrire(values)],
    ] as const)(
        '%s, 429 de nginx : trop de requêtes, pas un compte bloqué',
        async (operation, appeler) => {
            const detail = { code: 'TROP_DE_REQUETES', message: 'x' };
            fetchMock.mockResolvedValue(jsonResponse({ detail }, 429));
            const error = await echec(appeler());
            expect(describeAuthApiError(operation, error)).toMatchObject({
                kind: 'trop_de_requetes',
                descriptionKey: 'api_errors.trop_de_requetes',
                bloqueJusquAu: undefined,
            });
        }
    );

    it.each([
        [
            '2030-01-01T10:05:00Z',
            new Date('2030-01-01T10:05:00Z'),
            'api_errors.compte_bloque.jusqu_a',
        ],
        ['n’importe quoi', undefined, 'api_errors.compte_bloque.sans_heure'],
        [undefined, undefined, 'api_errors.compte_bloque.sans_heure'],
    ])(
        '429 COMPTE_BLOQUE jusqu’à %s',
        async (bloque_jusqu_au, date, descriptionKey) => {
            const detail = {
                code: 'COMPTE_BLOQUE',
                message: 'Compte bloqué.',
                bloque_jusqu_au,
            };
            fetchMock.mockResolvedValue(jsonResponse({ detail }, 429));
            const error = await echec(seConnecter(values));
            expect(describeAuthApiError('connexion', error)).toMatchObject({
                kind: 'bloque',
                bloqueJusquAu: date,
                descriptionKey,
            });
        }
    );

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
        expect(describeAuthApiError('inscription', error).serverMessage).toBe(
            expected
        );
    });

    it('délai dépassé : traité comme une erreur réseau', async () => {
        fetchMock.mockRejectedValue(
            new DOMException('timeout', 'TimeoutError')
        );
        const error = await inscrire(values).catch((e: unknown) => e);
        expect(describeAuthApiError('inscription', error).kind).toBe('network');
    });
});
