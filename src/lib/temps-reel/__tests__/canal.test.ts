import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    env: { API_URL: '/' },
    rafraichir: vi.fn(),
}));
vi.mock('@/lib/env', () => mocks.env);
vi.mock('@/lib/auth/auth-service', () => ({
    rafraichirSession: mocks.rafraichir,
}));

import { clearAuthSession, setAuthSession } from '@/lib/auth/auth-session';
import { authOk, FauxWebSocket } from '@/test/faux-websocket';
import { JETON, sessionDeTest } from '@/test/session';
import { ouvrirCanal } from '../canal';
import type { Canal } from '../canal';

const surEtat = vi.fn();
const surMessage = vi.fn();
const surFin = vi.fn();
let canal: Canal | undefined;
const fermer = () => canal?.fermer();

const ouvrir = () => {
    canal = ouvrirCanal({ idProjet: 'p 1', surEtat, surMessage, surFin });
};
const nb = () => FauxWebSocket.ouverts.length;
const connecter = () => {
    FauxWebSocket.dernier.accepter();
    FauxWebSocket.dernier.recevoir(authOk());
};
const attendre = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    mocks.env.API_URL = '/';
    // Hasard au maximum : les délais valent exactement 1 s, 2 s, 4 s…
    vi.spyOn(Math, 'random').mockReturnValue(1);
    FauxWebSocket.installer();
    setAuthSession(sessionDeTest());
});

afterEach(() => {
    fermer();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('ouverture', () => {
    it('même origine : ws, identifiant encodé, jeton dans le premier message et jamais dans l’URL', () => {
        ouvrir();
        const socket = FauxWebSocket.dernier;
        const url = new URL(socket.url);
        expect(url.protocol).toBe('ws:');
        expect(url.host).toBe(window.location.host);
        expect(url.pathname).toBe('/api/projets/p%201/temps-reel');
        expect(socket.url).not.toContain(JETON);

        socket.accepter();
        expect(socket.envoyes).toEqual([{ type: 'auth', jeton_acces: JETON }]);
    });

    it('API en HTTPS sur une autre adresse : wss', () => {
        mocks.env.API_URL = 'https://api.exemple.fr/';
        ouvrir();
        expect(FauxWebSocket.dernier.url).toBe(
            'wss://api.exemple.fr/api/projets/p%201/temps-reel'
        );
    });

    it('rien n’est transmis avant auth_ok ; l’état suit', () => {
        ouvrir();
        expect(surEtat.mock.calls).toEqual([['connexion']]);
        FauxWebSocket.dernier.accepter();
        FauxWebSocket.dernier.recevoir({
            type: 'connexion_fermee',
            id_connexion: 'c9',
        });
        expect(surMessage).not.toHaveBeenCalled();

        FauxWebSocket.dernier.recevoir(authOk());
        expect(surEtat).toHaveBeenLastCalledWith('en_direct');
        expect(surMessage).toHaveBeenCalledTimes(1);
        FauxWebSocket.dernier.recevoir('illisible');
        expect(surMessage).toHaveBeenCalledTimes(1);
    });

    it('sans auth_ok au bout de 10 s : nouvelle tentative', async () => {
        ouvrir();
        FauxWebSocket.dernier.accepter();
        await attendre(10_000);
        expect(surEtat).toHaveBeenLastCalledWith('reconnexion');
        expect(FauxWebSocket.ouverts[0].readyState).toBe(FauxWebSocket.CLOSED);
        await attendre(1_000);
        expect(nb()).toBe(2);
    });
});

describe('reconnexion', () => {
    it('1, 2, 4… puis 30 s au plus', async () => {
        ouvrir();
        for (const delai of [1, 2, 4, 8, 16, 30, 30]) {
            const avant = nb();
            FauxWebSocket.dernier.couper();
            await attendre(delai * 1000 - 1);
            expect(nb()).toBe(avant);
            await attendre(1);
            expect(nb()).toBe(avant + 1);
        }
    });

    it('part aléatoire : au plus tôt à la moitié du délai', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0);
        ouvrir();
        FauxWebSocket.dernier.couper();
        await attendre(499);
        expect(nb()).toBe(1);
        await attendre(1);
        expect(nb()).toBe(2);
    });

    it('le délai ne repart de 1 s qu’après 10 s de connexion', async () => {
        ouvrir();
        connecter();
        FauxWebSocket.dernier.couper();
        await attendre(1_000);
        // Acceptée puis coupée aussitôt : pas de rafale.
        connecter();
        FauxWebSocket.dernier.couper(1013);
        await attendre(1_999);
        expect(nb()).toBe(2);
        await attendre(1);
        expect(nb()).toBe(3);

        connecter();
        await attendre(10_000);
        FauxWebSocket.dernier.couper();
        await attendre(1_000);
        expect(nb()).toBe(4);
    });

    it('retour du réseau : reconnexion sans attendre', () => {
        ouvrir();
        FauxWebSocket.dernier.couper();
        window.dispatchEvent(new Event('online'));
        expect(nb()).toBe(2);
    });

    it.each(['online', 'offline'])(
        '%s : la connexion est refaite, une seule reste',
        async (evenement) => {
            ouvrir();
            connecter();
            window.dispatchEvent(new Event(evenement));
            expect(FauxWebSocket.ouverts[0].readyState).toBe(
                FauxWebSocket.CLOSED
            );
            expect(surEtat).toHaveBeenLastCalledWith('reconnexion');
            await attendre(1_000);
            expect(nb()).toBe(2);
            // L'ancienne connexion ne compte plus.
            FauxWebSocket.ouverts[0].couper(4403);
            expect(surFin).not.toHaveBeenCalled();
            await attendre(5_000);
            expect(nb()).toBe(2);
        }
    );
});

describe('jeton refusé (4401)', () => {
    it('rafraîchi puis reconnecté aussitôt avec le nouveau jeton', async () => {
        mocks.rafraichir.mockImplementation(async () => {
            setAuthSession(sessionDeTest({ accessToken: 'nouveau' }));
            return 'ok';
        });
        ouvrir();
        FauxWebSocket.dernier.accepter();
        FauxWebSocket.dernier.couper(4401);
        await attendre(0);
        expect(nb()).toBe(2);
        FauxWebSocket.dernier.accepter();
        expect(FauxWebSocket.dernier.envoyes).toEqual([
            { type: 'auth', jeton_acces: 'nouveau' },
        ]);
    });

    it('jeton déjà remplacé par une requête : pas de rafraîchissement de plus', async () => {
        ouvrir();
        FauxWebSocket.dernier.accepter();
        setAuthSession(sessionDeTest({ accessToken: 'nouveau' }));
        FauxWebSocket.dernier.couper(4401);
        await attendre(0);
        expect(mocks.rafraichir).not.toHaveBeenCalled();
        FauxWebSocket.dernier.accepter();
        expect(FauxWebSocket.dernier.envoyes).toEqual([
            { type: 'auth', jeton_acces: 'nouveau' },
        ]);
    });

    it('refusé une seconde fois : pas de boucle, délai normal', async () => {
        mocks.rafraichir.mockResolvedValue('ok');
        ouvrir();
        FauxWebSocket.dernier.couper(4401);
        await attendre(0);
        FauxWebSocket.dernier.couper(4401);
        await attendre(999);
        expect(nb()).toBe(2);
        expect(mocks.rafraichir).toHaveBeenCalledTimes(1);
        await attendre(1);
        expect(nb()).toBe(3);
        // Une tentative plus tard, le jeton peut de nouveau être rafraîchi.
        FauxWebSocket.dernier.couper(4401);
        await attendre(0);
        expect(mocks.rafraichir).toHaveBeenCalledTimes(2);
        expect(nb()).toBe(4);
    });

    it('session finie : arrêt', async () => {
        mocks.rafraichir.mockImplementation(async () => {
            clearAuthSession('expiree');
            return 'refuse';
        });
        ouvrir();
        FauxWebSocket.dernier.couper(4401);
        await attendre(60_000);
        expect(nb()).toBe(1);
        expect(surFin).not.toHaveBeenCalled();
    });

    it('serveur injoignable pendant le rafraîchissement : délai normal', async () => {
        mocks.rafraichir.mockResolvedValue('injoignable');
        ouvrir();
        FauxWebSocket.dernier.couper(4401);
        await attendre(999);
        expect(nb()).toBe(1);
        await attendre(1);
        expect(nb()).toBe(2);
    });

    it('canal fermé pendant le rafraîchissement : rien ne se rouvre', async () => {
        let finir: (resultat: string) => void = () => {};
        mocks.rafraichir.mockReturnValue(
            new Promise((resolve) => {
                finir = resolve;
            })
        );
        ouvrir();
        FauxWebSocket.dernier.couper(4401);
        fermer();
        finir('ok');
        await attendre(60_000);
        expect(nb()).toBe(1);
    });
});

it('envoyer : seulement une fois authentifié, jamais pendant une coupure', async () => {
    const curseur = { type: 'curseur', x: 1, y: 2 } as const;
    ouvrir();
    const socket = FauxWebSocket.dernier;
    canal?.envoyer(curseur);
    socket.accepter();
    canal?.envoyer(curseur);
    expect(socket.envoyes).toHaveLength(1);
    socket.recevoir(authOk());
    canal?.envoyer(curseur);
    expect(socket.envoyes[1]).toEqual(curseur);
    socket.bufferedAmount = 100_000;
    canal?.envoyer(curseur);
    socket.couper();
    canal?.envoyer(curseur);
    expect(socket.envoyes).toHaveLength(2);
});

describe('fin', () => {
    it.each([
        [4403, 'acces_retire'],
        [4404, 'projet_introuvable'],
    ])('%i : arrêt définitif, annoncé une fois', async (code, motif) => {
        ouvrir();
        connecter();
        FauxWebSocket.dernier.couper(code);
        window.dispatchEvent(new Event('online'));
        await attendre(60_000);
        expect(surFin.mock.calls).toEqual([[motif]]);
        expect(nb()).toBe(1);
    });

    it('fermer : plus de connexion, de message ni de tentative', async () => {
        ouvrir();
        connecter();
        const socket = FauxWebSocket.dernier;
        vi.clearAllMocks();
        fermer();
        expect(socket.readyState).toBe(FauxWebSocket.CLOSED);
        socket.recevoir(authOk());
        socket.couper();
        window.dispatchEvent(new Event('online'));
        await attendre(60_000);
        expect(nb()).toBe(1);
        expect(surEtat).not.toHaveBeenCalled();
        expect(surMessage).not.toHaveBeenCalled();
    });

    it('fermer pendant l’attente annule la tentative', async () => {
        ouvrir();
        FauxWebSocket.dernier.couper();
        fermer();
        await attendre(60_000);
        expect(nb()).toBe(1);
    });
});
