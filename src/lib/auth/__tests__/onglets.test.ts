import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionDeTest } from '@/test/session';
import type * as Session from '../auth-session';
import type * as Onglets from '../onglets';

/** Canal minimal : un message va aux autres canaux du même nom, pas au sien. */
class FauxCanal extends EventTarget {
    static ouverts: FauxCanal[] = [];
    static messages: unknown[] = [];
    constructor(readonly name: string) {
        super();
        FauxCanal.ouverts.push(this);
    }
    postMessage(data: unknown) {
        FauxCanal.messages.push(data);
        FauxCanal.ouverts
            .filter((canal) => canal !== this && canal.name === this.name)
            .forEach((canal) =>
                canal.dispatchEvent(new MessageEvent('message', { data }))
            );
    }
}

describe('onglets', () => {
    // Rechargés à chaque test : le canal est gardé dans le module.
    let onglets: typeof Onglets;
    let session: typeof Session;
    let autreOnglet: FauxCanal;
    let arreter: () => void;

    beforeEach(async () => {
        FauxCanal.ouverts = [];
        FauxCanal.messages = [];
        vi.stubGlobal('BroadcastChannel', FauxCanal);
        session = await import('../auth-session');
        onglets = await import('../onglets');
        arreter = onglets.ecouterAutresOnglets();
        autreOnglet = new FauxCanal('draftdb-auth');
        session.setAuthSession(sessionDeTest());
    });

    afterEach(() => {
        arreter();
        vi.unstubAllGlobals();
        vi.resetModules();
    });

    it.each([
        [true, 'volontaire'],
        [false, 'volontaire_non_fermee'],
    ])(
        'déconnexion dans un autre onglet (serveur : %s)',
        (fermeeSurServeur, motif) => {
            autreOnglet.postMessage({ type: 'deconnexion', fermeeSurServeur });
            expect(session.getAuthState()).toEqual({
                statut: 'deconnecte',
                motif,
            });
        }
    );

    it('connexion du même compte ailleurs : rien ne change', () => {
        autreOnglet.postMessage({ type: 'connexion', idCompte: 'u1' });
        expect(session.getAuthSession()).not.toBeNull();
    });

    it('connexion d’un autre compte ailleurs : session fermée', () => {
        autreOnglet.postMessage({ type: 'connexion', idCompte: 'u2' });
        expect(session.getAuthSession()).toBeNull();
    });

    it('les messages ne contiennent jamais de jeton', () => {
        onglets.annoncerConnexion('u1');
        onglets.annoncerDeconnexion(true);
        expect(FauxCanal.messages).toEqual([
            { type: 'connexion', idCompte: 'u1' },
            { type: 'deconnexion', fermeeSurServeur: true },
        ]);
        // Et l'onglet qui annonce ne réagit pas à son propre message.
        expect(session.getAuthSession()).not.toBeNull();
    });
});
