import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({
    API_URL: '',
}));

vi.mock('@/lib/env', () => mockEnv);

import { JETON, sessionDeTest } from '@/test/session';
import { setAuthSession } from '@/lib/auth/auth-session';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import { ApiError } from '../http-client';
import { DatabaseType } from '@/lib/domain/database-type';
import {
    areFieldTypesLinkable,
    defaultRelationName,
    deleteRelation,
    describeRelationApiError,
    describeRelationDeleteApiError,
    describeRelationUpdateApiError,
    getRelationApiErrorKind,
    isRelationBodyUnchanged,
    isRelationNotFound,
    isRelationRouteMissing,
    limitRelationName,
    orientRelationshipForServer,
    postRelation,
    putRelation,
    toRelationBody,
    toRelationUpdateBody,
    toServerRelationBody,
    uniqueRelationName,
} from '../relations-api';

const makeRelationship = (
    overrides: Partial<DBRelationship> = {}
): DBRelationship => ({
    id: 'rel1',
    name: 'orders_user_id_fk',
    sourceSchema: 'public',
    sourceTableId: 'orders',
    targetSchema: 'public',
    targetTableId: 'users',
    sourceFieldId: 'o_user',
    targetFieldId: 'u_id',
    sourceCardinality: 'many',
    targetCardinality: 'one',
    createdAt: 1700000000000,
    ...overrides,
});

const jsonResponse = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status });

const rejection = (promise: Promise<unknown>): Promise<ApiError> =>
    promise.then(
        () => {
            throw new Error('La promesse aurait dû être rejetée');
        },
        (e: unknown) => e as ApiError
    );

describe('toRelationBody', () => {
    it('ne garde que les champs du contrat', () => {
        expect(toRelationBody(makeRelationship())).toEqual({
            id: 'rel1',
            name: 'orders_user_id_fk',
            sourceTableId: 'orders',
            sourceFieldId: 'o_user',
            targetTableId: 'users',
            targetFieldId: 'u_id',
            sourceCardinality: 'many',
            targetCardinality: 'one',
        });
    });

    it('retire les schémas et la date de création, qui restent locaux', () => {
        const body = toRelationBody(makeRelationship());
        expect('sourceSchema' in body).toBe(false);
        expect('targetSchema' in body).toBe(false);
        expect('createdAt' in body).toBe(false);
    });

    it('ne modifie pas la relation reçue', () => {
        const relationship = makeRelationship();
        const copy = structuredClone(relationship);
        toRelationBody(relationship);
        expect(relationship).toEqual(copy);
    });

    it('conserve les cardinalités d’une relation many → one, déjà dans le bon sens', () => {
        const body = toRelationBody(
            makeRelationship({
                sourceCardinality: 'many',
                targetCardinality: 'one',
            })
        );
        expect(body.sourceCardinality).toBe('many');
        expect(body.targetCardinality).toBe('one');
    });
});

describe('orientRelationshipForServer', () => {
    // makeRelationship : source = orders.user_id (many), cible = users.id (one).
    it('many → one : la clé étrangère est déjà la source, rien ne change', () => {
        const relationship = makeRelationship();
        expect(orientRelationshipForServer(relationship)).toEqual(relationship);
    });

    it('one → one (défaut de l’éditeur) : la clé étrangère est sur la cible, la relation est retournée', () => {
        const oriented = orientRelationshipForServer(
            makeRelationship({
                sourceTableId: 'users',
                sourceFieldId: 'u_id',
                sourceSchema: 'a',
                targetTableId: 'orders',
                targetFieldId: 'o_user',
                targetSchema: 'b',
                sourceCardinality: 'one',
                targetCardinality: 'one',
            })
        );

        expect(oriented).toMatchObject({
            sourceTableId: 'orders',
            sourceFieldId: 'o_user',
            sourceSchema: 'b',
            targetTableId: 'users',
            targetFieldId: 'u_id',
            targetSchema: 'a',
            sourceCardinality: 'one',
            targetCardinality: 'one',
        });
    });

    it('one → many : la clé étrangère est sur la cible, les cardinalités suivent les colonnes', () => {
        const oriented = orientRelationshipForServer(
            makeRelationship({
                sourceTableId: 'users',
                sourceFieldId: 'u_id',
                targetTableId: 'orders',
                targetFieldId: 'o_user',
                sourceCardinality: 'one',
                targetCardinality: 'many',
            })
        );

        expect(oriented.sourceFieldId).toBe('o_user');
        expect(oriented.targetFieldId).toBe('u_id');
        expect(oriented.sourceCardinality).toBe('many');
        expect(oriented.targetCardinality).toBe('one');
    });

    it('many → many : pas de côté de clé étrangère, la relation part telle quelle', () => {
        const relationship = makeRelationship({
            sourceCardinality: 'many',
            targetCardinality: 'many',
        });
        expect(orientRelationshipForServer(relationship)).toEqual(relationship);
    });

    it('ne modifie pas la relation reçue', () => {
        const relationship = makeRelationship({
            sourceCardinality: 'one',
            targetCardinality: 'one',
        });
        const copy = structuredClone(relationship);
        orientRelationshipForServer(relationship);
        expect(relationship).toEqual(copy);
    });

    it('garde l’identifiant et le nom', () => {
        const oriented = orientRelationshipForServer(
            makeRelationship({
                sourceCardinality: 'one',
                targetCardinality: 'one',
            })
        );
        expect(oriented.id).toBe('rel1');
        expect(oriented.name).toBe('orders_user_id_fk');
    });

    it('retourner deux fois redonne la relation de départ', () => {
        const relationship = makeRelationship({
            sourceCardinality: 'one',
            targetCardinality: 'many',
        });
        const twice = orientRelationshipForServer(
            orientRelationshipForServer(relationship)
        );
        // Après un retournement, la clé étrangère est sur la source (many → one) : stable.
        expect(twice).toEqual(orientRelationshipForServer(relationship));
    });
});

describe('toRelationBody (sens)', () => {
    it('envoie la clé étrangère en source pour une relation one → one', () => {
        const body = toRelationBody(
            makeRelationship({
                sourceTableId: 'users',
                sourceFieldId: 'u_id',
                targetTableId: 'orders',
                targetFieldId: 'o_user',
                sourceCardinality: 'one',
                targetCardinality: 'one',
            })
        );

        expect(body.sourceFieldId).toBe('o_user');
        expect(body.targetFieldId).toBe('u_id');
    });
});

describe('postRelation', () => {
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

    const created = (overrides: Record<string, unknown> = {}) => ({
        relation: toRelationBody(makeRelationship()),
        numero_sequence: 4,
        avertissements: [],
        ...overrides,
    });

    it('envoie un POST sur /api/projets/{id}/relations avec le jeton et le corps', async () => {
        fetchMock.mockResolvedValue(jsonResponse(created(), 201));

        await postRelation('diag-1', makeRelationship());

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('http://api.test/api/projets/diag-1/relations');
        expect(init.method).toBe('POST');
        expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
        expect(init.headers['Content-Type']).toBe('application/json');
        expect(JSON.parse(init.body)).toEqual(
            toRelationBody(makeRelationship())
        );
    });

    it("encode l'identifiant du projet dans l'URL", async () => {
        fetchMock.mockResolvedValue(jsonResponse(created(), 201));

        await postRelation('a/b c', makeRelationship());

        expect(fetchMock.mock.calls[0][0]).toBe(
            'http://api.test/api/projets/a%2Fb%20c/relations'
        );
    });

    it("n'envoie pas de paramètre de requête", async () => {
        fetchMock.mockResolvedValue(jsonResponse(created(), 201));

        await postRelation('diag-1', makeRelationship());

        expect(String(fetchMock.mock.calls[0][0])).not.toContain('?');
    });

    it('renvoie { relation, numero_sequence, avertissements }', async () => {
        const avertissements = [
            {
                code: 'RELATION_EN_DOUBLE',
                message: 'Une relation existe déjà entre ces colonnes',
                id_element: 'rel0',
            },
        ];
        fetchMock.mockResolvedValue(
            jsonResponse(created({ numero_sequence: 9, avertissements }), 201)
        );

        const response = await postRelation('diag-1', makeRelationship());

        expect(response.numero_sequence).toBe(9);
        expect(response.relation.id).toBe('rel1');
        expect(response.avertissements).toEqual(avertissements);
    });

    it.each([
        [401, 'unauthenticated'],
        [403, 'forbidden'],
        [422, 'validation'],
    ] as const)(
        'un %i devient une ApiError de statut %i, de type « %s »',
        async (status, kind) => {
            fetchMock.mockResolvedValue(
                jsonResponse({ detail: 'Refus' }, status)
            );

            const error = await rejection(
                postRelation('diag-1', makeRelationship())
            );

            expect(error).toBeInstanceOf(ApiError);
            expect(error.status).toBe(status);
            expect(getRelationApiErrorKind(error)).toBe(kind);
        }
    );

    it('un réseau coupé donne une ApiError de statut 0', async () => {
        fetchMock.mockRejectedValue(new TypeError('offline'));

        const error = await rejection(
            postRelation('diag-1', makeRelationship())
        );

        expect(error).toBeInstanceOf(ApiError);
        expect(error.status).toBe(0);
    });
});

describe('getRelationApiErrorKind', () => {
    const error = (status: number) =>
        new ApiError({ status, message: `HTTP ${status}` });

    it.each([
        [0, 'network'],
        [401, 'unauthenticated'],
        [403, 'forbidden'],
        [422, 'validation'],
        [500, 'unknown'],
        [409, 'unknown'],
    ] as const)('statut %i : %s', (status, kind) => {
        expect(getRelationApiErrorKind(error(status))).toBe(kind);
    });

    it('un 404 (route absente, mauvais proxy) est une erreur inconnue : le contrat du CU 2.4 ne le prévoit pas', () => {
        expect(getRelationApiErrorKind(error(404))).toBe('unknown');
    });

    it('une erreur qui n’est pas une ApiError est inconnue', () => {
        expect(getRelationApiErrorKind(new Error('boom'))).toBe('unknown');
        expect(getRelationApiErrorKind(undefined)).toBe('unknown');
        expect(getRelationApiErrorKind('oups')).toBe('unknown');
    });
});

describe('describeRelationApiError', () => {
    it('donne les clés de traduction du CU 2.4', () => {
        const description = describeRelationApiError(
            new ApiError({ status: 403, message: 'HTTP 403' })
        );

        expect(description).toEqual({
            kind: 'forbidden',
            titleKey: 'api_errors.relation_create.title',
            descriptionKey: 'api_errors.relation_create.forbidden',
            serverMessage: undefined,
        });
    });

    it('reprend le motif exact du serveur pour un 422', () => {
        const description = describeRelationApiError(
            new ApiError({
                status: 422,
                message: 'HTTP 422',
                details: {
                    detail: 'La colonne cible doit être clé primaire ou unique',
                },
            })
        );

        expect(description.kind).toBe('validation');
        expect(description.serverMessage).toBe(
            'La colonne cible doit être clé primaire ou unique'
        );
    });

    it('lit aussi le message du format de validation FastAPI', () => {
        const description = describeRelationApiError(
            new ApiError({
                status: 422,
                message: 'HTTP 422',
                details: {
                    detail: [{ msg: 'Input should be one or many' }],
                },
            })
        );

        expect(description.serverMessage).toBe('Input should be one or many');
    });

    it("n'expose pas de motif serveur hors 422", () => {
        const description = describeRelationApiError(
            new ApiError({
                status: 403,
                message: 'HTTP 403',
                details: { detail: 'Interdit' },
            })
        );

        expect(description.serverMessage).toBeUndefined();
    });

    it('une erreur quelconque donne la clé « unknown »', () => {
        expect(describeRelationApiError(new Error('x')).descriptionKey).toBe(
            'api_errors.relation_create.unknown'
        );
    });
});

describe('limitRelationName', () => {
    it('laisse un nom valide inchangé', () => {
        expect(limitRelationName('orders_user_id_fk')).toBe(
            'orders_user_id_fk'
        );
    });

    it('accepte exactement 63 octets', () => {
        const name = 'a'.repeat(63);
        expect(limitRelationName(name)).toBe(name);
    });

    it('coupe à 63 octets', () => {
        expect(limitRelationName('a'.repeat(80))).toBe('a'.repeat(63));
    });

    it('compte les octets, pas les caractères (un « é » en pèse 2)', () => {
        const result = limitRelationName('é'.repeat(40));
        expect(new TextEncoder().encode(result).length).toBeLessThanOrEqual(63);
        expect(result).toBe('é'.repeat(31));
    });

    it('ne coupe jamais un caractère en deux', () => {
        const result = limitRelationName(`${'a'.repeat(62)}é`);
        expect(result).toBe('a'.repeat(62));
    });

    it('retire les espaces laissés au bord par la coupe', () => {
        expect(limitRelationName(`${'a'.repeat(62)} suite`)).toBe(
            'a'.repeat(62)
        );
    });

    it('retire les espaces de bord', () => {
        expect(limitRelationName('  fk  ')).toBe('fk');
    });
});

describe('areFieldTypesLinkable (CU 2.4)', () => {
    const integer = { id: 'integer', name: 'integer' };
    const varchar = { id: 'varchar', name: 'varchar' };

    afterEach(() => {
        mockEnv.API_URL = '';
    });

    it('mode API : propose de relier des types incompatibles, le serveur juge', () => {
        mockEnv.API_URL = '/';
        expect(
            areFieldTypesLinkable(integer, varchar, DatabaseType.POSTGRESQL)
        ).toBe(true);
    });

    it('mode API : des types identiques restent proposés', () => {
        mockEnv.API_URL = '/';
        expect(
            areFieldTypesLinkable(integer, integer, DatabaseType.GENERIC)
        ).toBe(true);
    });

    it('mode local : garde la règle de ChartDB (types incompatibles refusés)', () => {
        mockEnv.API_URL = '';
        expect(
            areFieldTypesLinkable(integer, varchar, DatabaseType.POSTGRESQL)
        ).toBe(false);
        expect(
            areFieldTypesLinkable(integer, integer, DatabaseType.POSTGRESQL)
        ).toBe(true);
    });
});

describe('deleteRelation', () => {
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

    it('envoie un DELETE sur /api/projets/{id}/relations/{id_relation}, sans corps', async () => {
        fetchMock.mockResolvedValue(
            jsonResponse({ id_relation: 'rel1', numero_sequence: 7 })
        );

        const response = await deleteRelation('diag-1', 'rel1');

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('http://api.test/api/projets/diag-1/relations/rel1');
        expect(init.method).toBe('DELETE');
        expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
        expect(init.body).toBeUndefined();
        expect(response).toEqual({ id_relation: 'rel1', numero_sequence: 7 });
    });

    it("encode les identifiants du projet et de la relation dans l'URL", async () => {
        fetchMock.mockResolvedValue(
            jsonResponse({ id_relation: 'r/1', numero_sequence: 1 })
        );

        await deleteRelation('a/b c', 'r/1');

        expect(fetchMock.mock.calls[0][0]).toBe(
            'http://api.test/api/projets/a%2Fb%20c/relations/r%2F1'
        );
    });

    it('rejette avec une ApiError portant le statut du serveur', async () => {
        fetchMock.mockResolvedValue(
            jsonResponse(
                { detail: 'Relation introuvable dans ce projet.' },
                404
            )
        );

        const error = await rejection(deleteRelation('diag-1', 'rel1'));

        expect(error).toBeInstanceOf(ApiError);
        expect(error.status).toBe(404);
        expect(isRelationNotFound(error)).toBe(true);
    });
});

describe('describeRelationDeleteApiError', () => {
    const apiError = (status: number) =>
        new ApiError({ status, message: `HTTP ${status}` });

    it.each([
        [0, 'network'],
        [401, 'unauthenticated'],
        [403, 'forbidden'],
        [422, 'unknown'],
        [500, 'unknown'],
    ] as const)('statut %s : cas « %s »', (status, kind) => {
        expect(describeRelationDeleteApiError(apiError(status))).toEqual({
            kind,
            titleKey: 'api_errors.relation_delete.title',
            descriptionKey: `api_errors.relation_delete.${kind}`,
        });
    });

    it("une erreur qui n'est pas une ApiError est « unknown »", () => {
        expect(describeRelationDeleteApiError(new Error('x')).kind).toBe(
            'unknown'
        );
    });

    // Erreur telle que buildError la construit à partir du corps reçu.
    const withDetail = (status: number, detail: string) =>
        new ApiError({ status, message: detail, details: { detail } });

    it("isRelationNotFound n'accepte que le 404 avec un motif du back", () => {
        expect(
            isRelationNotFound(
                withDetail(404, 'Relation introuvable dans ce projet.')
            )
        ).toBe(true);
        expect(isRelationNotFound(apiError(403))).toBe(false);
        expect(isRelationNotFound(new Error('404'))).toBe(false);
    });

    it.each([
        [
            '404 par défaut de FastAPI (route absente)',
            withDetail(404, 'Not Found'),
        ],
        ['404 sans corps JSON (proxy)', apiError(404)],
        ['405 (route sans DELETE)', withDetail(405, 'Method Not Allowed')],
    ])('%s : route absente, pas une relation déjà supprimée', (_cas, error) => {
        expect(isRelationRouteMissing(error)).toBe(true);
        expect(isRelationNotFound(error)).toBe(false);
        expect(describeRelationDeleteApiError(error).kind).toBe('unavailable');
    });

    it("un 404 avec un motif du back n'est pas une route absente", () => {
        const error = withDetail(404, 'Relation introuvable dans ce projet.');
        expect(isRelationRouteMissing(error)).toBe(false);
        expect(describeRelationDeleteApiError(error).kind).toBe('unknown');
    });

    it('les autres statuts ne sont pas une route absente', () => {
        expect(isRelationRouteMissing(apiError(403))).toBe(false);
        expect(isRelationRouteMissing(apiError(500))).toBe(false);
        expect(isRelationRouteMissing(new Error('404'))).toBe(false);
    });
});

describe('uniqueRelationName (RG-10)', () => {
    it('garde un nom libre tel quel', () => {
        expect(uniqueRelationName('users_id_fk', ['orders_id_fk'])).toBe(
            'users_id_fk'
        );
    });

    it('ajoute _2 à un nom déjà pris, puis _3', () => {
        expect(uniqueRelationName('users_id_fk', ['users_id_fk'])).toBe(
            'users_id_fk_2'
        );
        expect(
            uniqueRelationName('users_id_fk', ['users_id_fk', 'users_id_fk_2'])
        ).toBe('users_id_fk_3');
    });

    it('compare sans tenir compte de la casse, comme le serveur', () => {
        expect(uniqueRelationName('users_id_fk', ['USERS_ID_FK'])).toBe(
            'users_id_fk_2'
        );
    });

    it('coupe la base pour que le nom suffixé tienne en 63 octets', () => {
        const base = 'T'.repeat(70);
        const first = uniqueRelationName(base, []);
        expect(first).toBe('T'.repeat(63));

        const second = uniqueRelationName(base, [first]);
        expect(second).toBe(`${'T'.repeat(61)}_2`);
        expect(new TextEncoder().encode(second).length).toBe(63);
    });

    it('limitRelationName accepte une limite plus courte', () => {
        expect(limitRelationName('abcdef', 3)).toBe('abc');
    });
});

describe('defaultRelationName', () => {
    const names: Record<string, string> = {
        commandes: 'commandes',
        'commandes.c_client': 'client_id',
        clients: 'clients',
        'clients.cl_id': 'id',
    };
    const getName = (tableId: string, fieldId?: string) =>
        names[fieldId ? `${tableId}.${fieldId}` : tableId] ?? '';

    it('many → one : <table FK>_<colonne FK>_<table référencée>_<colonne référencée>_fk', () => {
        expect(
            defaultRelationName(
                {
                    sourceTableId: 'commandes',
                    sourceFieldId: 'c_client',
                    targetTableId: 'clients',
                    targetFieldId: 'cl_id',
                    sourceCardinality: 'many',
                    targetCardinality: 'one',
                },
                getName
            )
        ).toBe('commandes_client_id_clients_id_fk');
    });

    it('one → one (défaut de l’éditeur) : la clé étrangère, côté cible, vient en premier', () => {
        expect(
            defaultRelationName(
                {
                    sourceTableId: 'clients',
                    sourceFieldId: 'cl_id',
                    targetTableId: 'commandes',
                    targetFieldId: 'c_client',
                    sourceCardinality: 'one',
                    targetCardinality: 'one',
                },
                getName
            )
        ).toBe('commandes_client_id_clients_id_fk');
    });

    const longRelation = (targetTable: string) =>
        defaultRelationName(
            {
                sourceTableId: 'src',
                sourceFieldId: 'f',
                targetTableId: targetTable,
                targetFieldId: 'g',
                sourceCardinality: 'many',
                targetCardinality: 'one',
            },
            (tableId, fieldId) => (fieldId ? fieldId : tableId)
        );

    it('au-delà de 63 octets : coupé, avec une empreinte avant _fk', () => {
        const name = longRelation(`${'t'.repeat(80)}_a`);
        expect(new TextEncoder().encode(name).length).toBeLessThanOrEqual(63);
        expect(name).toMatch(/^src_f_t+_[0-9a-f]{8}_fk$/);
    });

    it('deux noms longs qui commencent pareil restent distincts', () => {
        const a = longRelation(`${'t'.repeat(80)}_a`);
        const b = longRelation(`${'t'.repeat(80)}_b`);
        expect(a).not.toBe(b);
        expect(a.slice(0, 40)).toBe(b.slice(0, 40));
    });

    it('compte les octets d’un nom accentué', () => {
        const name = longRelation('é'.repeat(40));
        expect(new TextEncoder().encode(name).length).toBeLessThanOrEqual(63);
        expect(name.endsWith('_fk')).toBe(true);
    });

    it('un nom court reste tel quel, sans empreinte', () => {
        expect(longRelation('t')).toBe('src_f_t_g_fk');
    });
});

// Relation dans le sens du serveur : la clé étrangère est en source.
const manyToOne = (overrides: Partial<DBRelationship> = {}) =>
    makeRelationship(overrides);
const oneToOneServer = (overrides: Partial<DBRelationship> = {}) =>
    makeRelationship({
        sourceCardinality: 'one',
        targetCardinality: 'one',
        ...overrides,
    });

describe('toRelationUpdateBody (CU 2.4, suite)', () => {
    it('renommage d’une 1:1 déjà dans le sens du serveur : elle n’est pas retournée', () => {
        const previous = oneToOneServer();
        const body = toRelationUpdateBody(previous, {
            ...previous,
            name: 'nouveau',
        });
        expect(body).toEqual({
            id: 'rel1',
            name: 'nouveau',
            sourceTableId: 'orders',
            sourceFieldId: 'o_user',
            targetTableId: 'users',
            targetFieldId: 'u_id',
            sourceCardinality: 'one',
            targetCardinality: 'one',
        });
    });

    it('renommage d’une N:1 : tables et colonnes inchangées', () => {
        const previous = manyToOne();
        const body = toRelationUpdateBody(previous, {
            ...previous,
            name: 'x',
        });
        expect(body.sourceTableId).toBe('orders');
        expect(body.targetTableId).toBe('users');
        expect(body.sourceCardinality).toBe('many');
    });

    it('renommage d’une N:N : part telle quelle', () => {
        const previous = makeRelationship({
            sourceCardinality: 'many',
            targetCardinality: 'many',
        });
        const body = toRelationUpdateBody(previous, {
            ...previous,
            name: 'x',
        });
        expect(body.sourceTableId).toBe('orders');
        expect(body.targetTableId).toBe('users');
    });

    it('N:1 → 1:1 : la clé étrangère reste sur la même table', () => {
        const previous = manyToOne();
        const body = toRelationUpdateBody(previous, {
            ...previous,
            sourceCardinality: 'one',
            targetCardinality: 'one',
        });
        expect(body.sourceTableId).toBe('orders');
        expect(body.sourceCardinality).toBe('one');
        expect(body.targetCardinality).toBe('one');
    });

    it('1:1 → N:1 : la clé étrangère reste sur la même table', () => {
        const previous = oneToOneServer();
        const body = toRelationUpdateBody(previous, {
            ...previous,
            sourceCardinality: 'many',
            targetCardinality: 'one',
        });
        expect(body.sourceTableId).toBe('orders');
        expect(body.sourceCardinality).toBe('many');
    });

    it('N:N → N:1 : la clé étrangère apparaît sur la source du serveur', () => {
        const previous = makeRelationship({
            sourceCardinality: 'many',
            targetCardinality: 'many',
        });
        const body = toRelationUpdateBody(previous, {
            ...previous,
            targetCardinality: 'one',
        });
        expect(body.sourceTableId).toBe('orders');
        expect(body.sourceCardinality).toBe('many');
        expect(body.targetCardinality).toBe('one');
    });

    it('N:1 → N:N : la clé étrangère disparaît, tables inchangées', () => {
        const previous = manyToOne();
        const body = toRelationUpdateBody(previous, {
            ...previous,
            targetCardinality: 'many',
        });
        expect(body.sourceTableId).toBe('orders');
        expect(body.targetCardinality).toBe('many');
    });

    it('N:1 → 1:N sans échange de tables : la relation part retournée (le serveur refuse, 422)', () => {
        const previous = manyToOne();
        const body = toRelationUpdateBody(previous, {
            ...previous,
            sourceCardinality: 'one',
            targetCardinality: 'many',
        });
        expect(body.sourceTableId).toBe('users');
        expect(body.targetTableId).toBe('orders');
    });

    it('« Échanger les tables » sur une 1:1 : les extrémités sont inversées (422 attendu)', () => {
        const previous = oneToOneServer();
        const body = toRelationUpdateBody(previous, {
            ...previous,
            sourceTableId: 'users',
            sourceFieldId: 'u_id',
            targetTableId: 'orders',
            targetFieldId: 'o_user',
        });
        expect(body.sourceTableId).toBe('users');
        expect(body.targetTableId).toBe('orders');
    });

    it('1:N d’ChartDB (clé étrangère sur la cible) → 1:1 : le sens du serveur est conservé', () => {
        const previous = makeRelationship({
            sourceTableId: 'users',
            sourceFieldId: 'u_id',
            targetTableId: 'orders',
            targetFieldId: 'o_user',
            sourceCardinality: 'one',
            targetCardinality: 'many',
        });
        const body = toRelationUpdateBody(previous, {
            ...previous,
            targetCardinality: 'one',
        });
        expect(body.sourceTableId).toBe('orders');
        expect(body.targetTableId).toBe('users');
    });

    it('garde l’identifiant, ne garde que les champs du contrat, ne modifie rien', () => {
        const previous = manyToOne();
        const next = { ...previous, name: 'x' };
        const copy = structuredClone(previous);
        const body = toRelationUpdateBody(previous, next);
        expect(Object.keys(body).sort()).toEqual(
            [
                'id',
                'name',
                'sourceCardinality',
                'sourceFieldId',
                'sourceTableId',
                'targetCardinality',
                'targetFieldId',
                'targetTableId',
            ].sort()
        );
        expect(previous).toEqual(copy);
    });
});

describe('isRelationBodyUnchanged', () => {
    it('mêmes valeurs : rien à envoyer', () => {
        const previous = manyToOne();
        expect(
            isRelationBodyUnchanged(
                previous,
                toRelationUpdateBody(previous, { ...previous })
            )
        ).toBe(true);
    });

    it('une relation 1:N d’ChartDB est comparée dans le sens du serveur', () => {
        const previous = makeRelationship({
            sourceTableId: 'users',
            sourceFieldId: 'u_id',
            targetTableId: 'orders',
            targetFieldId: 'o_user',
            sourceCardinality: 'one',
            targetCardinality: 'many',
        });
        expect(toServerRelationBody(previous).sourceTableId).toBe('orders');
        expect(
            isRelationBodyUnchanged(
                previous,
                toRelationUpdateBody(previous, { ...previous })
            )
        ).toBe(true);
    });

    it('un nouveau nom est un changement', () => {
        const previous = manyToOne();
        expect(
            isRelationBodyUnchanged(
                previous,
                toRelationUpdateBody(previous, { ...previous, name: 'autre' })
            )
        ).toBe(false);
    });

    it('de nouvelles cardinalités sont un changement', () => {
        const previous = manyToOne();
        expect(
            isRelationBodyUnchanged(
                previous,
                toRelationUpdateBody(previous, {
                    ...previous,
                    targetCardinality: 'many',
                })
            )
        ).toBe(false);
    });
});

describe('putRelation', () => {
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

    it('envoie un PUT sur /api/projets/{id}/relations/{id_relation} avec le jeton et la relation entière', async () => {
        const body = toRelationBody(manyToOne());
        fetchMock.mockResolvedValue(
            jsonResponse({
                relation: body,
                numero_sequence: 7,
                avertissements: [],
            })
        );

        const response = await putRelation('p1', 'rel1', body);

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('http://api.test/api/projets/p1/relations/rel1');
        expect(init.method).toBe('PUT');
        expect(init.headers.Authorization).toBe(`Bearer ${JETON}`);
        expect(JSON.parse(init.body)).toEqual(body);
        expect(response.numero_sequence).toBe(7);
        expect(response.avertissements).toEqual([]);
    });

    it('encode les identifiants dans l’URL', async () => {
        fetchMock.mockResolvedValue(
            jsonResponse({
                relation: {},
                numero_sequence: 1,
                avertissements: [],
            })
        );
        await putRelation('p/1', 'r?1', toRelationBody(manyToOne()));
        expect(fetchMock.mock.calls[0][0]).toBe(
            'http://api.test/api/projets/p%2F1/relations/r%3F1'
        );
    });

    it('rejette avec une ApiError portant le statut du serveur', async () => {
        fetchMock.mockResolvedValue(
            jsonResponse({ detail: 'Nom déjà utilisé.' }, 422)
        );
        const error = await rejection(
            putRelation('p1', 'rel1', toRelationBody(manyToOne()))
        );
        expect(error.status).toBe(422);
    });
});

describe('describeRelationUpdateApiError', () => {
    const kindOf = (error: unknown) =>
        describeRelationUpdateApiError(error).kind;
    const err = (status: number, detail?: string) =>
        new ApiError({
            status,
            message: `HTTP ${status}`,
            details: detail === undefined ? undefined : { detail },
        });

    it.each([
        [0, 'network'],
        [401, 'unauthenticated'],
        [403, 'forbidden'],
        [422, 'validation'],
        [500, 'unknown'],
    ] as const)('statut %s → %s', (status, kind) => {
        expect(kindOf(err(status))).toBe(kind);
    });

    it('404 avec motif du back : relation introuvable', () => {
        expect(kindOf(err(404, 'Relation introuvable dans ce projet.'))).toBe(
            'not_found'
        );
    });

    it('404 « Not Found » de FastAPI et 405 : route absente', () => {
        expect(kindOf(err(404, 'Not Found'))).toBe('unavailable');
        expect(kindOf(err(405))).toBe('unavailable');
    });

    it('reprend le motif exact du serveur pour un 422 seulement', () => {
        expect(
            describeRelationUpdateApiError(err(422, 'Nom déjà utilisé.'))
                .serverMessage
        ).toBe('Nom déjà utilisé.');
        expect(
            describeRelationUpdateApiError(err(403, 'x')).serverMessage
        ).toBeUndefined();
    });

    it('donne les clés de traduction du CU', () => {
        expect(describeRelationUpdateApiError(err(403))).toMatchObject({
            titleKey: 'api_errors.relation_update.title',
            descriptionKey: 'api_errors.relation_update.forbidden',
        });
    });

    it('une erreur qui n’est pas une ApiError est « unknown »', () => {
        expect(kindOf(new Error('x'))).toBe('unknown');
    });
});
