import { baseUrl } from '@/lib/api/http-core';
import { rafraichirSession } from '@/lib/auth/auth-service';
import { getAuthSession } from '@/lib/auth/auth-session';
import { lireMessage } from './messages';
import type { MessageEnvoye, MessageTempsReel } from './messages';

/**
 * Canal temps réel d'un projet (contrat § 3.16) : ouverture, authentification et
 * reconnexion. Le serveur y pousse les nouvelles ; les écritures restent en REST.
 */

export type EtatCanal = 'connexion' | 'en_direct' | 'reconnexion';
export type MotifFin = 'acces_retire' | 'projet_introuvable';

export interface OptionsCanal {
    idProjet: string;
    surEtat: (etat: EtatCanal) => void;
    /** Messages lisibles, à partir de `auth_ok`. */
    surMessage: (message: MessageTempsReel) => void;
    /** Le serveur refuse l'accès au projet : le canal ne se rouvre plus. */
    surFin: (motif: MotifFin) => void;
}

export interface Canal {
    /** Sans effet pendant une coupure : ces messages ne sont pas garantis. */
    envoyer: (message: MessageEnvoye) => void;
    fermer: () => void;
}

const JETON_REFUSE = 4401;
const FINS: Partial<Record<number, MotifFin>> = {
    4403: 'acces_retire',
    4404: 'projet_introuvable',
};

const DELAI_AUTH_MS = 10_000;
const DELAI_MIN_MS = 1_000;
const DELAI_MAX_MS = 30_000;
/** Durée à partir de laquelle une connexion est jugée bonne. */
const STABLE_MS = 10_000;
/** Octets en attente au-delà desquels le réseau ne suit plus. */
const TAMPON_MAX = 16_384;

const adresse = (idProjet: string): string => {
    const url = new URL(
        `${baseUrl()}/api/projets/${encodeURIComponent(idProjet)}/temps-reel`,
        window.location.href
    );
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    return url.href;
};

/** Ouvre le canal et le garde ouvert. */
export const ouvrirCanal = ({
    idProjet,
    surEtat,
    surMessage,
    surFin,
}: OptionsCanal): Canal => {
    let socket: WebSocket | undefined;
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    let echecs = 0;
    let etat: EtatCanal | undefined;
    // Change à chaque tentative et à la fermeture : ce qui vient d'une tentative
    // précédente (message, fermeture, rafraîchissement) ne compte plus.
    let tentative = 0;

    const changerEtat = (suivant: EtatCanal) => {
        if (etat !== suivant) {
            etat = suivant;
            surEtat(suivant);
        }
    };

    const abandonner = (): number => {
        clearTimeout(minuteur);
        socket?.close();
        socket = undefined;
        tentative += 1;
        return tentative;
    };

    const reessayerPlusTard = () => {
        abandonner();
        changerEtat('reconnexion');
        const delai = Math.min(DELAI_MIN_MS * 2 ** echecs, DELAI_MAX_MS);
        echecs += 1;
        // Part aléatoire : après un redémarrage du serveur, les clients ne
        // reviennent pas tous au même instant.
        minuteur = setTimeout(connecter, (delai / 2) * (1 + Math.random()));
    };

    const rafraichirPuisConnecter = async (jetonRefuse: string) => {
        const courante = abandonner();
        changerEtat('reconnexion');
        // Une requête a peut-être déjà obtenu un nouveau jeton.
        if (getAuthSession()?.accessToken === jetonRefuse) {
            const resultat = await rafraichirSession();
            if (courante !== tentative) {
                return;
            }
            if (resultat === 'injoignable') {
                reessayerPlusTard();
                return;
            }
        }
        connecter({ apresRafraichissement: true });
    };

    const connecter = ({ apresRafraichissement = false } = {}) => {
        const courante = abandonner();
        const jeton = getAuthSession()?.accessToken;
        if (!jeton) {
            // Session finie : la garde des routes mène à la connexion.
            return;
        }
        const nouveau = new WebSocket(adresse(idProjet));
        socket = nouveau;
        let authentifie = false;
        minuteur = setTimeout(reessayerPlusTard, DELAI_AUTH_MS);

        nouveau.onopen = () => {
            if (courante === tentative) {
                // Dans un message et non dans l'URL, qui finirait dans les
                // journaux.
                nouveau.send(
                    JSON.stringify({ type: 'auth', jeton_acces: jeton })
                );
            }
        };
        nouveau.onmessage = ({ data }) => {
            const message = courante === tentative ? lireMessage(data) : null;
            if (!message) {
                return;
            }
            if (message.type === 'auth_ok') {
                authentifie = true;
                clearTimeout(minuteur);
                minuteur = setTimeout(() => {
                    echecs = 0;
                }, STABLE_MS);
                changerEtat('en_direct');
            }
            if (authentifie) {
                surMessage(message);
            }
        };
        nouveau.onclose = ({ code }) => {
            if (courante !== tentative) {
                return;
            }
            const fin = FINS[code];
            if (fin) {
                arreter();
                surFin(fin);
            } else if (code === JETON_REFUSE && !apresRafraichissement) {
                void rafraichirPuisConnecter(jeton);
            } else {
                reessayerPlusTard();
            }
        };
    };

    // Au changement de réseau, une connexion peut être morte sans le savoir.
    const surRetourReseau = () => {
        changerEtat('reconnexion');
        connecter();
    };

    const arreter = () => {
        abandonner();
        window.removeEventListener('online', surRetourReseau);
        window.removeEventListener('offline', reessayerPlusTard);
    };

    window.addEventListener('online', surRetourReseau);
    window.addEventListener('offline', reessayerPlusTard);
    changerEtat('connexion');
    connecter();
    return {
        envoyer: (message) => {
            if (
                etat === 'en_direct' &&
                socket?.readyState === WebSocket.OPEN &&
                socket.bufferedAmount < TAMPON_MAX
            ) {
                socket.send(JSON.stringify(message));
            }
        },
        fermer: arreter,
    };
};
