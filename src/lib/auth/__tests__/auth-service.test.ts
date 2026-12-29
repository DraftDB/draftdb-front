import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({ API_URL: '/' }));
vi.mock('@/lib/env', () => mockEnv);

import { ApiError, apiRequest } from '@/lib/api/http-client';
import { requestVersionApi } from '@/lib/api/version-http';
import { reponseConnexion, sessionDeTest } from '@/test/session';
import {
    clearAuthSession,
    getAuthSession,
    getAuthState,
    resetAuthSession,
    setAuthSession,
} from '../auth-session';
import {
    changerMotDePasse,
    connecter,
    creerCompte,
    deconnecter,
    rafraichirSession,
} from '../auth-service';

const PROJET = '00000000-0000-0000-0000-0000000000a1';
const REFUS = { detail: 'Non authentifié' };

const json = (body: unknown, status = 200) =>
    new Response(status === 204 ? null : JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
    });

/** Réponse que le test libère quand il veut. */
const differee = () => {
    let resolve: (r: Response) => void = () => {};
    let reject: (e: unknown) => void = () => {};
    const promise = new Promise<Response>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
};

/**
 * Faux serveur : les routes métier n'acceptent que `jetonValide`, et
 * `rafraichir` donne la réponse choisie par le test.
 */
const serveur = {
    jetonValide: 'neuf',
    rafraichir: async (): Promise<Response> => json(reponseConnexion('neuf')),
    deconnexion: async (): Promise<Response> => json(null, 204),
    connexion: async (): Promise<Response> => json(reponseConnexion('login')),
};
const initial = { ...serveur };

const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
    const route = String(url);
    if (route === '/api/auth/rafraichir') return serveur.rafraichir();
    if (route === '/api/auth/deconnexion') return serveur.deconnexion();
    if (route === '/api/auth/connexion') return serveur.connexion();
    if (route === '/api/auth/inscription') {
        return json(reponseConnexion('inscrit'), 201);
    }
    const { Authorization } = init.headers as Record<string, string>;
    return Authorization === `Bearer ${serveur.jetonValide}`
        ? json({ ok: true })
        : json(REFUS, 401);
});

const appels = (route: string) =>
    fetchMock.mock.calls.filter(([url]) => url === route);
const attendreAppel = (route: string, nb = 1) =>
    vi.waitFor(() => expect(appels(route)).toHaveLength(nb));

const echec = (promise: Promise<unknown>): Promise<ApiError> =>
    promise.then(
        () => {
            throw new Error('La promesse aurait dû être rejetée');
        },
        (e: unknown) => e as ApiError
    );

const RAFRAICHIR = '/api/auth/rafraichir';

beforeEach(() => {
    Object.assign(serveur, initial);
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
    localStorage.clear();
    resetAuthSession();
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('rafraichirSession', () => {
    it('au chargement : le cookie rend la session, le jeton n’est écrit nulle part', async () => {
        await expect(rafraichirSession()).resolves.toBe('ok');
        expect(getAuthSession()).toEqual({
            compte: { id: 'u1', login: 'alice' },
            accessToken: 'neuf',
            expiresAt: Date.UTC(2030, 0, 1),
        });
        expect(
            JSON.stringify([{ ...localStorage }, { ...sessionStorage }])
        ).not.toContain('neuf');
        expect(document.cookie).toBe('');
    });

    it('appels simultanés : une seule requête, même résultat', async () => {
        const resultats = await Promise.all([
            rafraichirSession(),
            rafraichirSession(),
            rafraichirSession(),
        ]);
        expect(resultats).toEqual(['ok', 'ok', 'ok']);
        expect(appels(RAFRAICHIR)).toHaveLength(1);
    });

    it('401 au chargement : déconnecté, sans parler d’expiration', async () => {
        serveur.rafraichir = async () => json(REFUS, 401);
        await expect(rafraichirSession()).resolves.toBe('refuse');
        expect(getAuthState()).toEqual({
            statut: 'deconnecte',
            motif: 'absente',
        });
    });

    it.each([
        [
            'réseau coupé',
            async () => {
                throw new TypeError('Failed to fetch');
            },
        ],
        ['500', async () => json({}, 500)],
        ['503 de nginx', async () => json({ detail: 'x' }, 503)],
        ['504 de nginx', async () => json({ detail: 'x' }, 504)],
        ['429 de nginx', async () => json({ detail: 'x' }, 429)],
        [
            '502 du proxy',
            async () => new Response('Bad Gateway', { status: 502 }),
        ],
        ['réponse invalide', async () => json({ surprise: true })],
    ])('%s : la session n’est pas touchée', async (_cas, reponse) => {
        serveur.rafraichir = reponse;
        await expect(rafraichirSession()).resolves.toBe('injoignable');
        expect(getAuthState()).toEqual({ statut: 'inconnu' });

        const session = sessionDeTest();
        setAuthSession(session);
        await expect(rafraichirSession()).resolves.toBe('injoignable');
        expect(getAuthSession()).toBe(session);
    });

    it('réponse arrivée après une déconnexion : ignorée', async () => {
        setAuthSession(sessionDeTest());
        const reponse = differee();
        serveur.rafraichir = () => reponse.promise;
        const attente = rafraichirSession();
        await attendreAppel(RAFRAICHIR);

        clearAuthSession('volontaire');
        reponse.resolve(json(reponseConnexion('revenant')));

        await expect(attente).resolves.toBe('annule');
        expect(getAuthState()).toEqual({
            statut: 'deconnecte',
            motif: 'volontaire',
        });
    });

    it('refus arrivé après une nouvelle connexion : ne la ferme pas', async () => {
        setAuthSession(sessionDeTest());
        const reponse = differee();
        serveur.rafraichir = () => reponse.promise;
        const attente = rafraichirSession();
        await attendreAppel(RAFRAICHIR);

        const nouvelle = sessionDeTest({ accessToken: 'autre' });
        setAuthSession(nouvelle);
        reponse.resolve(json(REFUS, 401));

        await expect(attente).resolves.toBe('annule');
        expect(getAuthSession()).toBe(nouvelle);
    });

    it('déconnecté : aucune requête, même si le cookie est encore valide', async () => {
        clearAuthSession('volontaire_non_fermee');
        await expect(rafraichirSession()).resolves.toBe('annule');
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('le cookie est devenu celui d’un autre compte : session fermée', async () => {
        setAuthSession(sessionDeTest());
        serveur.rafraichir = async () =>
            json(reponseConnexion('neuf', { id: 'u2', login: 'bob' }));
        await expect(rafraichirSession()).resolves.toBe('refuse');
        expect(getAuthSession()).toBeNull();
    });

    it('prend le verrou partagé entre les onglets', async () => {
        const request = vi.fn((_nom: string, action: () => unknown) =>
            Promise.resolve(action())
        );
        vi.stubGlobal('navigator', { locks: { request } });
        await rafraichirSession();
        expect(request).toHaveBeenCalledTimes(1);
        expect(request.mock.calls[0][0]).toBe('draftdb-auth');
    });

    it('sans navigator.locks : fonctionne quand même', async () => {
        vi.stubGlobal('navigator', {});
        await expect(rafraichirSession()).resolves.toBe('ok');
    });
});

describe('requêtes au nom du compte', () => {
    const lireVersions = () =>
        requestVersionApi(
            {
                method: 'GET',
                projectId: PROJET,
                expectedStatus: 200,
                maxSuccessBytes: 1000,
            },
            { baseUrl: '/' }
        );

    it('plusieurs 401 en même temps : un rafraîchissement, une relance chacune', async () => {
        setAuthSession(sessionDeTest({ accessToken: 'vieux' }));
        await Promise.all([
            apiRequest('/api/projets'),
            apiRequest('/api/projets/a'),
            lireVersions(),
        ]);
        expect(appels(RAFRAICHIR)).toHaveLength(1);
        expect(fetchMock).toHaveBeenCalledTimes(3 + 1 + 3);
        expect(getAuthSession()?.accessToken).toBe('neuf');
    });

    it('401 reçu alors que le jeton a déjà été renouvelé : relance sans rafraîchir', async () => {
        setAuthSession(sessionDeTest({ accessToken: 'vieux' }));
        const lente = differee();
        fetchMock.mockImplementationOnce(() => lente.promise);
        const attente = apiRequest('/api/projets');
        setAuthSession(sessionDeTest({ accessToken: 'neuf' }));
        lente.resolve(json(REFUS, 401));
        await expect(attente).resolves.toEqual({ ok: true });
        expect(appels(RAFRAICHIR)).toHaveLength(0);
    });

    it.each([
        ['http-client', () => apiRequest('/api/projets')],
        ['version-http', lireVersions],
    ])(
        '%s, second 401 : une seule relance, session vidée',
        async (_nom, envoyer) => {
            serveur.jetonValide = 'aucun';
            setAuthSession(sessionDeTest({ accessToken: 'vieux' }));
            await expect(envoyer()).rejects.toMatchObject({ status: 401 });
            expect(fetchMock).toHaveBeenCalledTimes(3);
            expect(getAuthState()).toEqual({
                statut: 'deconnecte',
                motif: 'expiree',
            });
        }
    );

    it('rafraîchissement refusé : session vidée, pas de relance', async () => {
        serveur.rafraichir = async () => json(REFUS, 401);
        setAuthSession(sessionDeTest({ accessToken: 'vieux' }));
        await expect(apiRequest('/api/projets')).rejects.toMatchObject({
            status: 401,
        });
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(getAuthState()).toMatchObject({ motif: 'expiree' });
    });

    it('réseau coupé pendant le rafraîchissement : erreur réseau, toujours connecté', async () => {
        serveur.rafraichir = async () => {
            throw new TypeError('Failed to fetch');
        };
        setAuthSession(sessionDeTest({ accessToken: 'vieux' }));
        const erreur = await echec(apiRequest('/api/projets'));
        expect(erreur).toBeInstanceOf(ApiError);
        expect(erreur.status).toBe(0);
        await expect(lireVersions()).rejects.toMatchObject({
            kind: 'network',
            outcomeUncertain: false,
        });
        expect(getAuthSession()?.accessToken).toBe('vieux');
    });

    it('déconnexion pendant le rafraîchissement : pas de relance', async () => {
        setAuthSession(sessionDeTest({ accessToken: 'vieux' }));
        const reponse = differee();
        serveur.rafraichir = () => reponse.promise;
        const attente = echec(apiRequest('/api/projets'));
        await attendreAppel(RAFRAICHIR);
        clearAuthSession('volontaire');
        reponse.resolve(json(reponseConnexion('neuf')));
        expect((await attente).status).toBe(401);
        expect(appels('/api/projets')).toHaveLength(1);
    });

    it('sans session : rien n’est envoyé', async () => {
        clearAuthSession();
        await expect(apiRequest('/api/projets')).rejects.toMatchObject({
            status: 401,
        });
        await expect(lireVersions()).rejects.toMatchObject({
            kind: 'unauthorized',
        });
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('changer de mot de passe : même relance après un 401', async () => {
        setAuthSession(sessionDeTest({ accessToken: 'vieux' }));
        await changerMotDePasse({
            mot_de_passe_actuel: 'ancien',
            nouveau_mot_de_passe: 'nouveau-mot-1',
        });
        const envois = appels('/api/auth/mot-de-passe');
        expect(envois).toHaveLength(2);
        expect(envois[1][1].method).toBe('PUT');
        expect(getAuthSession()?.accessToken).toBe('neuf');
    });
});

describe('connexion, inscription, déconnexion', () => {
    it('connecter et creerCompte ouvrent la session', async () => {
        await connecter({ login: 'alice', mot_de_passe: 'x' });
        expect(getAuthSession()?.accessToken).toBe('login');
        await creerCompte({
            login: 'alice',
            mot_de_passe: 'x',
            confirmation_mot_de_passe: 'x',
        });
        expect(getAuthSession()?.accessToken).toBe('inscrit');
    });

    it('identifiants refusés : pas de session, pas de rafraîchissement', async () => {
        serveur.connexion = async () => json(REFUS, 401);
        clearAuthSession();
        await expect(
            connecter({ login: 'alice', mot_de_passe: 'x' })
        ).rejects.toMatchObject({ status: 401 });
        expect(getAuthSession()).toBeNull();
        expect(appels(RAFRAICHIR)).toHaveLength(0);
    });

    it('déconnexion : le serveur d’abord, puis la session', async () => {
        setAuthSession(sessionDeTest());
        const reponse = differee();
        serveur.deconnexion = () => reponse.promise;
        const attente = deconnecter();
        await attendreAppel('/api/auth/deconnexion');
        expect(getAuthSession()).not.toBeNull();
        reponse.resolve(json(null, 204));
        await attente;
        expect(getAuthState()).toEqual({
            statut: 'deconnecte',
            motif: 'volontaire',
        });
    });

    it('serveur injoignable : session vidée quand même, et signalé', async () => {
        serveur.deconnexion = async () => {
            throw new TypeError('Failed to fetch');
        };
        setAuthSession(sessionDeTest());
        await deconnecter();
        expect(getAuthState()).toEqual({
            statut: 'deconnecte',
            motif: 'volontaire_non_fermee',
        });
    });

    it('déconnexion pendant un rafraîchissement : elle part après, avec le dernier cookie', async () => {
        setAuthSession(sessionDeTest());
        const reponse = differee();
        serveur.rafraichir = () => reponse.promise;
        const rafraichissement = rafraichirSession();
        await attendreAppel(RAFRAICHIR);
        const deconnexion = deconnecter();
        await Promise.resolve();
        expect(appels('/api/auth/deconnexion')).toHaveLength(0);

        reponse.resolve(json(reponseConnexion('neuf')));
        await Promise.all([rafraichissement, deconnexion]);
        expect(appels('/api/auth/deconnexion')).toHaveLength(1);
        expect(getAuthSession()).toBeNull();
    });

    it('rafraîchissement demandé pendant une déconnexion : jamais envoyé', async () => {
        setAuthSession(sessionDeTest());
        const reponse = differee();
        serveur.deconnexion = () => reponse.promise;
        const deconnexion = deconnecter();
        const rafraichissement = rafraichirSession();
        await attendreAppel('/api/auth/deconnexion');
        reponse.resolve(json(null, 204));
        await deconnexion;
        await expect(rafraichissement).resolves.toBe('annule');
        expect(appels(RAFRAICHIR)).toHaveLength(0);
        expect(getAuthSession()).toBeNull();
    });
});
