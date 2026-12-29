import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({
    API_URL: '',
}));

vi.mock('@/lib/env', () => mockEnv);

import { JETON, sessionDeTest } from '@/test/session';
import { setAuthSession } from '@/lib/auth/auth-session';
import {
    describeInvitationApiError,
    inviterParticipant,
    validateInvitation,
} from '../participants-api';

const PROJET = '3f2b8c1e-0000-4000-8000-000000000001';

const form = { login: 'bob', estConcepteur: true, estRelecteur: false };

const fetchMock = vi.fn<typeof fetch>();

const repond = (status: number, body?: unknown) =>
    fetchMock.mockImplementation(
        async () =>
            new Response(body === undefined ? null : JSON.stringify(body), {
                status,
            })
    );

const metier = (code: string) => ({
    detail: { code, message: `motif ${code}` },
});

const erreur = async () =>
    describeInvitationApiError(
        await inviterParticipant(PROJET, form).then(
            () => {
                throw new Error('La promesse aurait dû être rejetée');
            },
            (e: unknown) => e
        )
    );

beforeEach(() => {
    mockEnv.API_URL = '/';
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    setAuthSession(sessionDeTest());
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('validateInvitation', () => {
    it('refuse un login vide ou fait d’espaces', () => {
        for (const login of ['', '   ']) {
            expect(validateInvitation({ ...form, login })).toEqual({
                login: 'required',
            });
        }
    });

    it('accepte 50 caractères, sans compter les espaces de bord, et refuse 51', () => {
        expect(
            validateInvitation({ ...form, login: `  ${'a'.repeat(50)}  ` })
        ).toEqual({});
        expect(validateInvitation({ ...form, login: 'a'.repeat(51) })).toEqual({
            login: 'too_long',
        });
    });

    it('exige au moins un rôle (RG-06)', () => {
        expect(validateInvitation({ ...form, estConcepteur: false })).toEqual({
            roles: 'required',
        });
        expect(
            validateInvitation({
                login: 'bob',
                estConcepteur: false,
                estRelecteur: true,
            })
        ).toEqual({});
    });

    it('signale les deux manques à la fois', () => {
        expect(
            validateInvitation({
                login: '',
                estConcepteur: false,
                estRelecteur: false,
            })
        ).toEqual({ login: 'required', roles: 'required' });
    });
});

describe('inviterParticipant', () => {
    it('envoie le POST avec le JWT et le corps exact, sans X-User-Id', async () => {
        repond(201, {});

        await inviterParticipant(PROJET, {
            login: '  Bob  ',
            estConcepteur: false,
            estRelecteur: true,
        });

        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe(`/api/projets/${PROJET}/participants`);
        expect(init?.method).toBe('POST');
        expect(JSON.parse(String(init?.body))).toEqual({
            login: 'Bob',
            est_concepteur: false,
            est_relecteur: true,
        });
        const headers = new Headers(init?.headers);
        expect(headers.get('Authorization')).toBe(`Bearer ${JETON}`);
        expect(headers.has('X-User-Id')).toBe(false);
        expect(init?.signal).toBeInstanceOf(AbortSignal);
    });

    it('encode l’id du projet dans le chemin', async () => {
        repond(201, {});

        await inviterParticipant('a/../b', form);

        expect(fetchMock.mock.calls[0][0]).toBe(
            '/api/projets/a%2F..%2Fb/participants'
        );
    });

    it.each([
        ['vide', undefined],
        ['inattendu', { autre: 1 }],
    ])('accepte un 201 au corps %s : il n’est pas lu', async (_nom, body) => {
        repond(201, body);

        await expect(inviterParticipant(PROJET, form)).resolves.toBeUndefined();
    });
});

describe('describeInvitationApiError', () => {
    it.each([
        [403, { detail: 'Interdit' }, 'forbidden', 'general'],
        [404, metier('UTILISATEUR_INCONNU'), 'utilisateur_inconnu', 'login'],
        [404, { detail: 'Not Found' }, 'not_found', 'general'],
        [409, metier('DEJA_PARTICIPANT'), 'deja_participant', 'login'],
        [422, metier('AUCUN_ROLE'), 'aucun_role', 'roles'],
        [500, undefined, 'unknown', 'general'],
        [502, undefined, 'network', 'general'],
        [503, undefined, 'network', 'general'],
        [504, undefined, 'network', 'general'],
    ])('%i → %s (%#)', async (status, body, kind, champ) => {
        repond(status, body);

        expect(await erreur()).toEqual({
            kind,
            champ,
            descriptionKey: `invite_participant_dialog.errors.${kind}`,
            serverMessage: undefined,
        });
    });

    it('401 sans rafraîchissement possible : session expirée', async () => {
        // Le POST et le rafraîchissement sont refusés.
        repond(401, { detail: 'Jeton refusé' });

        expect((await erreur()).kind).toBe('unauthenticated');
    });

    it.each([
        [
            'liste Pydantic',
            { detail: [{ loc: ['body', 'login'], msg: 'Trop long' }] },
            'Trop long (login)',
        ],
        ['texte', { detail: 'Valeur refusée' }, 'Valeur refusée'],
        ['code inconnu', metier('AUTRE'), 'motif AUTRE'],
    ])('422 (%s) : garde le motif du serveur', async (_nom, body, motif) => {
        repond(422, body);

        const description = await erreur();
        expect(description.kind).toBe('validation');
        expect(description.serverMessage).toBe(motif);
    });

    it('réseau coupé', async () => {
        fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

        expect((await erreur()).kind).toBe('network');
    });

    it('délai de 15 s dépassé : même cas que le réseau', async () => {
        const delai = new AbortController();
        const timeout = vi
            .spyOn(AbortSignal, 'timeout')
            .mockReturnValue(delai.signal);
        fetchMock.mockImplementation(
            (_url, init) =>
                new Promise((_resolve, reject) => {
                    init?.signal?.addEventListener('abort', () =>
                        reject(new DOMException('Délai', 'TimeoutError'))
                    );
                    delai.abort();
                })
        );

        expect((await erreur()).kind).toBe('network');
        expect(timeout).toHaveBeenCalledWith(15_000);
    });
});
