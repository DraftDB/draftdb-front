import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({
    API_URL: '',
}));

vi.mock('@/lib/env', () => mockEnv);

import { JETON, sessionDeTest } from '@/test/session';
import { setAuthSession } from '@/lib/auth/auth-session';
import { ApiError } from '../http-client';
import {
    describeCoherenceApiError,
    getCoherence,
    getCoherenceApiErrorKind,
    parseCoherenceResponse,
} from '../coherence-api';

const jsonResponse = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status });

const rejection = (promise: Promise<unknown>): Promise<ApiError> =>
    promise.then(
        () => {
            throw new Error('La promesse aurait dû être rejetée');
        },
        (e: unknown) => e as ApiError
    );

describe('getCoherence', () => {
    const fetchMock = vi.fn();

    beforeEach(() => {
        mockEnv.API_URL = 'http://api.test';
        setAuthSession(sessionDeTest());
        localStorage.clear();
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('envoie un GET sur /api/projets/{id}/coherence avec le jeton, sans corps', async () => {
        fetchMock.mockResolvedValue(
            jsonResponse({
                numero_sequence: 3,
                erreurs: [],
                avertissements: [],
            })
        );

        await getCoherence('diag-1');

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('http://api.test/api/projets/diag-1/coherence');
        expect(init.method).toBe('GET');
        expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
        expect(init.body).toBeUndefined();
    });

    it("encode l'identifiant du projet dans l'URL", async () => {
        fetchMock.mockResolvedValue(jsonResponse({}));
        await getCoherence('a/b c');
        expect(fetchMock.mock.calls[0][0]).toBe(
            'http://api.test/api/projets/a%2Fb%20c/coherence'
        );
    });

    it('renvoie le corps de la réponse tel quel', async () => {
        const body = {
            numero_sequence: 7,
            erreurs: [
                { code: 'NOM_EN_DOUBLE', message: 'm', id_element: 't1' },
            ],
            avertissements: [],
        };
        fetchMock.mockResolvedValue(jsonResponse(body));
        await expect(getCoherence('diag-1')).resolves.toEqual(body);
    });

    it.each([[401], [403], [500]])(
        'un %i devient une ApiError',
        async (status) => {
            fetchMock.mockResolvedValue(
                jsonResponse({ detail: 'Refus' }, status)
            );
            const error = await rejection(getCoherence('diag-1'));
            expect(error).toBeInstanceOf(ApiError);
            expect(error.status).toBe(status);
        }
    );

    it('un réseau coupé donne une ApiError de statut 0', async () => {
        fetchMock.mockRejectedValue(new TypeError('offline'));
        const error = await rejection(getCoherence('diag-1'));
        expect(error.status).toBe(0);
    });
});

describe('parseCoherenceResponse', () => {
    it('lit une réponse complète', () => {
        expect(
            parseCoherenceResponse({
                numero_sequence: 4,
                erreurs: [
                    {
                        code: 'TYPE_INCOMPATIBLE',
                        message: 'e',
                        id_element: 'r1',
                    },
                ],
                avertissements: [
                    { code: 'NOM_RESERVE', message: 'w', id_element: 't1' },
                ],
            })
        ).toEqual({
            numero_sequence: 4,
            erreurs: [
                { code: 'TYPE_INCOMPATIBLE', message: 'e', id_element: 'r1' },
            ],
            avertissements: [
                { code: 'NOM_RESERVE', message: 'w', id_element: 't1' },
            ],
        });
    });

    it('des listes vides sont « aucun problème », pas une erreur', () => {
        expect(
            parseCoherenceResponse({
                numero_sequence: 1,
                erreurs: [],
                avertissements: [],
            })
        ).toEqual({ numero_sequence: 1, erreurs: [], avertissements: [] });
    });

    it('une liste absente devient une liste vide si l’autre est présente', () => {
        expect(
            parseCoherenceResponse({ numero_sequence: 1, erreurs: [] })
        ).toEqual({ numero_sequence: 1, erreurs: [], avertissements: [] });
    });

    it.each([
        [null],
        [undefined],
        ['texte'],
        [42],
        [[]],
        [{}],
        [{ numero_sequence: 3 }],
    ])(
        'une réponse inattendue (%j) renvoie null : à ne pas prendre pour « aucun problème »',
        (raw) => {
            expect(parseCoherenceResponse(raw)).toBeNull();
        }
    );

    it('écarte une alerte sans code ou sans message', () => {
        const parsed = parseCoherenceResponse({
            erreurs: [
                { code: 'A', message: 'ok' },
                { message: 'sans code' },
                { code: 'B' },
                null,
                'texte',
                { code: 1, message: 'code numérique' },
            ],
            avertissements: [],
        });
        expect(parsed?.erreurs).toEqual([{ code: 'A', message: 'ok' }]);
    });

    it("n'invente pas d'identifiant d'élément absent ou illisible", () => {
        const parsed = parseCoherenceResponse({
            erreurs: [
                { code: 'A', message: 'a' },
                { code: 'B', message: 'b', id_element: null },
                { code: 'C', message: 'c', id_element: 12 },
                { code: 'D', message: 'd', id_element: 'x' },
            ],
        });
        expect(parsed?.erreurs).toEqual([
            { code: 'A', message: 'a' },
            { code: 'B', message: 'b' },
            { code: 'C', message: 'c' },
            { code: 'D', message: 'd', id_element: 'x' },
        ]);
    });

    it('garde les codes inconnus du front (le serveur peut en ajouter)', () => {
        const parsed = parseCoherenceResponse({
            erreurs: [],
            avertissements: [{ code: 'COLONNE_ORPHELINE', message: 'm' }],
        });
        expect(parsed?.avertissements[0].code).toBe('COLONNE_ORPHELINE');
    });

    it('un numéro de séquence absent ou illisible devient undefined', () => {
        expect(
            parseCoherenceResponse({ erreurs: [] })?.numero_sequence
        ).toBeUndefined();
        expect(
            parseCoherenceResponse({ erreurs: [], numero_sequence: '3' })
                ?.numero_sequence
        ).toBeUndefined();
    });
});

describe('getCoherenceApiErrorKind', () => {
    const error = (status: number) =>
        new ApiError({ status, message: `HTTP ${status}` });

    it.each([
        [0, 'network'],
        [401, 'unauthenticated'],
        [403, 'forbidden'],
        [500, 'unknown'],
        [422, 'unknown'],
        [404, 'unknown'],
    ] as const)('statut %i : %s', (status, kind) => {
        expect(getCoherenceApiErrorKind(error(status))).toBe(kind);
    });

    it('une erreur qui n’est pas une ApiError est inconnue', () => {
        expect(getCoherenceApiErrorKind(new Error('x'))).toBe('unknown');
        expect(getCoherenceApiErrorKind(undefined)).toBe('unknown');
    });
});

describe('describeCoherenceApiError', () => {
    it('donne les clés de traduction du CU 2.5', () => {
        expect(
            describeCoherenceApiError(
                new ApiError({ status: 403, message: 'HTTP 403' })
            )
        ).toEqual({
            kind: 'forbidden',
            titleKey: 'api_errors.coherence.title',
            descriptionKey: 'api_errors.coherence.forbidden',
        });
    });

    it('une erreur quelconque donne la clé « unknown »', () => {
        expect(describeCoherenceApiError(new Error('x')).descriptionKey).toBe(
            'api_errors.coherence.unknown'
        );
    });
});
