import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuthSession } from '@/lib/auth/auth-session';
import { JETON, sessionDeTest } from '@/test/session';
import {
    fetchCurrentDiagram,
    fetchVersion,
    listVersions,
    parseConsultedVersion,
    parseVersionList,
    parseVersionSummary,
} from '../version-history';
import { VersionApiError } from '../version-http';
import type { VersionRequestOptions } from '../version-http';

const PROJECT_ID = '00000000-0000-0000-0000-0000000000a1';
const VERSION_ID = '00000000-0000-0000-0000-0000000000b2';
const OTHER_VERSION_ID = '00000000-0000-0000-0000-0000000000b3';

const NAMED = {
    id_version: VERSION_ID,
    nature: 'NOMMEE',
    numero: 2,
    nom: 'Livraison 1.0',
    description: 'Schéma validé',
    statut: 'BROUILLON',
    numero_sequence: 12,
    date_creation: '2026-12-07T10:00:00Z',
};
const AUTO = {
    id_version: OTHER_VERSION_ID,
    nature: 'AUTOMATIQUE',
    numero: null,
    nom: null,
    description: '',
    statut: null,
    numero_sequence: 9,
    date_creation: '2026-12-06T08:00:00Z',
};
const SNAPSHOT = { id: 'd1', name: 'Projet', tables: [], relationships: [] };

function json(
    body: unknown,
    status = 200,
    headers: Record<string, string> = {}
) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json', ...headers },
    });
}

function options(
    fetchImpl: typeof fetch,
    extra: Partial<VersionRequestOptions> = {}
): VersionRequestOptions {
    return {
        baseUrl: '/',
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

beforeEach(() => {
    setAuthSession(sessionDeTest());
    // Rafraîchissement demandé après un 401 : refusé par le serveur.
    vi.stubGlobal(
        'fetch',
        vi.fn(async () => json({ detail: 'x' }, 401))
    );
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('listVersions', () => {
    it('envoie un GET sans corps ni Content-Type, avec les protections communes', async () => {
        const fetchImpl = vi.fn(async () => json([NAMED, AUTO]));
        const versions = await listVersions(
            PROJECT_ID,
            options(fetchImpl as unknown as typeof fetch)
        );

        expect(fetchImpl).toHaveBeenCalledTimes(1);
        const [url, init] = fetchImpl.mock.calls[0] as unknown as [
            string,
            RequestInit,
        ];
        expect(url).toBe(`/api/projets/${PROJECT_ID}/versions`);
        expect(init.method).toBe('GET');
        expect(init.body).toBeUndefined();
        expect(init.credentials).toBe('omit');
        expect(init.redirect).toBe('error');
        expect(init.cache).toBe('no-store');
        expect(init.referrerPolicy).toBe('no-referrer');
        const headers = init.headers as Record<string, string>;
        expect(headers['Authorization']).toBe(`Bearer ${JETON}`);
        expect(headers['Content-Type']).toBeUndefined();

        expect(versions.length).toBe(2);
        expect(versions[0]?.nom).toBe('Livraison 1.0');
        expect(versions[0]?.nature).toBe('NOMMEE');
        expect(versions[1]?.nature).toBe('AUTOMATIQUE');
        expect(versions[1]?.nom).toBeNull();
    });

    it("garde l'ordre du serveur (du plus récent au plus ancien)", async () => {
        const fetchImpl = vi.fn(async () => json([AUTO, NAMED]));
        const versions = await listVersions(
            PROJECT_ID,
            options(fetchImpl as unknown as typeof fetch)
        );
        expect(versions.map((version) => version.id)).toEqual([
            OTHER_VERSION_ID,
            VERSION_ID,
        ]);
    });

    it('accepte un historique vide', async () => {
        const fetchImpl = vi.fn(async () => json([]));
        const versions = await listVersions(
            PROJECT_ID,
            options(fetchImpl as unknown as typeof fetch)
        );
        expect(versions.length).toBe(0);
    });

    it("refuse un identifiant de projet qui n'est pas un UUID, sans rien envoyer", async () => {
        const fetchImpl = vi.fn(async () => json([]));
        const error = await failure(
            listVersions(
                '../../x',
                options(fetchImpl as unknown as typeof fetch)
            )
        );
        expect(error.kind).toBe('config');
        expect(fetchImpl).toHaveBeenCalledTimes(0);
    });

    it("refuse une adresse d'API sur une autre origine, sans rien envoyer", async () => {
        const fetchImpl = vi.fn(async () => json([]));
        const error = await failure(
            listVersions(
                PROJECT_ID,
                options(fetchImpl as unknown as typeof fetch, {
                    baseUrl: 'https://evil.example',
                })
            )
        );
        expect(error.kind).toBe('config');
        expect(fetchImpl).toHaveBeenCalledTimes(0);
    });

    it('401, 403, 404 : erreurs distinctes, sans résultat incertain', async () => {
        const expected: Array<[number, string]> = [
            [401, 'unauthorized'],
            [403, 'forbidden'],
            [404, 'unavailable'],
        ];
        for (const [status, kind] of expected) {
            // Un 401 ferme la session.
            setAuthSession(sessionDeTest());
            const fetchImpl = vi.fn(async () => json({ detail: 'x' }, status));
            const error = await failure(
                listVersions(
                    PROJECT_ID,
                    options(fetchImpl as unknown as typeof fetch)
                )
            );
            expect(error.kind).toBe(kind);
            expect(error.outcomeUncertain).toBe(false);
        }
    });

    it("réseau coupé : une lecture n'est jamais « incertaine »", async () => {
        const fetchImpl = vi.fn(async () => {
            throw new TypeError('Failed to fetch');
        });
        const error = await failure(
            listVersions(
                PROJECT_ID,
                options(fetchImpl as unknown as typeof fetch)
            )
        );
        expect(error.kind).toBe('network');
        expect(error.outcomeUncertain).toBe(false);
        expect(fetchImpl).toHaveBeenCalledTimes(1);
    });

    it("refuse une réponse qui n'est pas une liste de versions", async () => {
        for (const body of [{ erreur: true }, 'texte', 42, null]) {
            const fetchImpl = vi.fn(async () => json(body));
            const error = await failure(
                listVersions(
                    PROJECT_ID,
                    options(fetchImpl as unknown as typeof fetch)
                )
            );
            expect(error.kind).toBe('bad_response');
        }
    });
});

describe('parseVersionList', () => {
    it('accepte aussi { versions: [...] }', () => {
        expect(
            parseVersionList(JSON.stringify({ versions: [NAMED] })).length
        ).toBe(1);
    });

    it("refuse toute la liste si une version n'est pas conforme", () => {
        const broken = [NAMED, { ...AUTO, id_version: 'pas-un-uuid' }];
        expect(() => parseVersionList(JSON.stringify(broken))).toThrow();
        const noNature = [{ ...NAMED, nature: 'AUTRE' }];
        expect(() => parseVersionList(JSON.stringify(noNature))).toThrow();
    });

    it('refuse une liste démesurée', () => {
        const huge = Array.from({ length: 5001 }, () => NAMED);
        expect(() => parseVersionList(JSON.stringify(huge))).toThrow();
    });
});

describe('parseVersionSummary', () => {
    it('accepte « id » à la place de « id_version » et une nature accentuée', () => {
        const version = parseVersionSummary({
            ...NAMED,
            id_version: undefined,
            id: VERSION_ID,
            nature: 'Nommée',
        });
        expect(version?.id).toBe(VERSION_ID);
        expect(version?.nature).toBe('NOMMEE');
    });

    it('nettoie le nom : contrôles, marques bidirectionnelles, espaces multiples', () => {
        const version = parseVersionSummary({
            ...NAMED,
            nom: 'Livraison\u0000\u202E   1.0\n',
        });
        expect(version?.nom).toBe('Livraison 1.0');
    });

    it('laisse le HTML tel quel : il sera affiché comme du texte, jamais injecté', () => {
        const version = parseVersionSummary({
            ...NAMED,
            nom: '<img src=x onerror=alert(1)>',
        });
        expect(version?.nom).toBe('<img src=x onerror=alert(1)>');
    });

    it('ignore un nom démesuré, un statut ou une date hors format', () => {
        const version = parseVersionSummary({
            ...NAMED,
            nom: 'x'.repeat(201),
            statut: 'brouillon',
            date_creation: 'pas une date',
            numero: 0,
        });
        expect(version?.nom).toBeNull();
        expect(version?.statut).toBeNull();
        expect(version?.dateCreation).toBeNull();
        expect(version?.numero).toBeNull();
    });

    it('ne reprend aucun champ inconnu', () => {
        const version = parseVersionSummary({
            ...NAMED,
            admin: true,
            instantane: { gros: 'objet' },
        });
        expect(Object.keys(version ?? {}).sort()).toEqual([
            'dateCreation',
            'dateSoumission',
            'decision',
            'description',
            'id',
            'idSoumetteur',
            'nature',
            'nom',
            'numero',
            'numeroSequence',
            'soumetteur',
            'statut',
        ]);
    });
});

describe('fetchVersion', () => {
    it("lit { version, diagramme } avec les deux identifiants dans l'URL", async () => {
        const fetchImpl = vi.fn(async () =>
            json({ version: NAMED, diagramme: SNAPSHOT })
        );
        const consulted = await fetchVersion(
            PROJECT_ID,
            VERSION_ID,
            options(fetchImpl as unknown as typeof fetch)
        );
        const [url, init] = fetchImpl.mock.calls[0] as unknown as [
            string,
            RequestInit,
        ];
        expect(url).toBe(`/api/projets/${PROJECT_ID}/versions/${VERSION_ID}`);
        expect(init.method).toBe('GET');
        expect(consulted.version.nom).toBe('Livraison 1.0');
        expect(consulted.diagramme['name']).toBe('Projet');
    });

    it("refuse un identifiant de version qui n'est pas un UUID, sans rien envoyer", async () => {
        for (const bad of [
            '../versions',
            `${VERSION_ID}/../x`,
            '1',
            'Livraison 1.0',
        ]) {
            const fetchImpl = vi.fn(async () => json({}));
            const error = await failure(
                fetchVersion(
                    PROJECT_ID,
                    bad,
                    options(fetchImpl as unknown as typeof fetch)
                )
            );
            expect(error.kind).toBe('config');
            expect(fetchImpl).toHaveBeenCalledTimes(0);
        }
    });

    it("404 : version introuvable (ou d'un autre projet)", async () => {
        const fetchImpl = vi.fn(async () => json({ detail: 'Not Found' }, 404));
        const error = await failure(
            fetchVersion(
                PROJECT_ID,
                VERSION_ID,
                options(fetchImpl as unknown as typeof fetch)
            )
        );
        expect(error.kind).toBe('unavailable');
    });

    it('422 : reprend le message du serveur, nettoyé', async () => {
        const fetchImpl = vi.fn(async () =>
            json({ detail: 'Identifiant\u0000 invalide' }, 422)
        );
        const error = await failure(
            fetchVersion(
                PROJECT_ID,
                VERSION_ID,
                options(fetchImpl as unknown as typeof fetch)
            )
        );
        expect(error.kind).toBe('invalid');
        expect(error.detail).toBe('Identifiant invalide');
    });

    it("refuse un diagramme qui n'est pas un objet ou une version absente", async () => {
        for (const body of [
            { version: NAMED, diagramme: [] },
            { version: NAMED, diagramme: 'texte' },
            { version: NAMED },
            { diagramme: SNAPSHOT },
            { version: { id_version: 'x' }, diagramme: SNAPSHOT },
        ]) {
            const fetchImpl = vi.fn(async () => json(body));
            const error = await failure(
                fetchVersion(
                    PROJECT_ID,
                    VERSION_ID,
                    options(fetchImpl as unknown as typeof fetch)
                )
            );
            expect(error.kind).toBe('bad_response');
        }
    });

    it('refuse un instantané qui dépasse 8 Mo (en-tête ou flux)', async () => {
        const declared = vi.fn(async () =>
            json({ version: NAMED, diagramme: SNAPSHOT }, 200, {
                'content-length': String(50 * 1024 * 1024),
            })
        );
        const error1 = await failure(
            fetchVersion(
                PROJECT_ID,
                VERSION_ID,
                options(declared as unknown as typeof fetch)
            )
        );
        expect(error1.kind).toBe('bad_response');

        const streamed = vi.fn(async () =>
            json({
                version: NAMED,
                diagramme: { ...SNAPSHOT, gros: 'a'.repeat(9 * 1024 * 1024) },
            })
        );
        const error2 = await failure(
            fetchVersion(
                PROJECT_ID,
                VERSION_ID,
                options(streamed as unknown as typeof fetch)
            )
        );
        expect(error2.kind).toBe('bad_response');
    });

    it('accepte un instantané de plusieurs Mo, sous la limite', async () => {
        const fetchImpl = vi.fn(async () =>
            json({
                version: NAMED,
                diagramme: { ...SNAPSHOT, gros: 'a'.repeat(3 * 1024 * 1024) },
            })
        );
        const consulted = await fetchVersion(
            PROJECT_ID,
            VERSION_ID,
            options(fetchImpl as unknown as typeof fetch)
        );
        expect(consulted.version.id).toBe(VERSION_ID);
    });

    it('ne pollue pas les prototypes avec un instantané piégé', () => {
        const hostile =
            '{"version":' +
            JSON.stringify(NAMED) +
            ',"diagramme":{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}}';
        parseConsultedVersion(hostile);
        expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
    });
});

describe('fetchCurrentDiagram (CU 3.3)', () => {
    it('lit GET /api/projets/{id} et ne rend que le diagramme', async () => {
        const fetchImpl = vi.fn(async () =>
            json({ id_projet: PROJECT_ID, nom: 'P', diagramme: SNAPSHOT })
        );
        const diagram = await fetchCurrentDiagram(
            PROJECT_ID,
            options(fetchImpl as unknown as typeof fetch)
        );
        const [url, init] = fetchImpl.mock.calls[0] as unknown as [
            string,
            RequestInit,
        ];
        expect(url).toBe(`/api/projets/${PROJECT_ID}`);
        expect(init.method).toBe('GET');
        expect(init.body).toBeUndefined();
        expect(init.credentials).toBe('omit');
        expect(diagram).toEqual(SNAPSHOT);
    });

    it('refuse une réponse sans diagramme', async () => {
        for (const body of [{ nom: 'P' }, { diagramme: 'x' }, [], 'texte']) {
            const fetchImpl = vi.fn(async () => json(body));
            const error = await failure(
                fetchCurrentDiagram(
                    PROJECT_ID,
                    options(fetchImpl as unknown as typeof fetch)
                )
            );
            expect(error.kind).toBe('bad_response');
        }
    });

    it('traduit 401, 403 et 404 comme les autres lectures', async () => {
        for (const [status, kind] of [
            [401, 'unauthorized'],
            [403, 'forbidden'],
            [404, 'unavailable'],
        ] as const) {
            // Un 401 ferme la session.
            setAuthSession(sessionDeTest());
            const fetchImpl = vi.fn(async () => json({ detail: 'x' }, status));
            const error = await failure(
                fetchCurrentDiagram(
                    PROJECT_ID,
                    options(fetchImpl as unknown as typeof fetch)
                )
            );
            expect(error.kind).toBe(kind);
        }
    });

    it("n'envoie rien si l'identifiant du projet n'est pas un UUID", async () => {
        const fetchImpl = vi.fn(async () => json({ diagramme: SNAPSHOT }));
        const error = await failure(
            fetchCurrentDiagram(
                '../x',
                options(fetchImpl as unknown as typeof fetch)
            )
        );
        expect(error.kind).toBe('config');
        expect(fetchImpl).not.toHaveBeenCalled();
    });
});
