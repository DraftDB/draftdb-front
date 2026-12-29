import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({ API_URL: '' }));
vi.mock('@/lib/env', () => mockEnv);

import { JETON, sessionDeTest } from '@/test/session';
import { setAuthSession } from '@/lib/auth/auth-session';
import { ApiError } from '../http-client';
import {
    FIELD_CHAMPS_KEYS,
    describeTableApiError,
    getTableApiErrorKind,
    patchTable,
    type PatchTableBody,
} from '../tables-api';

const fetchMock = vi.fn();

beforeEach(() => {
    mockEnv.API_URL = 'http://api.test';
    setAuthSession(sessionDeTest());
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(
        new Response(
            JSON.stringify({
                table: { id: 't1' },
                numero_sequence: 4,
                avertissement: null,
                avertissements: [],
            }),
            { status: 200 }
        )
    );
    vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
    vi.unstubAllGlobals();
});

const field = {
    id: 'newfield',
    name: 'age',
    type: { id: 'integer', name: 'integer' },
    primaryKey: false,
    unique: false,
    nullable: true,
    createdAt: 1,
};

const bodies: PatchTableBody[] = [
    { nature: 'renommer_table', name: 'clients' },
    { nature: 'ajouter_colonne', field },
    { nature: 'renommer_colonne', id_colonne: 'f2', name: 'mail' },
    {
        nature: 'modifier_colonne',
        id_colonne: 'f2',
        champs: { nullable: false, characterMaximumLength: null },
    },
    { nature: 'supprimer_colonne', id_colonne: 'f2' },
    { nature: 'changer_cle_primaire', ids_colonnes: ['f1', 'f2'] },
];

describe('patchTable : une requête par nature', () => {
    it.each(bodies.map((b) => [b.nature, b] as const))(
        '%s : PATCH /tables/{id}, corps JSON identique, en-têtes JSON et le jeton',
        async (_nature, body) => {
            await patchTable('proj', 't1', body);

            const [url, init] = fetchMock.mock.calls[0];
            expect(
                url.startsWith('http://api.test/api/projets/proj/tables/t1')
            ).toBe(true);
            expect(init.method).toBe('PATCH');
            expect(JSON.parse(init.body)).toEqual(body);
            expect(init.headers['Content-Type']).toBe('application/json');
            expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
        }
    );

    it('seul supprimer_colonne porte le paramètre confirme_suppression', async () => {
        for (const body of bodies) {
            fetchMock.mockClear();
            await patchTable('proj', 't1', body);
            const url: string = fetchMock.mock.calls[0][0];
            expect(url.includes('confirme_suppression')).toBe(
                body.nature === 'supprimer_colonne'
            );
        }
    });

    it('encode les identifiants dans le chemin', async () => {
        await patchTable('a b', 'x/y', bodies[0]);
        expect(fetchMock.mock.calls[0][0]).toBe(
            'http://api.test/api/projets/a%20b/tables/x%2Fy'
        );
    });

    it('une valeur null dans champs reste dans le JSON (propriété effacée)', async () => {
        await patchTable('proj', 't1', bodies[3]);
        expect(JSON.parse(fetchMock.mock.calls[0][1].body).champs).toEqual({
            nullable: false,
            characterMaximumLength: null,
        });
    });

    it('renvoie les avertissements du serveur avec leur id_element', async () => {
        fetchMock.mockResolvedValue(
            new Response(
                JSON.stringify({
                    table: { id: 't1' },
                    numero_sequence: 5,
                    avertissement: {
                        code: 'TABLE_SANS_CLE_PRIMAIRE',
                        message: 'sans clé',
                    },
                    avertissements: [
                        {
                            code: 'TABLE_SANS_CLE_PRIMAIRE',
                            message: 'sans clé',
                            id_element: 't1',
                        },
                        {
                            code: 'NOM_RESERVE',
                            message: 'mot réservé',
                            id_element: 'f9',
                        },
                    ],
                }),
                { status: 200 }
            )
        );

        const response = await patchTable('proj', 't1', bodies[0]);

        expect(response.numero_sequence).toBe(5);
        expect(response.avertissements.map((a) => a.id_element)).toEqual([
            't1',
            'f9',
        ]);
    });

    it('annulation : le signal est transmis à fetch', async () => {
        const controller = new AbortController();
        await patchTable('proj', 't1', bodies[0], {}, controller.signal);
        expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
    });
});

describe('patchTable : contrat des propriétés de colonne', () => {
    it('FIELD_CHAMPS_KEYS reprend exactement les propriétés du contrat CU 2.2', () => {
        expect([...FIELD_CHAMPS_KEYS].sort()).toEqual(
            [
                'characterMaximumLength',
                'default',
                'increment',
                'nullable',
                'precision',
                'scale',
                'type',
                'unique',
            ].sort()
        );
    });

    it.each([
        'isArray',
        'collation',
        'comments',
        'check',
        'name',
        'primaryKey',
    ])('%s n’est pas envoyé par modifier_colonne', (key) => {
        expect((FIELD_CHAMPS_KEYS as readonly string[]).includes(key)).toBe(
            false
        );
    });
});

describe('describeTableApiError (opération update)', () => {
    const err = (status: number, details?: unknown) =>
        new ApiError({ status, message: `HTTP ${status}`, details });

    it.each([
        [0, 'network'],
        [401, 'unauthenticated'],
        [403, 'forbidden'],
        [404, 'not_found'],
        [422, 'validation'],
        [409, 'unknown'],
        [500, 'unknown'],
    ] as const)(
        'statut %i : clé api_errors.table_update.%s',
        (status, kind) => {
            const description = describeTableApiError(err(status), 'update');
            expect(getTableApiErrorKind(err(status))).toBe(kind);
            expect(description.titleKey).toBe('api_errors.table_update.title');
            expect(description.descriptionKey).toBe(
                `api_errors.table_update.${kind}`
            );
        }
    );

    it('422 en liste Pydantic : le premier message avec son emplacement', () => {
        const description = describeTableApiError(
            err(422, {
                detail: [
                    {
                        type: 'missing',
                        loc: ['body', 'champs'],
                        msg: 'Field required',
                    },
                ],
            }),
            'update'
        );
        expect(description.serverMessage).toBe('Field required (champs)');
    });

    it('seul le 422 expose le message du serveur', () => {
        for (const status of [0, 401, 403, 404, 500]) {
            expect(
                describeTableApiError(
                    err(status, { detail: 'secret' }),
                    'update'
                ).serverMessage
            ).toBeUndefined();
        }
    });

    it('les opérations create et delete gardent leurs propres clés', () => {
        expect(describeTableApiError(err(404), 'create').titleKey).toBe(
            'api_errors.table.title'
        );
        expect(describeTableApiError(err(404), 'delete').titleKey).toBe(
            'api_errors.table_delete.title'
        );
    });
});
