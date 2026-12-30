import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { creerSuivi } from '../suivi';
import type { Relecture, Suivi } from '../suivi';

const journal: string[] = [];
const relire = vi.fn<() => Promise<Relecture>>();
let suivi: Suivi;

const appliquer = (nom: string) => () => {
    journal.push(nom);
};
const relecture = (numero: number): Relecture => ({
    numero,
    appliquer: appliquer(`GET ${numero}`),
});
const attendre = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
    vi.useFakeTimers();
    journal.length = 0;
    relire.mockReset();
    suivi = creerSuivi({ numero: 10, relire });
});
afterEach(() => {
    suivi.arreter();
    vi.useRealTimers();
});

describe('ordre des numéros', () => {
    it('applique le suivant, ignore le déjà vu', () => {
        suivi.recevoir(10, appliquer('vieux'));
        suivi.recevoir(11, appliquer('a'));
        suivi.recevoir(11, appliquer('écho'));
        suivi.recevoir(12, appliquer('b'));
        expect(journal).toEqual(['a', 'b']);
    });

    it('dans le désordre : attend celle qui manque, sans relire', async () => {
        suivi.recevoir(13, appliquer('c'));
        suivi.recevoir(12, appliquer('b'));
        expect(journal).toEqual([]);
        await attendre(1_999);
        suivi.recevoir(11, appliquer('a'));
        expect(journal).toEqual(['a', 'b', 'c']);
        await attendre(60_000);
        expect(relire).not.toHaveBeenCalled();
    });

    it('trou de 2 s : relit, puis applique seulement ce qui dépasse', async () => {
        relire.mockResolvedValue(relecture(13));
        suivi.recevoir(12, appliquer('b'));
        suivi.recevoir(14, appliquer('d'));
        await attendre(2_000);
        expect(journal).toEqual(['GET 13', 'd']);
        await attendre(60_000);
        expect(relire).toHaveBeenCalledTimes(1);
    });

    it('un second trou, après le premier, a aussi droit à ses 2 s', async () => {
        relire.mockResolvedValue(relecture(14));
        suivi.recevoir(12, appliquer('b'));
        await attendre(1_500);
        suivi.recevoir(14, appliquer('d'));
        suivi.recevoir(11, appliquer('a'));
        expect(journal).toEqual(['a', 'b']);
        await attendre(1_999);
        expect(relire).not.toHaveBeenCalled();
        await attendre(1);
        expect(relire).toHaveBeenCalledTimes(1);
    });
});

it('numéro que le serveur ne connaît pas : oublié après une relecture', async () => {
    relire.mockResolvedValue(relecture(10));
    suivi.recevoir(50, appliquer('intrus'));
    await attendre(60_000);
    expect(relire).toHaveBeenCalledTimes(1);
    expect(journal).toEqual(['GET 10']);
});

describe('synchroniser', () => {
    it('même numéro ou plus petit : rien', async () => {
        suivi.synchroniser(10);
        suivi.synchroniser(3);
        await attendre(60_000);
        expect(relire).not.toHaveBeenCalled();
    });

    it('plus grand : relit aussitôt, et les suivantes attendent', async () => {
        relire.mockResolvedValue(relecture(12));
        suivi.synchroniser(12);
        suivi.recevoir(13, appliquer('c'));
        expect(journal).toEqual([]);
        await attendre(0);
        expect(journal).toEqual(['GET 12', 'c']);
    });

    it('demandé pendant une relecture trop ancienne : relit encore', async () => {
        relire
            .mockResolvedValueOnce(relecture(12))
            .mockResolvedValueOnce(relecture(15));
        suivi.synchroniser(12);
        suivi.synchroniser(15);
        await attendre(2_000);
        expect(journal).toEqual(['GET 12', 'GET 15']);
        expect(relire).toHaveBeenCalledTimes(2);
    });

    it('réponse dépassée par une opération reçue entre-temps : jamais de retour en arrière', async () => {
        let repondre!: (r: Relecture) => void;
        relire.mockReturnValueOnce(
            new Promise((resolve) => {
                repondre = resolve;
            })
        );
        relire.mockResolvedValue(relecture(11));
        suivi.actualiser();
        suivi.recevoir(11, appliquer('a'));
        repondre(relecture(10));
        await attendre(60_000);
        expect(journal).toEqual(['a', 'GET 11']);
    });
});

it('relecture en échec : nouvel essai après 2, 4, 8… 30 s', async () => {
    relire.mockRejectedValue(new Error('réseau'));
    suivi.synchroniser(11);
    await attendre(0);
    let appels = 1;
    for (const delai of [2, 4, 8, 16, 30, 30]) {
        await attendre(delai * 1000 - 1);
        expect(relire).toHaveBeenCalledTimes(appels);
        await attendre(1);
        appels += 1;
        expect(relire).toHaveBeenCalledTimes(appels);
    }
    relire.mockResolvedValue(relecture(11));
    await attendre(30_000);
    expect(journal).toEqual(['GET 11']);
});

it('actualiser : relit même sans nouveau numéro', async () => {
    relire.mockResolvedValue(relecture(10));
    suivi.actualiser();
    await attendre(60_000);
    expect(journal).toEqual(['GET 10']);
    expect(relire).toHaveBeenCalledTimes(1);
});

describe('suspendre', () => {
    it('garde les opérations et les applique à la reprise', async () => {
        suivi.suspendre();
        suivi.recevoir(11, appliquer('a'));
        suivi.recevoir(12, appliquer('b'));
        await attendre(10_000);
        expect(journal).toEqual([]);
        expect(relire).not.toHaveBeenCalled();
        suivi.reprendre();
        expect(journal).toEqual(['a', 'b']);
    });

    it('relecture demandée ou finie pendant ce temps : faite à la reprise', async () => {
        relire.mockResolvedValue(relecture(12));
        suivi.synchroniser(12);
        suivi.suspendre();
        await attendre(10_000);
        expect(journal).toEqual([]);
        suivi.reprendre();
        await attendre(0);
        expect(journal).toEqual(['GET 12']);
    });
});

it('arrêté : ni opération, ni relecture, même déjà partie', async () => {
    relire.mockResolvedValue(relecture(12));
    suivi.synchroniser(12);
    suivi.arreter();
    suivi.recevoir(11, appliquer('a'));
    suivi.synchroniser(20);
    await attendre(60_000);
    expect(journal).toEqual([]);
    expect(relire).toHaveBeenCalledTimes(1);
});
