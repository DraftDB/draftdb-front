import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/http-client';
import type { DBTable } from '@/lib/domain/db-table';
import { creerDispositions } from '../dispositions';
import type { Changement, DispositionEnregistree } from '../dispositions';

const table = (id: string, autres: Partial<DBTable> = {}): DBTable => ({
    id,
    name: id,
    x: 0,
    y: 0,
    fields: [],
    indexes: [],
    color: '#111111',
    isView: false,
    createdAt: 1,
    ...autres,
});

/** Requêtes en attente de réponse, dans l'ordre d'envoi. */
let requetes: {
    changements: Changement[];
    repondre: (numero: number) => Promise<void>;
    refuser: (erreur: unknown) => Promise<void>;
}[];
const surReponse = vi.fn<(reponse: DispositionEnregistree) => void>();
const surEchec = vi.fn<(erreur: unknown, ids: string[]) => void>();
const attendre = () => vi.advanceTimersByTimeAsync(0);

const creer = (tables = [table('t'), table('c')], numero = 10) => {
    const dispositions = creerDispositions({
        envoyer: (changements) =>
            new Promise((resolve, reject) => {
                requetes.push({
                    changements,
                    repondre: async (n) => {
                        resolve({ numero: n, tables: [] });
                        await attendre();
                    },
                    refuser: async (erreur) => {
                        reject(erreur);
                        await attendre();
                    },
                });
            }),
        surReponse,
        surEchec,
    });
    dispositions.initialiser(tables, numero);
    return dispositions;
};
const refus = (status: number, detail: object = {}) =>
    new ApiError({
        status,
        code: (detail as { code?: string }).code,
        message: 'non',
        details: { detail },
    });

beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    requetes = [];
});
afterEach(() => vi.useRealTimers());

describe('position affichée', () => {
    it('la mienne passe devant l’enregistrée jusqu’à son numéro', async () => {
        const d = creer();
        d.enregistrer([{ id: 't', x: 50 }]);
        // Renommage par un autre : l'état du serveur a encore l'ancienne place.
        d.poser('t', { x: 0, y: 7, width: null, color: '#111111' });
        expect(d.superposer(table('t'))).toMatchObject({ x: 50, y: 7 });

        await requetes[0].repondre(12);
        expect(surReponse).toHaveBeenCalledWith({ numero: 12, tables: [] });
        // Le 11 manque encore : ma position n'est pas dans l'enregistrée.
        expect(d.liberer(10)).toEqual([]);
        expect(d.superposer(table('t')).x).toBe(50);
        d.poser('t', { x: 50, y: 7, width: null, color: '#111111' }, 12);
        expect(d.liberer(12)).toEqual(['t']);
        expect(d.superposer(table('t'))).toMatchObject({ x: 50, y: 7 });
    });

    it('un autre passe après moi, avant ma réponse : la sienne reste', async () => {
        const d = creer();
        d.enregistrer([{ id: 't', x: 50 }]);
        d.poser('t', { x: 50, y: 0, width: null, color: null }, 11);
        d.poser('t', { x: 90, y: 0, width: null, color: null }, 12);
        await requetes[0].repondre(11);
        d.liberer(12);
        expect(d.superposer(table('t')).x).toBe(90);
    });

    it('largeur retirée, couleur inconnue du serveur : gardée', () => {
        const d = creer();
        d.poser('t', { x: 1, y: 2, width: null, color: null });
        const vue = d.superposer(table('t', { width: 300, color: '#222222' }));
        expect(vue.width).toBeUndefined();
        expect(vue.color).toBe('#222222');
    });

    it('rien à changer, ou table inconnue du serveur : la même table', () => {
        const d = creer();
        const [connue, inconnue] = [table('t'), table('n', { x: 9 })];
        expect(d.superposer(connue)).toBe(connue);
        expect(d.superposer(inconnue)).toBe(inconnue);
    });

    it('numéro de la dernière disposition, table par table', () => {
        const d = creer();
        d.poser('t', { x: 1, y: 0, width: null, color: null }, 12);
        d.poser('c', { x: 1, y: 0, width: null, color: null });
        expect([d.numeroDe('t'), d.numeroDe('c')]).toEqual([12, 10]);
        d.initialiser([table('t')], 20);
        expect(d.numeroDe('t')).toBe(20);
    });
});

describe('envoi', () => {
    it('une requête à la fois ; la suite part groupée, dernière valeur gagnante', async () => {
        const d = creer();
        d.enregistrer([{ id: 't', x: 1 }]);
        d.enregistrer([{ id: 't', x: 2 }]);
        d.enregistrer([
            { id: 't', y: 3 },
            { id: 'c', x: 4 },
        ]);
        expect(requetes).toHaveLength(1);
        await requetes[0].repondre(11);
        expect(requetes[1].changements).toEqual([
            { id: 't', x: 2, y: 3 },
            { id: 'c', x: 4 },
        ]);
        // La première est confirmée, la seconde pas encore.
        d.poser('t', { x: 1, y: 0, width: null, color: null }, 11);
        d.liberer(11);
        expect(d.superposer(table('t'))).toMatchObject({ x: 2, y: 3 });
    });

    it('avec un délai : attend le calme', async () => {
        const d = creer();
        d.enregistrer([{ id: 't', width: 200 }], 400);
        await vi.advanceTimersByTimeAsync(300);
        d.enregistrer([{ id: 't', width: 250 }], 400);
        await vi.advanceTimersByTimeAsync(399);
        expect(requetes).toHaveLength(0);
        await vi.advanceTimersByTimeAsync(1);
        expect(requetes[0].changements).toEqual([{ id: 't', width: 250 }]);
    });

    it('plus de 500 tables : plusieurs requêtes', async () => {
        const tables = Array.from({ length: 501 }, (_, i) => table(`t${i}`));
        const d = creer(tables);
        d.enregistrer(tables.map(({ id }) => ({ id, x: 1 })));
        await requetes[0].repondre(11);
        expect(requetes.map((r) => r.changements.length)).toEqual([500, 1]);
    });

    it('table que le serveur n’a pas : jamais envoyée', async () => {
        const d = creer();
        d.enregistrer([{ id: 'n', x: 1 }]);
        expect(requetes).toHaveLength(0);
        d.enregistrer([{ id: 't', x: 1 }]);
        d.enregistrer([{ id: 'c', x: 1 }]);
        d.retirer('c');
        await requetes[0].repondre(11);
        expect(requetes).toHaveLength(1);
    });
});

describe('refus', () => {
    it('retour à l’enregistrée ; la suite part quand même', async () => {
        const d = creer();
        d.enregistrer([{ id: 't', x: 50 }]);
        d.enregistrer([{ id: 'c', x: 60 }]);
        const erreur = refus(403);
        await requetes[0].refuser(erreur);
        expect(surEchec).toHaveBeenCalledWith(erreur, ['t']);
        expect(d.superposer(table('t', { x: 50 })).x).toBe(0);
        expect(requetes[1].changements).toEqual([{ id: 'c', x: 60 }]);
    });

    it('table supprimée par un autre : les autres tables sont enregistrées', async () => {
        const d = creer();
        d.enregistrer([
            { id: 't', x: 1 },
            { id: 'c', x: 1 },
        ]);
        await requetes[0].refuser(
            refus(404, { code: 'TABLE_INTROUVABLE', ids: ['c'] })
        );
        expect(requetes[1].changements).toEqual([{ id: 't', x: 1 }]);
        expect(surEchec).not.toHaveBeenCalled();
    });

    it('toutes supprimées : rien à dire, rien à renvoyer', async () => {
        const d = creer();
        d.enregistrer([{ id: 't', x: 1 }]);
        await requetes[0].refuser(
            refus(404, { code: 'TABLE_INTROUVABLE', ids: ['t'] })
        );
        expect(requetes).toHaveLength(1);
        expect(surEchec).not.toHaveBeenCalled();
    });
});

it('arrêté (projet quitté) : finit d’envoyer, sans rien afficher', async () => {
    const d = creer();
    d.enregistrer([{ id: 't', x: 1 }]);
    d.enregistrer([{ id: 'c', width: 200 }], 400);
    d.arreter();
    await requetes[0].repondre(11);
    expect(requetes[1].changements).toEqual([{ id: 'c', width: 200 }]);
    await requetes[1].refuser(refus(500));
    expect(surReponse).not.toHaveBeenCalled();
    expect(surEchec).not.toHaveBeenCalled();
});

it('après un renvoi sans les disparues, la valeur la plus récente gagne', async () => {
    const d = creer();
    d.enregistrer([
        { id: 't', x: 1 },
        { id: 'c', x: 1 },
    ]);
    d.enregistrer([{ id: 't', x: 2 }], 400);
    await requetes[0].refuser(
        refus(404, { code: 'TABLE_INTROUVABLE', ids: ['c'] })
    );
    d.enregistrer([{ id: 't', x: 3 }], 400);
    expect(d.superposer(table('t')).x).toBe(3);
});

it('table encore inconnue (import) : envoyée une fois le projet relu', async () => {
    const d = creer();
    d.enregistrer([
        { id: 'neuve', x: 5 },
        { id: 'jamais', x: 5 },
    ]);
    expect(requetes).toEqual([]);
    d.initialiser([table('t'), table('neuve')], 20);
    expect(d.superposer(table('neuve')).x).toBe(5);
    await attendre();
    expect(requetes.map((r) => r.changements)).toEqual([
        [{ id: 'neuve', x: 5 }],
    ]);
});

it('envoyerMaintenant : sans attendre la fin du délai', () => {
    const d = creer();
    d.enregistrer([{ id: 't', width: 300 }], 400);
    expect(requetes).toEqual([]);
    d.envoyerMaintenant();
    expect(requetes).toHaveLength(1);
});
