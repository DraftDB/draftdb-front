import type { DBTable } from '@/lib/domain/db-table';
import type { DBField } from '@/lib/domain/db-field';
import type { DBRelationship } from '@/lib/domain/db-relationship';

export const makeField = (overrides: Partial<DBField> = {}): DBField => ({
    id: 'f1',
    name: 'id',
    type: { id: 'integer', name: 'integer' },
    primaryKey: true,
    unique: true,
    nullable: false,
    createdAt: 1,
    ...overrides,
});

export const makeTable = (overrides: Partial<DBTable> = {}): DBTable => ({
    id: 'users',
    name: 'users',
    schema: 'public',
    x: 0,
    y: 0,
    fields: [makeField()],
    indexes: [],
    color: '#000000',
    isView: false,
    createdAt: 1,
    ...overrides,
});

export const makeRelationship = (
    overrides: Partial<DBRelationship> = {}
): DBRelationship => ({
    id: 'rel1',
    name: 'orders_user_id_fk',
    sourceTableId: 'orders',
    sourceFieldId: 'o_user',
    targetTableId: 'users',
    targetFieldId: 'f1',
    sourceCardinality: 'many',
    targetCardinality: 'one',
    createdAt: 1,
    ...overrides,
});

/** users(id PK) + orders(id PK, user_id) : un schéma sans aucun problème. */
export const cleanTables = (): DBTable[] => [
    makeTable(),
    makeTable({
        id: 'orders',
        name: 'orders',
        fields: [
            makeField({ id: 'o_id', name: 'id' }),
            makeField({
                id: 'o_user',
                name: 'user_id',
                primaryKey: false,
                unique: false,
                nullable: true,
            }),
        ],
    }),
];
