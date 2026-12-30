import type { Cardinality, DBRelationship } from '@/lib/domain/db-relationship';
import type { DatabaseType } from '@/lib/domain/database-type';
import {
    areFieldTypesCompatible,
    type DataType,
} from '@/lib/data/data-types/data-types';
import {
    ApiError,
    apiRequest,
    getServerMessage,
    isApiConfigured,
} from './http-client';
import { getMainDetenueMessage } from './http-core';
import { MAX_NAME_LENGTH, type TableAvertissement } from './tables-api';

/**
 * L'éditeur peut-il proposer de relier ces deux colonnes ?
 *  - mode local : règle de ChartDB d'origine (types compatibles seulement) ;
 *  - mode API (CU 2.4) : toujours. L'éditeur ne contrôle rien (EX-05, P2) :
 *    le serveur juge, et des types incompatibles donnent un 201 avec
 *    l'avertissement TYPE_INCOMPATIBLE, pas un blocage dans l'éditeur.
 */
export const areFieldTypesLinkable = (
    sourceType: DataType,
    targetType: DataType,
    databaseType: DatabaseType
): boolean =>
    isApiConfigured() ||
    // areFieldTypesCompatible (ChartDB) peut renvoyer undefined pour « non ».
    Boolean(areFieldTypesCompatible(sourceType, targetType, databaseType));

/**
 * Corps de POST /api/projets/{id}/relations (CU 2.4) : l'objet DBRelationship
 * de ChartDB, réduit aux champs du contrat (sans schémas ni date de création).
 */
export interface PostRelationBody {
    id: string;
    name: string;
    sourceTableId: string;
    sourceFieldId: string;
    targetTableId: string;
    targetFieldId: string;
    sourceCardinality: Cardinality;
    targetCardinality: Cardinality;
}

/** Même objet métier que pour les tables : `{code, message, id_element}`. */
export type RelationAvertissement = TableAvertissement;

export interface PostRelationResponse {
    relation: PostRelationBody;
    numero_sequence: number;
    /** Liste vide s'il n'y a rien à signaler. */
    avertissements: RelationAvertissement[];
}

/**
 * Sens de la relation attendu par le contrat du CU 2.4 : la source est la
 * colonne qui porte la clé étrangère, la cible la colonne référencée (clé
 * primaire ou unique, RG-13).
 *
 * ChartDB décide du côté de la clé étrangère par les cardinalités, comme son
 * export SQL : la clé étrangère est du côté « many » (la source pour
 * many → one), et sinon sur la cible (one → one, le défaut de l'éditeur, et
 * one → many). Si elle est sur la cible, la relation est retournée avant
 * l'envoi : tables, colonnes et cardinalités changent de côté ensemble.
 * many → many n'a pas de côté (pas de clé étrangère) : elle part telle quelle.
 */
export const orientRelationshipForServer = (
    relationship: DBRelationship
): DBRelationship => {
    const { sourceCardinality, targetCardinality } = relationship;
    const foreignKeyOnSource =
        sourceCardinality === 'many' && targetCardinality === 'one';
    const manyToMany =
        sourceCardinality === 'many' && targetCardinality === 'many';
    if (foreignKeyOnSource || manyToMany) {
        return relationship;
    }
    return {
        ...relationship,
        sourceSchema: relationship.targetSchema,
        sourceTableId: relationship.targetTableId,
        sourceFieldId: relationship.targetFieldId,
        sourceCardinality: relationship.targetCardinality,
        targetSchema: relationship.sourceSchema,
        targetTableId: relationship.sourceTableId,
        targetFieldId: relationship.sourceFieldId,
        targetCardinality: relationship.sourceCardinality,
    };
};

/**
 * Champs du contrat uniquement : l'état local garde le reste (schémas, date).
 * La relation est orientée comme le serveur l'attend (voir
 * orientRelationshipForServer).
 */
export const toRelationBody = (
    relationship: DBRelationship
): PostRelationBody => {
    const oriented = orientRelationshipForServer(relationship);
    return {
        id: oriented.id,
        name: oriented.name,
        sourceTableId: oriented.sourceTableId,
        sourceFieldId: oriented.sourceFieldId,
        targetTableId: oriented.targetTableId,
        targetFieldId: oriented.targetFieldId,
        sourceCardinality: oriented.sourceCardinality,
        targetCardinality: oriented.targetCardinality,
    };
};

/**
 * POST /api/projets/{id}/relations. En mode API, l'id du diagramme est l'id du
 * projet. Contrat : document CU 2.4.
 */
export const postRelation = (
    projetId: string,
    relationship: DBRelationship,
    signal?: AbortSignal
): Promise<PostRelationResponse> =>
    apiRequest<PostRelationResponse>(
        `/api/projets/${encodeURIComponent(projetId)}/relations`,
        { method: 'POST', body: toRelationBody(relationship), signal }
    );

/** Corps de PUT /api/projets/{id}/relations/{id_relation} : la relation entière (CU 2.4, suite). */
export type PutRelationBody = PostRelationBody;

export interface PutRelationResponse {
    relation: PostRelationBody;
    numero_sequence: number;
    /** CLE_ETRANGERE_AJOUTEE, CLE_ETRANGERE_RETIREE, TYPE_INCOMPATIBLE… Liste vide si rien à signaler. */
    avertissements: RelationAvertissement[];
}

/** Champs du contrat, tels quels : sans retourner la relation. */
const pickRelationBody = (relationship: DBRelationship): PostRelationBody => ({
    id: relationship.id,
    name: relationship.name,
    sourceTableId: relationship.sourceTableId,
    sourceFieldId: relationship.sourceFieldId,
    targetTableId: relationship.targetTableId,
    targetFieldId: relationship.targetFieldId,
    sourceCardinality: relationship.sourceCardinality,
    targetCardinality: relationship.targetCardinality,
});

const isSymmetric = (
    relationship: Pick<
        DBRelationship,
        'sourceCardinality' | 'targetCardinality'
    >
): boolean => relationship.sourceCardinality === relationship.targetCardinality;

/**
 * Relation telle que le serveur la connaît. Une relation asymétrique (1:N,
 * N:1) est orientée clé étrangère en source. Une relation 1:1 ou N:N est déjà
 * dans le sens du serveur : l'éditeur la garde ainsi après la création
 * (createRelationship) ou l'ouverture du projet. La retourner à nouveau ferait
 * croire au serveur à un changement de côté (422).
 */
export const toServerRelationBody = (
    relationship: DBRelationship
): PutRelationBody =>
    pickRelationBody(
        isSymmetric(relationship)
            ? relationship
            : orientRelationshipForServer(relationship)
    );

/**
 * Corps du PUT (CU 2.4, suite) : la relation entière après changement. Les
 * tables et colonnes ne sont jamais modifiées par le serveur, il les compare à
 * celles enregistrées : un changement de côté de la clé étrangère part tel
 * quel et reçoit un 422.
 *  - nouvelle relation asymétrique : orientée clé étrangère en source ;
 *  - nouvelle relation 1:1 ou N:N : tables et colonnes enregistrées (sauf si
 *    l'éditeur a échangé les extrémités : le serveur doit alors refuser).
 * L'identifiant est toujours celui de la relation d'origine.
 */
export const toRelationUpdateBody = (
    previous: DBRelationship,
    next: DBRelationship
): PutRelationBody => {
    const stored = toServerRelationBody(previous);
    let body: PutRelationBody;
    if (!isSymmetric(next)) {
        body = pickRelationBody(orientRelationshipForServer(next));
    } else {
        const swapped =
            next.sourceFieldId !== previous.sourceFieldId ||
            next.sourceTableId !== previous.sourceTableId;
        const tables = swapped ? pickRelationBody(next) : stored;
        body = {
            ...tables,
            name: next.name,
            sourceCardinality: next.sourceCardinality,
            targetCardinality: next.targetCardinality,
        };
    }
    return { ...body, id: previous.id };
};

/** Le corps envoyé ne change rien à la relation enregistrée : aucun appel. */
export const isRelationBodyUnchanged = (
    previous: DBRelationship,
    body: PutRelationBody
): boolean => {
    const stored = toServerRelationBody(previous);
    return (Object.keys(stored) as (keyof PutRelationBody)[]).every(
        (key) => stored[key] === body[key]
    );
};

/**
 * PUT /api/projets/{id}/relations/{id_relation} (CU 2.4, suite) : modifie le
 * nom et les cardinalités. La relation entière est envoyée.
 */
export const putRelation = (
    projetId: string,
    relationId: string,
    body: PutRelationBody,
    signal?: AbortSignal
): Promise<PutRelationResponse> =>
    apiRequest<PutRelationResponse>(
        `/api/projets/${encodeURIComponent(projetId)}/relations/${encodeURIComponent(relationId)}`,
        { method: 'PUT', body, signal }
    );

/** Réponse de DELETE /api/projets/{id}/relations/{id_relation}. */
export interface DeleteRelationResponse {
    id_relation: string;
    numero_sequence: number;
}

/**
 * DELETE /api/projets/{id}/relations/{id_relation} (suite du CU 2.4) : retire
 * la relation du schéma du projet. Un seul appel, sans confirmation.
 */
export const deleteRelation = (
    projetId: string,
    relationId: string,
    signal?: AbortSignal
): Promise<DeleteRelationResponse> =>
    apiRequest<DeleteRelationResponse>(
        `/api/projets/${encodeURIComponent(projetId)}/relations/${encodeURIComponent(relationId)}`,
        { method: 'DELETE', signal }
    );

/** Motif renvoyé par FastAPI (Starlette) quand aucune route ne répond à l'URL. */
const FASTAPI_ROUTE_NOT_FOUND = 'Not Found';

/**
 * La route de suppression n'existe pas sur ce serveur : rien n'a été supprimé.
 *  - 405 : l'URL existe, mais pas pour DELETE ;
 *  - 404 sans motif métier : réponse par défaut de FastAPI (`{"detail": "Not
 *    Found"}`, back qui n'a pas encore la route) ou d'un proxy (corps non
 *    JSON, sans `detail`).
 */
export const isRelationRouteMissing = (error: unknown): boolean => {
    if (!(error instanceof ApiError)) {
        return false;
    }
    if (error.status === 405) {
        return true;
    }
    if (error.status !== 404) {
        return false;
    }
    const motif = getServerMessage(error);
    return motif === undefined || motif === FASTAPI_ROUTE_NOT_FOUND;
};

/**
 * 404 avec un motif du back (relation introuvable dans ce projet) : la
 * relation n'est plus dans le schéma du serveur (déjà supprimée, ou masquée
 * par la suppression de sa table). L'éditeur la retire alors aussi, sans
 * message d'erreur.
 *
 * Un 404 « route absente » (isRelationRouteMissing) n'en est pas un : sans
 * cette distinction, un back qui n'a pas encore la route DELETE faisait
 * retirer la relation en local seulement, et elle revenait au rechargement.
 */
export const isRelationNotFound = (error: unknown): boolean =>
    error instanceof ApiError &&
    error.status === 404 &&
    !isRelationRouteMissing(error);

export type RelationDeleteApiErrorKind =
    | 'network'
    | 'unauthenticated'
    | 'forbidden'
    | 'unavailable'
    | 'unknown';

export interface RelationDeleteApiErrorDescription {
    kind: RelationDeleteApiErrorKind;
    titleKey: 'api_errors.relation_delete.title';
    descriptionKey: `api_errors.relation_delete.${RelationDeleteApiErrorKind}`;
    /** Motif exact du back, quand un autre a la main. */
    serverMessage?: string;
}

/** Cas d'erreur de la suppression, d'après le seul statut HTTP. */
export const describeRelationDeleteApiError = (
    error: unknown
): RelationDeleteApiErrorDescription => {
    let kind: RelationDeleteApiErrorKind = 'unknown';
    if (error instanceof ApiError) {
        if (error.status === 0) {
            kind = 'network';
        } else if (error.status === 401) {
            kind = 'unauthenticated';
        } else if (error.status === 403) {
            kind = 'forbidden';
        } else if (isRelationRouteMissing(error)) {
            kind = 'unavailable';
        }
    }
    return {
        kind,
        titleKey: 'api_errors.relation_delete.title',
        descriptionKey: `api_errors.relation_delete.${kind}`,
        serverMessage: getMainDetenueMessage(error),
    };
};

export type RelationApiErrorKind =
    | 'network'
    | 'unauthenticated'
    | 'forbidden'
    | 'validation'
    | 'unknown';

/**
 * Déduit le cas d'erreur du seul statut HTTP : 0 réseau, 401, 403, 422, sinon
 * inconnu. Le contrat du CU 2.4 n'a pas d'autre réponse d'erreur.
 */
export const getRelationApiErrorKind = (
    error: unknown
): RelationApiErrorKind => {
    if (!(error instanceof ApiError)) {
        return 'unknown';
    }
    switch (error.status) {
        case 0:
            return 'network';
        case 401:
            return 'unauthenticated';
        case 403:
            return 'forbidden';
        case 422:
            return 'validation';
        default:
            return 'unknown';
    }
};

export interface RelationApiErrorDescription {
    kind: RelationApiErrorKind;
    titleKey: 'api_errors.relation_create.title';
    descriptionKey: `api_errors.relation_create.${RelationApiErrorKind}`;
    /** Motif exact du back (identifiant déjà utilisé, cible non unique…), seulement pour un 422. */
    serverMessage?: string;
}

export const describeRelationApiError = (
    error: unknown
): RelationApiErrorDescription => {
    const kind = getRelationApiErrorKind(error);
    return {
        kind,
        titleKey: 'api_errors.relation_create.title',
        descriptionKey: `api_errors.relation_create.${kind}`,
        serverMessage:
            kind === 'validation'
                ? getServerMessage(error)
                : getMainDetenueMessage(error),
    };
};

export type RelationUpdateApiErrorKind =
    | 'network'
    | 'unauthenticated'
    | 'forbidden'
    | 'not_found'
    | 'validation'
    | 'unavailable'
    | 'unknown';

export interface RelationUpdateApiErrorDescription {
    kind: RelationUpdateApiErrorKind;
    titleKey: 'api_errors.relation_update.title';
    descriptionKey: `api_errors.relation_update.${RelationUpdateApiErrorKind}`;
    /** Motif exact du back (nom déjà utilisé, tables différentes…), seulement pour un 422. */
    serverMessage?: string;
}

/** Cas d'erreur du PUT d'après le statut HTTP : 0, 401, 403, 404, 422, route absente. */
export const describeRelationUpdateApiError = (
    error: unknown
): RelationUpdateApiErrorDescription => {
    let kind: RelationUpdateApiErrorKind = 'unknown';
    if (error instanceof ApiError) {
        if (error.status === 0) {
            kind = 'network';
        } else if (error.status === 401) {
            kind = 'unauthenticated';
        } else if (error.status === 403) {
            kind = 'forbidden';
        } else if (error.status === 422) {
            kind = 'validation';
        } else if (isRelationRouteMissing(error)) {
            kind = 'unavailable';
        } else if (error.status === 404) {
            kind = 'not_found';
        }
    }
    return {
        kind,
        titleKey: 'api_errors.relation_update.title',
        descriptionKey: `api_errors.relation_update.${kind}`,
        serverMessage:
            kind === 'validation'
                ? getServerMessage(error)
                : getMainDetenueMessage(error),
    };
};

/**
 * Nom d'une relation qui tient dans la limite du back (63 octets, RG-10). Les
 * espaces de bord laissés par la coupe sont retirés. Un nom déjà valide est
 * renvoyé tel quel.
 */
export const limitRelationName = (
    name: string,
    maxBytes: number = MAX_NAME_LENGTH
): string => {
    const encoder = new TextEncoder();
    let bytes = 0;
    let result = '';
    for (const character of name) {
        bytes += encoder.encode(character).length;
        if (bytes > maxBytes) {
            break;
        }
        result += character;
    }
    return result.trim();
};

/** Empreinte courte (FNV-1a 32 bits, 8 caractères hexadécimaux) d'un texte. */
const shortHash = (text: string): string => {
    let hash = 0x811c9dc5;
    for (const byte of new TextEncoder().encode(text)) {
        hash ^= byte;
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash.toString(16).padStart(8, '0');
};

/**
 * Nom par défaut d'une relation :
 * `<table FK>_<colonne FK>_<table référencée>_<colonne référencée>_fk`, par
 * exemple `commandes_client_id_clients_id_fk`. Les deux bouts y figurent : deux
 * relations qui partent de la même colonne vers deux tables ont deux noms
 * différents (le back ne contrôle que le nom, RG-10). Le sens est celui du
 * serveur (orientRelationshipForServer) : la clé étrangère d'abord.
 *
 * Au-delà de 63 octets, le début est coupé et une empreinte du nom complet est
 * ajoutée avant `_fk` : deux noms longs qui commencent pareil restent distincts.
 */
export const defaultRelationName = (
    relationship: Pick<
        DBRelationship,
        | 'sourceTableId'
        | 'sourceFieldId'
        | 'targetTableId'
        | 'targetFieldId'
        | 'sourceCardinality'
        | 'targetCardinality'
    >,
    getName: (tableId: string, fieldId?: string) => string
): string => {
    const oriented = orientRelationshipForServer(
        relationship as DBRelationship
    );
    const base = [
        getName(oriented.sourceTableId),
        getName(oriented.sourceTableId, oriented.sourceFieldId),
        getName(oriented.targetTableId),
        getName(oriented.targetTableId, oriented.targetFieldId),
    ].join('_');
    const full = `${base}_fk`;
    if (new TextEncoder().encode(full).length <= MAX_NAME_LENGTH) {
        return full;
    }
    const suffix = `_${shortHash(full)}_fk`;
    const cut = limitRelationName(
        base,
        MAX_NAME_LENGTH - suffix.length
    ).replace(/_+$/, '');
    return `${cut}${suffix}`;
};

/**
 * Nom de relation libre dans le projet (RG-10 : unique sans tenir compte de la
 * casse) et dans la limite de 63 octets. Deux relations entre les mêmes
 * colonnes ont le même nom par défaut (defaultRelationName) : la deuxième
 * reçoit `_2`, la suivante `_3`, etc. La base est coupée si besoin pour laisser
 * la place au suffixe.
 */
export const uniqueRelationName = (
    name: string,
    existingNames: string[]
): string => {
    const taken = new Set(existingNames.map((n) => n.toLowerCase()));
    let candidate = limitRelationName(name);
    for (let index = 2; taken.has(candidate.toLowerCase()); index++) {
        const suffix = `_${index}`;
        candidate = `${limitRelationName(name, MAX_NAME_LENGTH - suffix.length)}${suffix}`;
    }
    return candidate;
};
