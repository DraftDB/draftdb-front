import { clearAuthSession, getAuthSession } from './auth-session';

const CANAL = 'draftdb-auth';

/** Jamais de jeton dans un message : seulement ce qui vient de se passer. */
type Message =
    | { type: 'deconnexion'; fermeeSurServeur: boolean }
    | { type: 'connexion'; idCompte: string };

let canal: BroadcastChannel | undefined;

/** Un seul canal par onglet : il ne reçoit pas ses propres messages. */
const getCanal = (): BroadcastChannel | undefined => {
    if (typeof BroadcastChannel !== 'undefined') {
        canal ??= new BroadcastChannel(CANAL);
    }
    return canal;
};

const annoncer = (message: Message): void => getCanal()?.postMessage(message);

export const annoncerDeconnexion = (fermeeSurServeur: boolean): void =>
    annoncer({ type: 'deconnexion', fermeeSurServeur });

export const annoncerConnexion = (idCompte: string): void =>
    annoncer({ type: 'connexion', idCompte });

/**
 * Suit les autres onglets : une déconnexion vaut pour tous (le cookie est
 * partagé), et la connexion d'un autre compte ferme la session de celui-ci.
 */
export const ecouterAutresOnglets = (): (() => void) => {
    const recevoir = ({ data }: MessageEvent<Message>) => {
        if (data.type === 'deconnexion') {
            clearAuthSession(
                data.fermeeSurServeur ? 'volontaire' : 'volontaire_non_fermee'
            );
            return;
        }
        const session = getAuthSession();
        if (session && session.compte.id !== data.idCompte) {
            clearAuthSession('expiree');
        }
    };
    const ecoute = getCanal();
    ecoute?.addEventListener('message', recevoir);
    return () => ecoute?.removeEventListener('message', recevoir);
};
