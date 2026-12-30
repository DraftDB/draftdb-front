import { describe, expect, it } from 'vitest';
import { DatabaseType } from '@/lib/domain/database-type';
import type { DBField } from '@/lib/domain/db-field';
import type { DBIndex } from '@/lib/domain/db-index';
import type { DBRelationship } from '@/lib/domain/db-relationship';
import type { DBTable } from '@/lib/domain/db-table';
import type { Diagram } from '@/lib/domain/diagram';
import type { Operation } from '../messages';
import {
    dependancesApres,
    fusionnerProjet,
    fusionnerTables,
    lireEffet,
    relationsApres,
    tablesApres,
} from '../schema';
import type { Effet } from '../schema';

const colonne = (id: string, autres: Partial<DBField> = {}): DBField => ({
    id,
    name: id,
    type: { id: 'integer', name: 'integer' },
    primaryKey: false,
    unique: false,
    nullable: true,
    createdAt: 1,
    ...autres,
});
const index = (id: string, fieldIds: string[]): DBIndex => ({
    id,
    name: id,
    unique: false,
    fieldIds,
    createdAt: 1,
});
const table = (id: string, autres: Partial<DBTable> = {}): DBTable => ({
    id,
    name: id,
    x: 0,
    y: 0,
    fields: [colonne(`${id}_a`), colonne(`${id}_b`)],
    indexes: [],
    color: '#111111',
    isView: false,
    createdAt: 1,
    ...autres,
});
const relation = (
    id: string,
    source: [string, string],
    cible: [string, string]
): DBRelationship => ({
    id,
    name: id,
    sourceTableId: source[0],
    sourceFieldId: source[1],
    targetTableId: cible[0],
    targetFieldId: cible[1],
    sourceCardinality: 'many',
    targetCardinality: 'one',
    createdAt: 1,
});
const operation = (autres: Partial<Operation>): Operation => ({
    numero: 1,
    cible: 'table',
    action: 'modification',
    idEntite: 't',
    idAuteur: 'u2',
    recharger: false,
    apres: null,
    ...autres,
});
const effet = (autres: Partial<Operation>): Effet => {
    const lu = lireEffet(operation(autres));
    if (!lu) {
        throw new Error('opération illisible');
    }
    return lu;
};
const enApres = (valeur: object) => valeur as Record<string, unknown>;

describe('lireEffet', () => {
    it('à relire : recharger, import, opération inconnue ou incomplète', () => {
        const t = enApres(table('t'));
        for (const op of [
            { action: 'ajout', apres: t, recharger: true },
            { cible: 'projet', action: 'import', apres: { tables: 3 } },
            { cible: 'zone', action: 'ajout' },
            { action: 'renversement', apres: t },
            { action: 'modification', apres: null },
            { action: 'modification', apres: { id: 't', name: 't' } },
            { action: 'suppression', idEntite: null },
            { cible: 'relation', action: 'ajout', apres: { id: 'r' } },
        ]) {
            expect(lireEffet(operation(op))).toBeNull();
        }
    });

    it('disposition : les tables déplacées ; illisible : à relire', () => {
        const op = { cible: 'projet', action: 'modification', idEntite: null };
        const disposition = [
            { id: 't', x: 1.5, y: 2, width: null, color: '#abcdef' },
        ];
        expect(effet({ ...op, apres: { disposition } })).toEqual({
            type: 'disposition',
            tables: disposition,
        });
        expect(
            lireEffet(
                operation({ ...op, apres: { disposition: [{ id: 't' }] } })
            )
        ).toBeNull();
    });
});

describe('tablesApres', () => {
    it('ajout : la table du serveur, une seule fois', () => {
        const e = effet({
            action: 'ajout',
            apres: enApres(table('n', { x: 50 })),
        });
        const une = tablesApres([table('t')], e);
        expect(une.map(({ id, x }) => [id, x])).toEqual([
            ['t', 0],
            ['n', 50],
        ]);
        expect(tablesApres(une, e)).toHaveLength(2);
    });

    it('modification : contenu et disposition du serveur, le reste local', () => {
        const locale = table('t', {
            x: 300,
            y: 200,
            width: 400,
            color: '#abcdef',
            comments: 'à moi',
            parentAreaId: 'z',
            order: 7,
            fields: [
                colonne('t_b', { comments: 'note', precision: 5 }),
                colonne('t_a'),
            ],
        });
        const [fusion] = tablesApres(
            [locale],
            effet({
                apres: enApres(
                    table('t', {
                        name: 'client',
                        x: 10,
                        y: 20,
                        color: '#222222',
                        fields: [
                            colonne('t_a', { name: 'nom' }),
                            colonne('t_b'),
                            colonne('t_c', { comments: 'neuve' }),
                        ],
                    })
                ),
            })
        );
        expect(fusion).toMatchObject({
            name: 'client',
            x: 10,
            y: 20,
            width: undefined,
            color: '#222222',
            comments: 'à moi',
            parentAreaId: 'z',
            order: 7,
        });
        // Ordre local, nouvelle colonne à la fin.
        expect(fusion.fields.map(({ id }) => id)).toEqual([
            't_b',
            't_a',
            't_c',
        ]);
        expect(fusion.fields[1].name).toBe('nom');
        expect(fusion.fields[0].comments).toBe('note');
        expect(fusion.fields[2].comments).toBe('neuve');
        // Propriété vidée par le serveur : vidée ici aussi.
        expect(fusion.fields[0].precision).toBeUndefined();
    });

    it('colonne supprimée : ses index partent, les autres restent', () => {
        const locale = table('t', {
            indexes: [index('ia', ['t_a']), index('ib', ['t_b'])],
        });
        const [fusion] = tablesApres(
            [locale],
            effet({
                cible: 'colonne',
                idEntite: 't_b',
                apres: enApres(table('t', { fields: [colonne('t_a')] })),
            })
        );
        expect(fusion.indexes.map(({ id }) => id)).toEqual(['ia']);
    });

    it('la clé primaire du serveur met à jour son index', () => {
        const [fusion] = tablesApres(
            [table('t')],
            effet({
                apres: enApres(
                    table('t', {
                        fields: [
                            colonne('t_a', { primaryKey: true }),
                            colonne('t_b'),
                        ],
                    })
                ),
            })
        );
        expect(
            fusion.indexes.map(({ isPrimaryKey, fieldIds }) => [
                isPrimaryKey,
                fieldIds,
            ])
        ).toEqual([[true, ['t_a']]]);
    });

    it('clé primaire réduite : son index garde son nom', () => {
        const cle = (id: string) => colonne(id, { primaryKey: true });
        const locale = table('t', {
            fields: [cle('t_a'), cle('t_b')],
            indexes: [
                {
                    ...index('pk', ['t_a', 't_b']),
                    name: 'pk_metier',
                    unique: true,
                    isPrimaryKey: true,
                },
            ],
        });
        const [fusion] = tablesApres(
            [locale],
            effet({
                apres: enApres(table('t', { fields: [cle('t_a')] })),
            })
        );
        expect(fusion.indexes).toMatchObject([
            { id: 'pk', name: 'pk_metier', fieldIds: ['t_a'] },
        ]);
    });

    it('suppression, même déjà faite', () => {
        const e = effet({ action: 'suppression', idEntite: 't' });
        const une = tablesApres([table('t'), table('n')], e);
        expect(une.map(({ id }) => id)).toEqual(['n']);
        expect(tablesApres(une, e)).toBe(une);
    });
});

describe('relationsApres et dependancesApres', () => {
    const R1 = relation('r1', ['t', 't_b'], ['n', 'n_a']);
    const R2 = relation('r2', ['n', 'n_b'], ['m', 'm_a']);

    it('ajout une seule fois, modification, suppression', () => {
        const { createdAt, ...serveur } = R2;
        const ajout = effet({
            cible: 'relation',
            action: 'ajout',
            idEntite: 'r2',
            apres: enApres(serveur),
        });
        const deux = relationsApres([R1], ajout);
        expect(deux.map(({ id }) => id)).toEqual(['r1', 'r2']);
        // Le serveur n'envoie pas de date de création.
        expect(deux[1].createdAt).toBeGreaterThan(createdAt);
        expect(relationsApres(deux, ajout)).toHaveLength(2);

        const modifiee = relationsApres(
            deux,
            effet({
                cible: 'relation',
                action: 'modification',
                apres: enApres({ ...serveur, name: 'fk' }),
            })
        );
        expect(modifiee[1]).toEqual({ ...deux[1], name: 'fk' });
        expect(
            relationsApres(
                modifiee,
                effet({
                    cible: 'relation',
                    action: 'suppression',
                    idEntite: 'r1',
                })
            ).map(({ id }) => id)
        ).toEqual(['r2']);
    });

    it('sens inversé par le serveur : les schémas suivent leur table', () => {
        const locale = {
            ...relation('r', ['t', 't_a'], ['n', 'n_a']),
            sourceSchema: 'ventes',
            targetSchema: 'public',
        };
        const [recue] = relationsApres(
            [locale],
            effet({
                cible: 'relation',
                apres: enApres(relation('r', ['n', 'n_a'], ['t', 't_a'])),
            })
        );
        expect(recue).toMatchObject({
            sourceTableId: 'n',
            sourceSchema: 'public',
            targetTableId: 't',
            targetSchema: 'ventes',
        });
    });

    it('table supprimée : ses relations et dépendances partent', () => {
        const e = effet({ action: 'suppression', idEntite: 't' });
        expect(relationsApres([R1, R2], e)).toEqual([R2]);
        const dependance = (id: string, tableId: string) => ({
            id,
            tableId,
            dependentTableId: 'm',
            createdAt: 1,
        });
        expect(
            dependancesApres([dependance('d1', 't'), dependance('d2', 'n')], e)
        ).toEqual([dependance('d2', 'n')]);
    });

    it('colonne disparue : ses relations partent, de chaque côté', () => {
        const e = effet({
            cible: 'colonne',
            apres: enApres(table('n', { fields: [colonne('n_b')] })),
        });
        expect(relationsApres([R1, R2], e)).toEqual([R2]);
    });
});

it('fusionnerTables : les tables du serveur, à leur place', () => {
    expect(
        fusionnerTables(
            [table('t', { x: 300 }), table('partie')],
            [table('t', { name: 'client' }), table('n', { x: 9 })]
        ).map(({ id, name, x }) => [id, name, x])
    ).toEqual([
        ['t', 'client', 0],
        ['n', 'n', 9],
    ]);
});

describe('fusionnerProjet', () => {
    const projet = (tables: DBTable[], autres: Partial<Diagram>): Diagram => ({
        id: 'p',
        name: 'Projet',
        databaseType: DatabaseType.GENERIC,
        createdAt: new Date(0),
        updatedAt: new Date(0),
        tables,
        ...autres,
    });
    const note = (id: string) => ({
        id,
        content: id,
        x: 0,
        y: 0,
        width: 1,
        height: 1,
        color: '#fff',
    });
    const dependances = [
        { id: 'd', tableId: 'partie', dependentTableId: 't', createdAt: 1 },
    ];

    it('garde le nom, les notes et les types locaux ; prend les relations du serveur', () => {
        const fusion = fusionnerProjet(
            projet([table('t', { x: 5 }), table('partie')], {
                name: 'Local',
                notes: [note('n1')],
                dependencies: dependances,
                relationships: [relation('r', ['t', 't_a'], ['t', 't_b'])],
            }),
            projet([table('t')], { relationships: [], notes: [] })
        );
        expect(fusion).toMatchObject({
            name: 'Local',
            notes: [{ id: 'n1' }],
            relationships: [],
            dependencies: [],
        });
        expect(fusion.tables?.map(({ id, x }) => [id, x])).toEqual([['t', 0]]);
    });

    it('aucune table commune (import) : le serveur remplace tout sauf le nom', () => {
        const fusion = fusionnerProjet(
            projet([table('t')], { name: 'Local', notes: [note('n1')] }),
            projet([table('n')], {
                databaseType: DatabaseType.MYSQL,
                notes: [note('n2')],
            })
        );
        expect(fusion).toMatchObject({
            name: 'Local',
            databaseType: DatabaseType.MYSQL,
            notes: [{ id: 'n2' }],
        });
    });

    it('première table du projet : les notes locales restent, avec celles du serveur', () => {
        const fusion = fusionnerProjet(
            projet([], { notes: [note('n1')] }),
            projet([table('n')], {
                databaseType: DatabaseType.MYSQL,
                notes: [note('n2')],
            })
        );
        expect(fusion).toMatchObject({
            databaseType: DatabaseType.MYSQL,
            tables: [{ id: 'n' }],
            notes: [{ id: 'n1' }, { id: 'n2' }],
        });
    });

    it('toutes les tables supprimées : les notes restent', () => {
        expect(
            fusionnerProjet(
                projet([table('t')], { notes: [note('n1')] }),
                projet([], { notes: [] })
            )
        ).toMatchObject({ tables: [], notes: [{ id: 'n1' }] });
    });
});
