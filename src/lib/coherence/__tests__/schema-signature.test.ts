import { describe, expect, it } from 'vitest';
import { getSchemaSignature } from '../schema-signature';
import { cleanTables, makeRelationship } from './fixtures';

const base = () => getSchemaSignature(cleanTables(), [makeRelationship()]);

describe('getSchemaSignature', () => {
    it('est identique pour un schéma identique', () => {
        expect(base()).toBe(base());
    });

    it('ne change pas quand on déplace, recolore ou commente (hors schéma)', () => {
        const tables = cleanTables();
        tables[0].x = 500;
        tables[0].y = 300;
        tables[0].color = '#ff0000';
        tables[0].comments = 'un commentaire';
        tables[0].fields[0].comments = 'un autre';
        expect(getSchemaSignature(tables, [makeRelationship()])).toBe(base());
    });

    it('change quand on renomme une table', () => {
        const tables = cleanTables();
        tables[0].name = 'clients';
        expect(getSchemaSignature(tables, [makeRelationship()])).not.toBe(
            base()
        );
    });

    it('change quand on change le schéma SQL d’une table', () => {
        const tables = cleanTables();
        tables[0].schema = 'autre';
        expect(getSchemaSignature(tables, [makeRelationship()])).not.toBe(
            base()
        );
    });

    it('change quand on renomme une colonne', () => {
        const tables = cleanTables();
        tables[1].fields[1].name = 'client_id';
        expect(getSchemaSignature(tables, [makeRelationship()])).not.toBe(
            base()
        );
    });

    it('change quand on change le type d’une colonne', () => {
        const tables = cleanTables();
        tables[1].fields[1].type = { id: 'varchar', name: 'varchar' };
        expect(getSchemaSignature(tables, [makeRelationship()])).not.toBe(
            base()
        );
    });

    it('change quand on bascule la clé primaire ou l’unicité', () => {
        const pk = cleanTables();
        pk[1].fields[1].primaryKey = true;
        const unique = cleanTables();
        unique[1].fields[1].unique = true;
        const signatures = new Set([
            base(),
            getSchemaSignature(pk, [makeRelationship()]),
            getSchemaSignature(unique, [makeRelationship()]),
        ]);
        expect(signatures.size).toBe(3);
    });

    it('change quand on ajoute ou retire une colonne', () => {
        const tables = cleanTables();
        tables[0].fields.push({ ...tables[0].fields[0], id: 'f9', name: 'x' });
        expect(getSchemaSignature(tables, [makeRelationship()])).not.toBe(
            base()
        );
    });

    it('change quand on ajoute ou retire une relation', () => {
        expect(getSchemaSignature(cleanTables(), [])).not.toBe(base());
    });

    it('change quand on modifie une cardinalité', () => {
        expect(
            getSchemaSignature(cleanTables(), [
                makeRelationship({ sourceCardinality: 'one' }),
            ])
        ).not.toBe(base());
    });

    it('traite un schéma absent et un schéma null de la même façon', () => {
        const a = cleanTables();
        a[0].schema = undefined;
        const b = cleanTables();
        b[0].schema = null as unknown as undefined;
        expect(getSchemaSignature(a, [])).toBe(getSchemaSignature(b, []));
    });

    it('un schéma vide a une empreinte stable', () => {
        expect(getSchemaSignature([], [])).toBe(getSchemaSignature([], []));
    });
});
