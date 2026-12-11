import { describe, expect, it, vi } from 'vitest';
import {
    VersionApiError,
    createNamedVersion,
    parseCreatedVersion,
    resolveApiBase,
    resolveUserId,
    sanitizeServerMessage,
} from '../versions';
import type { CreateVersionOptions } from '../versions';

const PROJECT_ID = '00000000-0000-0000-0000-0000000000a1';
const USER_ID = '00000000-0000-0000-0000-000000000001';
const OTHER_USER_ID = '00000000-0000-0000-0000-000000000002';
const PAYLOAD = { nom: 'Version 1', description: 'Première version' };
const CREATED = {
    id_version: 'v-1',
    numero: 1,
    nom: 'Version 1',
    description: 'Première version',
    statut: 'BROUILLON',
    numero_sequence: 12,
    date_creation: '2026-12-07T10:00:00Z',
};

function json(
    body: unknown,
    status = 201,
    headers: Record<string, string> = {}
) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json', ...headers },
    });
}

function options(
    fetchImpl: typeof fetch,
    extra: Partial<CreateVersionOptions> = {}
): CreateVersionOptions {
    return {
        baseUrl: '/',
        envUserId: USER_ID,
        storage: null,
        currentOrigin: 'http://localhost:5173',
        fetchImpl,
        ...extra,
    };
}

async function failure(promise: Promise<unknown>): Promise<VersionApiError> {
    try {
        await promise;
    } catch (error) {
        if (error instanceof VersionApiError) {
            return error;
        }
        throw error;
    }
    throw new Error('La promesse aurait dû être rejetée.');
}

describe('createNamedVersion : succès', () => {
    it('envoie une seule requête POST bien formée et lit la réponse 201', async () => {
        const fetchImpl = vi.fn(async () => json(CREATED));
        const version = await createNamedVersion(
            PROJECT_ID,
            PAYLOAD,
            options(fetchImpl as unknown as typeof fetch)
        );

        expect(fetchImpl).toHaveBeenCalledTimes(1);
        const [url, init] = fetchImpl.mock.calls[0] as unknown as [
            string,
            RequestInit,
        ];
        expect(url).toBe(`/api/projets/${PROJECT_ID}/versions`);
        expect(init.method).toBe('POST');
        expect(init.credentials).toBe('omit');
        expect(init.redirect).toBe('error');
        expect(init.cache).toBe('no-store');
        expect(init.referrerPolicy).toBe('no-referrer');
        const headers = init.headers as Record<string, string>;
        expect(headers['X-User-Id']).toBe(USER_ID);
        expect(headers['Content-Type']).toBe('application/json');
        expect(JSON.parse(init.body as string)).toEqual(PAYLOAD);

        expect(version).toEqual({
            id: 'v-1',
            numero: 1,
            nom: 'Version 1',
            description: 'Première version',
            statut: 'BROUILLON',
            numeroSequence: 12,
            dateCreation: '2026-12-07T10:00:00Z',
        });
    });

    it("n'envoie que nom et description, jamais un autre champ", async () => {
        const fetchImpl = vi.fn(async () => json(CREATED));
        const payload = {
            nom: 'v',
            description: 'd',
            statut: 'APPROUVEE',
            id_auteur: 'pirate',
        };
        await createNamedVersion(
            PROJECT_ID,
            payload,
            options(fetchImpl as unknown as typeof fetch)
        );
        const init = (
            fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
        )[1];
        expect(Object.keys(JSON.parse(init.body as string)).sort()).toEqual([
            'description',
            'nom',
        ]);
    });
});

describe("createNamedVersion : rien n'est envoyé si la préparation échoue", () => {
    it("refuse un identifiant de projet qui n'est pas un UUID", async () => {
        for (const bad of [
            '../../etc/passwd',
            `${PROJECT_ID}/../x`,
            `${PROJECT_ID}?a=1`,
            '',
            '1',
        ]) {
            const fetchImpl = vi.fn(async () => json(CREATED));
            const error = await failure(
                createNamedVersion(
                    bad,
                    PAYLOAD,
                    options(fetchImpl as unknown as typeof fetch)
                )
            );
            expect(error.kind).toBe('config');
            expect(fetchImpl).toHaveBeenCalledTimes(0);
        }
    });

    it("refuse une adresse d'API sur une autre origine (l'identité ne fuit pas)", async () => {
        for (const baseUrl of [
            'https://evil.example',
            '//evil.example',
            'javascript:alert(1)',
            'http://localhost:5173@evil.example/',
            '/a/../b',
            '/a?x=1',
            '/a\\b',
            '',
        ]) {
            const fetchImpl = vi.fn(async () => json(CREATED));
            const error = await failure(
                createNamedVersion(
                    PROJECT_ID,
                    PAYLOAD,
                    options(fetchImpl as unknown as typeof fetch, { baseUrl })
                )
            );
            expect(error.kind).toBe('config');
            expect(fetchImpl).toHaveBeenCalledTimes(0);
        }
    });

    it("n'envoie rien sans identité valide", async () => {
        const fetchImpl = vi.fn(async () => json(CREATED));
        const error = await failure(
            createNamedVersion(
                PROJECT_ID,
                PAYLOAD,
                options(fetchImpl as unknown as typeof fetch, {
                    envUserId: 'pas-un-uuid',
                    storage: { getItem: () => 'x\r\nX-Admin: 1' },
                })
            )
        );
        expect(error.kind).toBe('unauthorized');
        expect(fetchImpl).toHaveBeenCalledTimes(0);
    });
});

describe('resolveApiBase', () => {
    it('accepte « / » et un préfixe sur la même origine', () => {
        expect(resolveApiBase('/', 'http://localhost:5173')).toBe('');
        expect(resolveApiBase('/draftdb/', 'http://localhost:5173')).toBe(
            '/draftdb'
        );
        expect(
            resolveApiBase('http://localhost:5173/', 'http://localhost:5173')
        ).toBe('');
    });

    it("refuse une adresse absolue quand l'origine de la page est inconnue", () => {
        expect(() =>
            resolveApiBase('https://api.example', undefined)
        ).toThrow();
    });
});

describe('resolveUserId', () => {
    it('donne la priorité à la valeur du navigateur sur VITE_USER_ID', () => {
        expect(resolveUserId(USER_ID, { getItem: () => OTHER_USER_ID })).toBe(
            OTHER_USER_ID
        );
    });

    it('retombe sur VITE_USER_ID si la valeur du navigateur est invalide', () => {
        expect(
            resolveUserId(USER_ID, { getItem: () => "n'importe quoi" })
        ).toBe(USER_ID);
    });

    it('supporte un stockage qui lève une exception', () => {
        const storage = {
            getItem: () => {
                throw new Error('SecurityError');
            },
        };
        expect(resolveUserId(USER_ID, storage)).toBe(USER_ID);
    });
});

describe('createNamedVersion : erreurs du serveur', () => {
    async function statusCase(response: Response, extra = {}) {
        const fetchImpl = vi.fn(async () => response);
        const error = await failure(
            createNamedVersion(
                PROJECT_ID,
                PAYLOAD,
                options(fetchImpl as unknown as typeof fetch, extra)
            )
        );
        expect(fetchImpl).toHaveBeenCalledTimes(1);
        return error;
    }

    it('401 : identification refusée', async () => {
        const error = await statusCase(
            json({ detail: 'Utilisateur inconnu' }, 401)
        );
        expect(error.kind).toBe('unauthorized');
        expect(error.outcomeUncertain).toBe(false);
    });

    it('403 : seul le responsable crée une version (RG-18)', async () => {
        const error = await statusCase(json({ detail: 'interdit' }, 403));
        expect(error.kind).toBe('forbidden');
        expect(error.detail).toBeNull();
    });

    it('422 : reprend le message du serveur, nettoyé', async () => {
        const error = await statusCase(
            json({ detail: 'Nom déjà pris\u0000\u202E dans ce projet' }, 422)
        );
        expect(error.kind).toBe('invalid');
        expect(error.detail).toBe('Nom déjà pris dans ce projet');
    });

    it("422 au format FastAPI (liste d'erreurs) : garde le premier message", async () => {
        const error = await statusCase(
            json(
                { detail: [{ loc: ['body', 'nom'], msg: 'Champ requis' }] },
                422
            )
        );
        expect(error.detail).toBe('Champ requis');
    });

    it('tronque un message de serveur trop long', async () => {
        const error = await statusCase(json({ detail: 'x'.repeat(5000) }, 422));
        expect(Array.from(error.detail ?? '').length).toBe(201);
    });

    it('404, 405, 501 : fonction absente du serveur ou projet introuvable', async () => {
        for (const status of [404, 405, 501]) {
            const error = await statusCase(
                json({ detail: 'Not Found' }, status)
            );
            expect(error.kind).toBe('unavailable');
            expect(error.detail).toBeNull();
            expect(error.outcomeUncertain).toBe(false);
        }
    });

    it('5xx : message générique, sans reprendre le contenu de la réponse', async () => {
        const secret = 'Traceback (most recent call last): password=hunter2';
        const error = await statusCase(
            new Response(secret, {
                status: 500,
                headers: { 'content-type': 'text/plain' },
            })
        );
        expect(error.kind).toBe('server');
        expect(error.outcomeUncertain).toBe(true);
        expect(error.detail).toBeNull();
        expect(error.message).not.toContain('hunter2');
    });

    it('un code 4xx sans JSON ne plante pas', async () => {
        const error = await statusCase(
            new Response('<html>erreur</html>', {
                status: 413,
                headers: { 'content-type': 'text/html' },
            })
        );
        expect(error.kind).toBe('invalid');
        expect(error.detail).toBeNull();
    });
});

describe('createNamedVersion : réponses suspectes', () => {
    async function badResponse(response: Response) {
        const fetchImpl = vi.fn(async () => response);
        const error = await failure(
            createNamedVersion(
                PROJECT_ID,
                PAYLOAD,
                options(fetchImpl as unknown as typeof fetch)
            )
        );
        expect(error.kind).toBe('bad_response');
        expect(error.outcomeUncertain).toBe(true);
    }

    it("refuse un 201 qui n'est pas du JSON", async () => {
        await badResponse(
            new Response('<html></html>', {
                status: 201,
                headers: { 'content-type': 'text/html' },
            })
        );
    });

    it('refuse un code 2xx autre que 201', async () => {
        await badResponse(json(CREATED, 200));
    });

    it("refuse un JSON invalide ou qui n'est pas un objet", async () => {
        await badResponse(
            new Response('{pas du json', {
                status: 201,
                headers: { 'content-type': 'application/json' },
            })
        );
        await badResponse(json([CREATED]));
        await badResponse(json(null));
    });

    it('refuse un numéro ou un statut hors format', async () => {
        await badResponse(json({ ...CREATED, numero: 0 }));
        await badResponse(json({ ...CREATED, numero: '1' }));
        await badResponse(json({ ...CREATED, numero: 1.5 }));
        await badResponse(json({ ...CREATED, statut: 'brouillon' }));
        await badResponse(json({ ...CREATED, nom: '' }));
    });

    it('refuse une réponse trop volumineuse (en-tête ou flux)', async () => {
        await badResponse(
            json(CREATED, 201, { 'content-length': String(10 * 1024 * 1024) })
        );
        await badResponse(
            json({ ...CREATED, description: 'a'.repeat(200 * 1024) })
        );
    });

    it('ignore les champs inconnus et ne pollue pas les prototypes', async () => {
        const hostile =
            '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},' +
            '"numero":2,"nom":"v2","statut":"BROUILLON","extra":"<script>alert(1)</script>"}';
        const version = parseCreatedVersion(hostile);
        expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
        expect(Object.keys(version).sort()).toEqual([
            'dateCreation',
            'description',
            'id',
            'nom',
            'numero',
            'numeroSequence',
            'statut',
        ]);
        expect(version.description).toBe('');
        expect(version.id).toBeNull();
    });

    it('ne garde pas un identifiant ou une date au format inattendu', () => {
        const version = parseCreatedVersion(
            JSON.stringify({
                ...CREATED,
                id_version: '<img src=x onerror=alert(1)>',
                date_creation: 'pas une date',
            })
        );
        expect(version.id).toBeNull();
        expect(version.dateCreation).toBeNull();
    });
});

describe('createNamedVersion : réseau, délai, annulation', () => {
    it('réseau coupé : un seul essai, résultat incertain', async () => {
        const fetchImpl = vi.fn(async () => {
            throw new TypeError('Failed to fetch');
        });
        const error = await failure(
            createNamedVersion(
                PROJECT_ID,
                PAYLOAD,
                options(fetchImpl as unknown as typeof fetch)
            )
        );
        expect(error.kind).toBe('network');
        expect(error.outcomeUncertain).toBe(true);
        expect(fetchImpl).toHaveBeenCalledTimes(1);
    });

    function hangingFetch() {
        return vi.fn(
            (_url: string, init?: RequestInit) =>
                new Promise<Response>((_resolve, reject) => {
                    init?.signal?.addEventListener('abort', () =>
                        reject(new DOMException('Aborted', 'AbortError'))
                    );
                })
        );
    }

    it('délai dépassé : erreur « timeout »', async () => {
        const fetchImpl = hangingFetch();
        const error = await failure(
            createNamedVersion(
                PROJECT_ID,
                PAYLOAD,
                options(fetchImpl as unknown as typeof fetch, { timeoutMs: 20 })
            )
        );
        expect(error.kind).toBe('timeout');
        expect(error.outcomeUncertain).toBe(true);
    });

    it("annulation par l'appelant : erreur « aborted »", async () => {
        const fetchImpl = hangingFetch();
        const controller = new AbortController();
        const promise = createNamedVersion(
            PROJECT_ID,
            PAYLOAD,
            options(fetchImpl as unknown as typeof fetch, {
                signal: controller.signal,
                timeoutMs: 5000,
            })
        );
        controller.abort();
        const error = await failure(promise);
        expect(error.kind).toBe('aborted');
    });

    it("une annulation déjà faite n'envoie rien de plus", async () => {
        const fetchImpl = hangingFetch();
        const controller = new AbortController();
        controller.abort();
        const error = await failure(
            createNamedVersion(
                PROJECT_ID,
                PAYLOAD,
                options(fetchImpl as unknown as typeof fetch, {
                    signal: controller.signal,
                    timeoutMs: 5000,
                })
            )
        );
        expect(error.kind).toBe('aborted');
        expect(error.outcomeUncertain).toBe(false);
        expect(fetchImpl).toHaveBeenCalledTimes(0);
    });
});

describe('sanitizeServerMessage', () => {
    it('retire les contrôles et les marques bidirectionnelles', () => {
        expect(sanitizeServerMessage('a\u0000b\n\u202Ec\td')).toBe('a b c d');
    });

    it('laisse le HTML tel quel : il doit être affiché comme du texte, jamais injecté', () => {
        expect(sanitizeServerMessage('<img src=x onerror=alert(1)>')).toBe(
            '<img src=x onerror=alert(1)>'
        );
    });

    it("renvoie null pour une valeur vide ou qui n'est pas du texte", () => {
        expect(sanitizeServerMessage('   ')).toBeNull();
        expect(sanitizeServerMessage(42)).toBeNull();
        expect(sanitizeServerMessage(null)).toBeNull();
        expect(sanitizeServerMessage({ msg: 'x' })).toBeNull();
    });
});
