import { describe, expect, it } from 'vitest';
import type { DBTable } from '@/lib/domain/db-table';
import type { DBField } from '@/lib/domain/db-field';
import {
    planAddField,
    planFieldChanges,
    planRemoveField,
    planTableChanges,
} from '../table-changes';

const makeField = (overrides: Partial<DBField> = {}): DBField => ({
    id: 'f1',
    name: 'id',
    type: { id: 'integer', name: 'integer' },
    primaryKey: true,
    unique: true,
    nullable: false,
    createdAt: 1,
    ...overrides,
});

const makeTable = (overrides: Partial<DBTable> = {}): DBTable => ({
    id: 't1',
    name: 'users',
    x: 0,
    y: 0,
    color: '#000',
    isView: false,
    createdAt: 1,
    fields: [
        makeField(),
        makeField({
            id: 'f2',
            name: 'email',
            type: { id: 'varchar', name: 'varchar' },
            primaryKey: false,
            unique: false,
            nullable: true,
            characterMaximumLength: '255',
        }),
    ],
    indexes: [],
    ...overrides,
});

describe('planTableChanges', () => {
    it('un nouveau nom donne renommer_table', () => {
        const plan = planTableChanges(makeTable(), { name: 'clients' });
        expect(plan.changes).toEqual([
            {
                body: { nature: 'renommer_table', name: 'clients' },
                local: { name: 'clients' },
            },
        ]);
        expect(plan.localOnly).toEqual({});
    });

    it('un nom inchangé ne produit aucune requête', () => {
        const plan = planTableChanges(makeTable(), { name: 'users' });
        expect(plan.changes).toEqual([]);
    });

    it('le nom est envoyé sans espaces autour', () => {
        const plan = planTableChanges(makeTable(), { name: '  clients ' });
        expect(plan.changes[0].body).toEqual({
            nature: 'renommer_table',
            name: 'clients',
        });
    });

    it('position, couleur et schéma restent locaux (pas d’opération)', () => {
        const partial = { x: 5, y: 6, color: '#fff', schema: 'sales' };
        const plan = planTableChanges(makeTable(), partial);
        expect(plan.changes).toEqual([]);
        expect(plan.localOnly).toEqual(partial);
    });

    it('nom + position : une requête pour le nom, la position reste locale', () => {
        const plan = planTableChanges(makeTable(), { name: 'clients', x: 9 });
        expect(plan.changes).toHaveLength(1);
        expect(plan.localOnly).toEqual({ x: 9 });
    });
});

describe('planFieldChanges', () => {
    const table = makeTable();
    const email = table.fields[1];

    it('un nouveau nom donne renommer_colonne', () => {
        const plan = planFieldChanges(table, email, { name: 'mail' });
        expect(plan.changes).toEqual([
            {
                body: {
                    nature: 'renommer_colonne',
                    id_colonne: 'f2',
                    name: 'mail',
                },
                local: { name: 'mail' },
            },
        ]);
    });

    it('un changement de type donne modifier_colonne avec les seules propriétés modifiées', () => {
        const type = { id: 'text', name: 'text' };
        const plan = planFieldChanges(table, email, {
            type,
            characterMaximumLength: undefined,
            nullable: true, // inchangé : absent de champs
        });
        expect(plan.changes).toHaveLength(1);
        expect(plan.changes[0].body).toEqual({
            nature: 'modifier_colonne',
            id_colonne: 'f2',
            // undefined devient null : JSON.stringify le supprimerait sinon.
            champs: { type, characterMaximumLength: null },
        });
        expect(plan.changes[0].local).toEqual({
            type,
            characterMaximumLength: undefined,
        });
        expect(plan.localOnly).toEqual({ nullable: true });
    });

    it('un nom est envoyé sans espaces autour (RG-10) ; inchangé après trim : aucune requête', () => {
        const renamed = planFieldChanges(table, email, { name: ' mail ' });
        expect(renamed.changes[0].body).toEqual({
            nature: 'renommer_colonne',
            id_colonne: 'f2',
            name: 'mail',
        });
        expect(renamed.changes[0].local).toEqual({ name: 'mail' });

        const same = planFieldChanges(table, email, { name: 'email  ' });
        expect(same.changes).toEqual([]);
        expect(same.localOnly).toEqual({});
    });

    it('propriété vidée : booléens NOT NULL à leur défaut, texte et nombres à null', () => {
        const withDefaults = makeTable({
            fields: [
                makeField({
                    id: 'f9',
                    primaryKey: false,
                    nullable: false,
                    unique: true,
                    increment: true,
                    default: '0',
                    precision: 10,
                }),
            ],
        });
        const plan = planFieldChanges(withDefaults, withDefaults.fields[0], {
            nullable: undefined,
            unique: undefined,
            increment: undefined,
            default: undefined,
            precision: undefined,
        });
        expect(plan.changes[0].body).toEqual({
            nature: 'modifier_colonne',
            id_colonne: 'f9',
            champs: {
                nullable: true,
                unique: false,
                increment: false,
                default: null,
                precision: null,
            },
        });
    });

    it('isArray, collation, commentaire et check ne sont pas dans le contrat : locaux', () => {
        const partial = { isArray: true, collation: 'C', comments: 'n' };
        const plan = planFieldChanges(table, email, partial);
        expect(plan.changes).toEqual([]);
        expect(plan.localOnly).toEqual(partial);
    });

    it('un type identique (même id) ne produit pas de requête', () => {
        const plan = planFieldChanges(table, email, {
            type: { id: 'varchar', name: 'varchar' },
        });
        expect(plan.changes).toEqual([]);
    });

    it('rendre une colonne non nullable puis clé primaire : propriétés avant la clé (RG-12)', () => {
        const plan = planFieldChanges(table, email, {
            primaryKey: true,
            nullable: false,
        });
        expect(plan.changes.map((c) => c.body.nature)).toEqual([
            'modifier_colonne',
            'changer_cle_primaire',
        ]);
        expect(plan.changes[1].body).toEqual({
            nature: 'changer_cle_primaire',
            ids_colonnes: ['f1', 'f2'],
        });
    });

    it('retirer une colonne de la clé primaire : la clé avant les propriétés', () => {
        const id = table.fields[0];
        const plan = planFieldChanges(table, id, {
            primaryKey: false,
            nullable: true,
        });
        expect(plan.changes.map((c) => c.body.nature)).toEqual([
            'changer_cle_primaire',
            'modifier_colonne',
        ]);
        expect(plan.changes[0].body).toEqual({
            nature: 'changer_cle_primaire',
            ids_colonnes: [],
        });
    });

    it('nom, propriété et clé primaire : trois requêtes, le nom d’abord', () => {
        const plan = planFieldChanges(table, email, {
            name: 'mail',
            nullable: false,
            primaryKey: true,
        });
        expect(plan.changes.map((c) => c.body.nature)).toEqual([
            'renommer_colonne',
            'modifier_colonne',
            'changer_cle_primaire',
        ]);
    });

    it('commentaire, check et collation restent locaux', () => {
        const partial = { comments: 'note', check: 'x > 0', collation: 'C' };
        const plan = planFieldChanges(table, email, partial);
        expect(plan.changes).toEqual([]);
        expect(plan.localOnly).toEqual(partial);
    });

    it('aucun changement réel : aucune requête', () => {
        const plan = planFieldChanges(table, email, {
            name: 'email',
            primaryKey: false,
            nullable: true,
        });
        expect(plan.changes).toEqual([]);
    });
});

describe('planAddField / planRemoveField', () => {
    it('ajouter_colonne porte le DBField complet, id ChartDB compris', () => {
        const field = makeField({ id: 'abc', name: 'age' });
        expect(planAddField(field)).toEqual({
            nature: 'ajouter_colonne',
            field,
        });
    });

    it('supprimer_colonne vise la colonne par son id', () => {
        expect(planRemoveField('f2')).toEqual({
            nature: 'supprimer_colonne',
            id_colonne: 'f2',
        });
    });
});
