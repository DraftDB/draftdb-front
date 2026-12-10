import { describe, expect, it } from 'vitest';
import { locateElement } from '../locate-element';
import { cleanTables, makeRelationship } from './fixtures';

const tables = cleanTables();
const relationships = [makeRelationship()];

describe('locateElement', () => {
    it('retrouve une table par son identifiant', () => {
        expect(locateElement('orders', tables, relationships)).toEqual({
            kind: 'table',
            tableId: 'orders',
            label: 'orders',
        });
    });

    it('retrouve une colonne et la table qui la porte', () => {
        expect(locateElement('o_user', tables, relationships)).toEqual({
            kind: 'field',
            tableId: 'orders',
            fieldId: 'o_user',
            label: 'orders.user_id',
        });
    });

    it('retrouve une relation', () => {
        expect(locateElement('rel1', tables, relationships)).toEqual({
            kind: 'relationship',
            relationshipId: 'rel1',
            label: 'orders_user_id_fk',
        });
    });

    it.each([[undefined], [null], ['']])(
        'un identifiant vide (%s) ne désigne rien',
        (id) => {
            expect(locateElement(id, tables, relationships)).toBeNull();
        }
    );

    it('un identifiant inconnu (élément supprimé depuis) ne désigne rien', () => {
        expect(locateElement('disparu', tables, relationships)).toBeNull();
    });

    it('sans table ni relation, ne désigne rien', () => {
        expect(locateElement('orders', [], [])).toBeNull();
    });

    it('une table l’emporte si un identifiant est partagé avec une colonne', () => {
        const shared = cleanTables();
        shared[1].fields[0].id = 'users';
        expect(locateElement('users', shared, [])?.kind).toBe('table');
    });
});
