import { describe, expect, it } from 'vitest';
import { describeVersion, formatVersionDate } from '../version-label';

describe('describeVersion', () => {
    it('présente une version nommée par son nom', () => {
        expect(
            describeVersion({
                nature: 'NOMMEE',
                nom: 'Livraison 1.0',
                numero: 3,
                dateCreation: '2026-12-07T10:00:00Z',
            })
        ).toEqual({ kind: 'named', name: 'Livraison 1.0' });
    });

    it('présente une version automatique par sa date', () => {
        const label = describeVersion({
            nature: 'AUTOMATIQUE',
            nom: null,
            numero: null,
            dateCreation: '2026-12-07T10:00:00Z',
        });
        expect(label.kind).toBe('automatic');
        if (label.kind === 'automatic') {
            expect(label.date?.toISOString()).toBe('2026-12-07T10:00:00.000Z');
        }
    });

    it("ignore le nom d'une version automatique", () => {
        const label = describeVersion({
            nature: 'AUTOMATIQUE',
            nom: 'nom inattendu',
            numero: null,
            dateCreation: null,
        });
        expect(label).toEqual({ kind: 'automatic', date: null });
    });

    it("retombe sur le numéro quand une version nommée n'a pas de nom", () => {
        expect(
            describeVersion({
                nature: 'NOMMEE',
                nom: null,
                numero: 4,
                dateCreation: null,
            })
        ).toEqual({ kind: 'numbered', numero: 4 });
    });

    it('ne plante pas sur une date invalide', () => {
        expect(
            describeVersion({
                nature: 'AUTOMATIQUE',
                nom: null,
                numero: null,
                dateCreation: 'pas une date',
            })
        ).toEqual({ kind: 'automatic', date: null });
    });
});

describe('formatVersionDate', () => {
    it("ne lève pas d'exception pour une langue inconnue", () => {
        const text = formatVersionDate(
            new Date('2026-12-07T10:00:00Z'),
            'langue-inconnue-xx-yy-zz'
        );
        expect(text.length > 0).toBe(true);
    });
});
