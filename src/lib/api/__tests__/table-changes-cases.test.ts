import { describe, expect, it } from 'vitest';
import type { DBTable } from '@/lib/domain/db-table';
import type { DBField } from '@/lib/domain/db-field';
import { planFieldChanges, planTableChanges } from '../table-changes';

const makeField = (overrides: Partial<DBField> = {}): DBField => ({
    id: 'f1',
    name: 'id',
    type: { id: 'integer', name: 'integer' },
    primaryKey: false,
    unique: false,
    nullable: true,
    createdAt: 1,
    ...overrides,
});

const makeTable = (fields: DBField[]): DBTable => ({
    id: 't1',
    name: 'orders',
    x: 0,
    y: 0,
    color: '#000',
    isView: false,
    createdAt: 1,
    fields,
    indexes: [],
});

/** Table à clé primaire composée : a (PK), b (PK), c (libre). */
const composite = () =>
    makeTable([
        makeField({ id: 'a', name: 'a', primaryKey: true, nullable: false }),
        makeField({ id: 'b', name: 'b', primaryKey: true, nullable: false }),
        makeField({ id: 'c', name: 'c' }),
    ]);

describe('planFieldChanges : clé primaire', () => {
    it('ajouter à une clé composée : la liste suit l’ordre des colonnes de la table', () => {
        const table = composite();
        const plan = planFieldChanges(table, table.fields[2], {
            primaryKey: true,
        });
        expect(plan.changes).toHaveLength(1);
        expect(plan.changes[0].body).toEqual({
            nature: 'changer_cle_primaire',
            ids_colonnes: ['a', 'b', 'c'],
        });
    });

    it('retirer une colonne d’une clé composée : les autres restent', () => {
        const table = composite();
        const plan = planFieldChanges(table, table.fields[0], {
            primaryKey: false,
        });
        expect(plan.changes[0].body).toEqual({
            nature: 'changer_cle_primaire',
            ids_colonnes: ['b'],
        });
        expect(plan.changes[0].local).toEqual({ primaryKey: false });
    });

    it('table sans clé primaire : la nouvelle clé ne contient que la colonne', () => {
        const table = makeTable([
            makeField({ id: 'x' }),
            makeField({ id: 'y' }),
        ]);
        const plan = planFieldChanges(table, table.fields[1], {
            primaryKey: true,
        });
        expect(plan.changes[0].body).toEqual({
            nature: 'changer_cle_primaire',
            ids_colonnes: ['y'],
        });
    });

    it('primaryKey identique à l’état actuel : aucune requête', () => {
        const table = composite();
        expect(
            planFieldChanges(table, table.fields[0], { primaryKey: true })
                .changes
        ).toEqual([]);
        expect(
            planFieldChanges(table, table.fields[2], { primaryKey: false })
                .changes
        ).toEqual([]);
    });

    it('primaryKey absent ou valeur « falsy » équivalente : traité comme faux', () => {
        const table = composite();
        const plan = planFieldChanges(table, table.fields[2], {
            primaryKey: undefined,
        });
        expect(plan.changes).toEqual([]);
    });
});

describe('planFieldChanges : propriétés', () => {
    const table = makeTable([
        makeField({
            id: 'v',
            name: 'label',
            type: { id: 'varchar', name: 'varchar' },
            characterMaximumLength: '100',
            default: null,
            precision: null,
        }),
    ]);
    const field = table.fields[0];

    it('taille modifiée : propriété envoyée, valeur d’origine gardée en local', () => {
        const plan = planFieldChanges(table, field, {
            characterMaximumLength: '255',
        });
        expect(plan.changes[0].body).toEqual({
            nature: 'modifier_colonne',
            id_colonne: 'v',
            champs: { characterMaximumLength: '255' },
        });
        expect(plan.changes[0].local).toEqual({
            characterMaximumLength: '255',
        });
    });

    it('taille identique : aucune requête', () => {
        expect(
            planFieldChanges(table, field, { characterMaximumLength: '100' })
                .changes
        ).toEqual([]);
    });

    it('null et undefined sont équivalents (défaut absent)', () => {
        const plan = planFieldChanges(table, field, {
            default: undefined,
            precision: undefined,
        });
        expect(plan.changes).toEqual([]);
        expect(plan.localOnly).toEqual({
            default: undefined,
            precision: undefined,
        });
    });

    it('défaut renseigné : envoyé tel quel', () => {
        const plan = planFieldChanges(table, field, { default: "'n/a'" });
        expect(plan.changes[0].body).toMatchObject({
            champs: { default: "'n/a'" },
        });
    });

    it('même type.id avec un autre type.name : aucune requête', () => {
        const plan = planFieldChanges(table, field, {
            type: { id: 'varchar', name: 'VARCHAR' },
        });
        expect(plan.changes).toEqual([]);
    });

    it('précision et échelle d’un type décimal sont envoyées ensemble', () => {
        const plan = planFieldChanges(table, field, {
            type: { id: 'decimal', name: 'decimal' },
            precision: 10,
            scale: 2,
        });
        expect(plan.changes).toHaveLength(1);
        expect(plan.changes[0].body).toMatchObject({
            nature: 'modifier_colonne',
            champs: {
                type: { id: 'decimal', name: 'decimal' },
                precision: 10,
                scale: 2,
            },
        });
    });

    it('la propriété `local` ne contient que les clés réellement modifiées', () => {
        const plan = planFieldChanges(table, field, {
            characterMaximumLength: '100', // inchangée
            unique: true, // modifiée
        });
        expect(plan.changes[0].local).toEqual({ unique: true });
        expect(plan.localOnly).toEqual({ characterMaximumLength: '100' });
    });
});

describe('planFieldChanges : ordre et pureté', () => {
    it('type + nom + clé primaire : nom, propriétés puis clé', () => {
        const table = composite();
        const plan = planFieldChanges(table, table.fields[2], {
            primaryKey: true,
            type: { id: 'bigint', name: 'bigint' },
            name: 'ref',
            nullable: false,
        });
        expect(plan.changes.map((c) => c.body.nature)).toEqual([
            'renommer_colonne',
            'modifier_colonne',
            'changer_cle_primaire',
        ]);
    });

    it('chaque changement est un PATCH distinct (un changement par requête)', () => {
        const table = composite();
        const plan = planFieldChanges(table, table.fields[2], {
            name: 'ref',
            unique: true,
            primaryKey: true,
        });
        const natures = plan.changes.map((c) => c.body.nature);
        expect(new Set(natures).size).toBe(natures.length);
    });

    it('ne modifie ni la table ni la colonne ni la partielle reçues', () => {
        const table = composite();
        const field = table.fields[2];
        const partial: Partial<DBField> = {
            name: ' ref ',
            primaryKey: true,
            nullable: false,
        };
        const before = JSON.stringify({ table, partial });
        Object.freeze(partial);

        planFieldChanges(table, field, partial);

        expect(JSON.stringify({ table, partial })).toBe(before);
    });

    it('le résultat ne partage pas la liste des colonnes de la table', () => {
        const table = composite();
        const plan = planFieldChanges(table, table.fields[2], {
            primaryKey: true,
        });
        const body = plan.changes[0].body;
        if (body.nature !== 'changer_cle_primaire') {
            throw new Error('nature inattendue');
        }
        body.ids_colonnes.push('zzz');
        expect(table.fields.map((f) => f.id)).toEqual(['a', 'b', 'c']);
    });
});

describe('planTableChanges : cas limites', () => {
    const table = makeTable([]);

    it('un nom qui ne change qu’après retrait des espaces : aucune requête', () => {
        const plan = planTableChanges(table, { name: ' orders ' });
        expect(plan.changes).toEqual([]);
        expect(plan.localOnly).toEqual({});
    });

    it('changer seulement la couleur laisse la partielle intacte', () => {
        const plan = planTableChanges(table, { color: '#fff', x: 1 });
        expect(plan.changes).toEqual([]);
        expect(plan.localOnly).toEqual({ color: '#fff', x: 1 });
    });

    it('ne modifie pas la table reçue', () => {
        const frozen = Object.freeze({ ...table });
        expect(() =>
            planTableChanges(frozen, { name: 'clients' })
        ).not.toThrow();
        expect(frozen.name).toBe('orders');
    });
});
