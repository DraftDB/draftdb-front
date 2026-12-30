import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creerEphemeres } from '../ephemeres';
import type { Ephemeres } from '../ephemeres';

let ephemeres: Ephemeres;
const ZOE = { idConnexion: 'c2', idUtilisateur: 'u2' };
const MOI = { idConnexion: 'c9', idUtilisateur: 'u1' };
const deplacer = (id: string, x: number, numero = 10, auteur = ZOE) =>
    ephemeres.recevoir({
        type: 'deplacement',
        ...auteur,
        numero,
        tables: [{ id, x, y: 0 }],
    });
const pointer = (x: number, auteur = ZOE) =>
    ephemeres.recevoir({ type: 'curseur', ...auteur, x, y: 0 });
const choisir = (idElement: string | null, auteur = ZOE) =>
    ephemeres.recevoir({ type: 'presence', ...auteur, idElement });

beforeEach(() => {
    vi.useFakeTimers();
    ephemeres = creerEphemeres('u1');
});
afterEach(() => {
    ephemeres.vider();
    vi.useRealTimers();
});

describe('gestes', () => {
    it('dernière position, avec son numéro ; oubliée après 5 s sans message', () => {
        deplacer('t', 1);
        vi.advanceTimersByTime(3_000);
        deplacer('t', 2, 11);
        deplacer('c', 5);
        expect(ephemeres.gestes.lire().get('t')).toMatchObject({
            x: 2,
            numero: 11,
        });
        const prevenu = vi.fn();
        ephemeres.gestes.abonner(prevenu);
        vi.advanceTimersByTime(4_000);
        expect(ephemeres.gestes.lire().size).toBe(2);
        expect(prevenu).not.toHaveBeenCalled();
        vi.advanceTimersByTime(2_000);
        expect(ephemeres.gestes.lire().size).toBe(0);
        expect(prevenu).toHaveBeenCalled();
    });

    it('mon autre onglet déplace aussi ; mon curseur et ma sélection n’y sont pas montrés', () => {
        deplacer('t', 1, 10, MOI);
        pointer(1, MOI);
        choisir('t', MOI);
        expect(ephemeres.gestes.lire().size).toBe(1);
        expect(ephemeres.curseurs.lire()).toEqual([]);
        expect(ephemeres.selections.lire().size).toBe(0);
    });
});

it('curseurs : un par connexion, oublié après 5 s sans bouger', () => {
    pointer(1);
    pointer(2);
    pointer(3, { idConnexion: 'c3', idUtilisateur: 'u3' });
    expect(ephemeres.curseurs.lire()).toMatchObject([
        { ...ZOE, x: 2 },
        { idConnexion: 'c3', x: 3 },
    ]);
    vi.advanceTimersByTime(6_000);
    expect(ephemeres.curseurs.lire()).toEqual([]);
});

it('sélections : par table, une fois par personne, sans limite de temps', () => {
    choisir('t');
    choisir('t', { ...ZOE, idConnexion: 'c3' });
    choisir('t', { idConnexion: 'c4', idUtilisateur: 'u3' });
    vi.advanceTimersByTime(60_000);
    expect(ephemeres.selections.lire().get('t')).toEqual(['u2', 'u3']);
    choisir('c');
    choisir(null, { idConnexion: 'c4', idUtilisateur: 'u3' });
    expect(Object.fromEntries(ephemeres.selections.lire())).toEqual({
        c: ['u2'],
        t: ['u2'],
    });
});

it('départ d’une connexion : tout ce qui en vient disparaît', () => {
    deplacer('t', 1);
    pointer(1);
    choisir('t');
    deplacer('c', 1, 10, MOI);
    ephemeres.retirer('c2');
    expect([...ephemeres.gestes.lire().keys()]).toEqual(['c']);
    expect(ephemeres.curseurs.lire()).toEqual([]);
    expect(ephemeres.selections.lire().size).toBe(0);
});

it('(re)connexion : repart des sélections retenues par le serveur', () => {
    deplacer('t', 1);
    pointer(1);
    choisir('t');
    ephemeres.reinitialiser([
        { ...ZOE, idElement: 'c' },
        { ...MOI, idElement: 't' },
    ]);
    expect(ephemeres.gestes.lire().size).toBe(0);
    expect(ephemeres.curseurs.lire()).toEqual([]);
    expect([...ephemeres.selections.lire()]).toEqual([['c', ['u2']]]);
});

it('ne prévient que ce qui a changé', () => {
    const surCurseur = vi.fn();
    const surGeste = vi.fn();
    const arreter = ephemeres.curseurs.abonner(surCurseur);
    ephemeres.gestes.abonner(surGeste);
    pointer(1);
    expect(surCurseur).toHaveBeenCalledTimes(1);
    expect(surGeste).not.toHaveBeenCalled();
    arreter();
    pointer(2);
    expect(surCurseur).toHaveBeenCalledTimes(1);
});
