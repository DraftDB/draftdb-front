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
            kind === 'validation' ? getServerMessage(error) : undefined,
    };
};

/**
 * Nom d'une relation qui tient dans la limite du back (63 octets, RG-10) : le
 * nom par défaut de ChartDB, `<table>_<colonne>_fk`, peut la dépasser. Les
 * espaces de bord laissés par la coupe sont retirés. Un nom déjà valide est
 * renvoyé tel quel.
 */
export const limitRelationName = (name: string): string => {
    const encoder = new TextEncoder();
    let bytes = 0;
    let result = '';
    for (const character of name) {
        bytes += encoder.encode(character).length;
        if (bytes > MAX_NAME_LENGTH) {
            break;
        }
        result += character;
    }
    return result.trim();
};
