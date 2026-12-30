import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creerEmission } from '../emission';
import type { Emission } from '../emission';
import type { MessageEnvoye } from '../messages';

let envoyes: MessageEnvoye[];
let numero: number | undefined;
let emission: Emission;
const attendre = (ms: number) => vi.advanceTimersByTime(ms);
const types = () => envoyes.map(({ type }) => type);

beforeEach(() => {
    vi.useFakeTimers();
    envoyes = [];
    numero = 42;
    emission = creerEmission({
        envoyer: (message) => envoyes.push(message),
        numero: () => numero,
    });
});
afterEach(() => {
    emission.arreter();
    vi.useRealTimers();
});

describe('déplacement', () => {
    it('le premier part aussitôt, puis la dernière position toutes les 50 ms', () => {
        for (let x = 1; x <= 10; x += 1) {
            emission.deplacer([{ id: 't', x: x + 0.123, y: 0 }]);
            attendre(10);
        }
        expect(envoyes).toEqual(
            [1.12, 5.12, 10.12].map((x) => ({
                type: 'deplacement',
                numero_sequence: 42,
                tables: [{ id: 't', x, y: 0 }],
            }))
        );
    });

    it('au relâchement, ce qui attend ne part plus', () => {
        emission.deplacer([{ id: 't', x: 1, y: 0 }]);
        emission.deplacer([{ id: 't', x: 2, y: 0 }]);
        emission.relacher();
        attendre(10_000);
        expect(envoyes).toHaveLength(1);
    });

    it('souris immobile : position renvoyée toutes les 2 s', () => {
        emission.deplacer([{ id: 't', x: 1, y: 0 }]);
        attendre(4_000);
        expect(envoyes).toHaveLength(3);
        expect(envoyes[2]).toEqual(envoyes[0]);
    });

    it('plus de 50 tables : en plusieurs messages', () => {
        emission.deplacer(
            Array.from({ length: 60 }, (_, i) => ({ id: `t${i}`, x: 1, y: 0 }))
        );
        attendre(50);
        expect(
            envoyes.map((m) => (m.type === 'deplacement' ? m.tables.length : 0))
        ).toEqual([50, 10]);
    });

    it('schéma non suivi : ni déplacement ni curseur', () => {
        numero = undefined;
        emission.deplacer([{ id: 't', x: 1, y: 0 }]);
        emission.pointer({ x: 1, y: 1 });
        attendre(200);
        expect(envoyes).toEqual([]);
    });
});

it('déplacement et curseur à tour de rôle, sans dépasser un message par 50 ms', () => {
    for (let i = 0; i < 20; i += 1) {
        emission.deplacer([{ id: 't', x: i, y: 0 }]);
        emission.pointer({ x: i, y: 0 });
        attendre(10);
    }
    expect(types()).toEqual([
        'deplacement',
        'curseur',
        'deplacement',
        'curseur',
        'deplacement',
    ]);
});

describe('sélection', () => {
    it('part une fois par changement, et de nouveau après une reconnexion', () => {
        emission.selectionner('t');
        emission.selectionner('t');
        attendre(100);
        expect(envoyes).toEqual([{ type: 'presence', id_element: 't' }]);
        emission.reprendre();
        attendre(100);
        expect(envoyes).toHaveLength(2);
        emission.selectionner(null);
        attendre(100);
        expect(envoyes[2]).toEqual({ type: 'presence', id_element: null });
        // Rien de sélectionné : une nouvelle connexion part déjà de là.
        emission.reprendre();
        attendre(100);
        expect(envoyes).toHaveLength(3);
    });
});

it('arrêtée : plus rien ne part', () => {
    emission.deplacer([{ id: 't', x: 1, y: 0 }]);
    emission.pointer({ x: 1, y: 1 });
    emission.arreter();
    attendre(10_000);
    expect(envoyes).toHaveLength(1);
});
