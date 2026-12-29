import {
    changerMotDePasse as envoyerMotDePasse,
    inscrire,
    rafraichir,
    seConnecter,
    seDeconnecter,
} from '@/lib/api/auth-api';
import type { ChangementMotDePasse, Identifiants } from '@/lib/api/auth-api';
import { ApiError } from '@/lib/api/http-core';
import type { InscriptionFormValues } from '@/lib/domain/inscription-schema';
import {
    clearAuthSession,
    getAuthGeneration,
    getAuthSession,
    getAuthState,
    setAuthSession,
} from './auth-session';
import type { AuthSession } from './auth-session';
import { preparerCopiesLocales } from './copies-locales';
import { annoncerConnexion, annoncerDeconnexion } from './onglets';
import { avecVerrouAuth } from './verrou-auth';

/**
 * Vie de la session : connexion, rafraîchissement, déconnexion, et relance des
 * requêtes refusées par un 401.
 */

// ---------------------------------------------------------------------------
// Connexion et inscription
// ---------------------------------------------------------------------------

const ouvrirSession = (appel: () => Promise<AuthSession>): Promise<void> =>
    avecVerrouAuth(async () => {
        const session = await appel();
        // Avant l'ouverture : aucune page ne doit voir les copies d'un autre.
        await preparerCopiesLocales(session.compte.id);
        setAuthSession(session);
        annoncerConnexion(session.compte.id);
    });

export const connecter = (identifiants: Identifiants): Promise<void> =>
    ouvrirSession(() => seConnecter(identifiants));

export const creerCompte = (values: InscriptionFormValues): Promise<void> =>
    ouvrirSession(() => inscrire(values));

// ---------------------------------------------------------------------------
// Rafraîchissement
// ---------------------------------------------------------------------------

export type ResultatRafraichissement =
    | 'ok'
    /** Le serveur ne reconnaît plus la connexion : session vidée. */
    | 'refuse'
    /** Pas de réponse exploitable : la session n'est pas touchée. */
    | 'injoignable'
    /** Connexion ou déconnexion pendant l'attente : réponse ignorée. */
    | 'annule';

const lancerRafraichissement = async (
    generation: number
): Promise<ResultatRafraichissement> => {
    const perime = () => generation !== getAuthGeneration();
    const compteAvant = getAuthSession()?.compte.id;
    try {
        return await avecVerrouAuth(async () => {
            if (perime()) {
                return 'annule';
            }
            const session = await rafraichir();
            if (perime()) {
                return 'annule';
            }
            // Un autre compte s'est connecté dans un autre onglet : les
            // requêtes de celui-ci ne doivent pas partir en son nom.
            if (compteAvant && compteAvant !== session.compte.id) {
                clearAuthSession('expiree');
                return 'refuse';
            }
            await preparerCopiesLocales(session.compte.id);
            if (perime()) {
                return 'annule';
            }
            setAuthSession(session);
            return 'ok';
        });
    } catch (error) {
        if (perime()) {
            return 'annule';
        }
        if (error instanceof ApiError && error.status === 401) {
            clearAuthSession(compteAvant ? 'expiree' : 'absente');
            return 'refuse';
        }
        return 'injoignable';
    }
};

let enCours:
    | { generation: number; promesse: Promise<ResultatRafraichissement> }
    | undefined;

/**
 * Demande un nouveau JWT d'accès. Un seul appel à la fois dans l'onglet, partagé
 * par toutes les requêtes, et un seul à la fois entre les onglets.
 */
export const rafraichirSession = (): Promise<ResultatRafraichissement> => {
    // Après une déconnexion, seul un nouveau mot de passe rouvre la session,
    // même si le cookie est encore valide (serveur injoignable).
    if (getAuthState().statut === 'deconnecte') {
        return Promise.resolve('annule');
    }
    const generation = getAuthGeneration();
    if (enCours?.generation === generation) {
        return enCours.promesse;
    }
    const courant = {
        generation,
        promesse: lancerRafraichissement(generation).finally(() => {
            if (enCours === courant) {
                enCours = undefined;
            }
        }),
    };
    enCours = courant;
    return courant.promesse;
};

// ---------------------------------------------------------------------------
// Requêtes au nom du compte
// ---------------------------------------------------------------------------

export class SessionIndisponibleError extends Error {
    readonly cas: 'absente' | 'injoignable';

    constructor(cas: 'absente' | 'injoignable') {
        super(
            cas === 'absente'
                ? 'Aucune session ouverte'
                : 'Serveur injoignable pendant le rafraîchissement'
        );
        this.name = 'SessionIndisponibleError';
        this.cas = cas;
    }
}

/** ApiError et VersionApiError portent toutes deux le statut HTTP. */
const est401 = (error: unknown): boolean =>
    error instanceof Error && 'status' in error && error.status === 401;

/**
 * Envoie une requête avec le JWT d'accès. Sur un 401 : un rafraîchissement
 * partagé, puis une seule relance. Un second 401 vide la session, et la garde
 * des routes ramène à la connexion. Sans session, rien n'est envoyé.
 *
 * Un 401 veut dire que le serveur n'a rien fait : relancer une écriture ne peut
 * pas la faire deux fois.
 */
export const executerAvecSession = async <T>(
    envoyer: (jeton: string) => Promise<T>
): Promise<T> => {
    const avant = getAuthSession();
    if (!avant) {
        throw new SessionIndisponibleError('absente');
    }
    let refus: unknown;
    try {
        return await envoyer(avant.accessToken);
    } catch (error) {
        if (!est401(error)) {
            throw error;
        }
        refus = error;
    }

    // Une autre requête a peut-être déjà obtenu un nouveau jeton.
    if (getAuthSession()?.accessToken === avant.accessToken) {
        const resultat = await rafraichirSession();
        if (resultat === 'injoignable') {
            throw new SessionIndisponibleError('injoignable');
        }
    }
    const apres = getAuthSession();
    if (!apres || apres.compte.id !== avant.compte.id) {
        throw refus;
    }

    try {
        return await envoyer(apres.accessToken);
    } catch (error) {
        if (
            est401(error) &&
            getAuthSession()?.accessToken === apres.accessToken
        ) {
            clearAuthSession('expiree');
        }
        throw error;
    }
};

/** Change le mot de passe (CU 0.3). Le serveur ferme les autres connexions. */
export const changerMotDePasse = (
    changement: ChangementMotDePasse
): Promise<void> =>
    executerAvecSession((jeton) => envoyerMotDePasse(changement, jeton));

// ---------------------------------------------------------------------------
// Déconnexion
// ---------------------------------------------------------------------------

/**
 * Ferme la connexion sur le serveur, puis vide la session de tous les onglets,
 * même si le serveur n'a pas répondu : la page de connexion le signale alors.
 *
 * Sous le verrou : un rafraîchissement en cours se termine d'abord, sinon sa
 * réponse remettrait un cookie valide après la déconnexion. Celui qui attend
 * son tour voit que la session a changé et n'envoie rien.
 */
export const deconnecter = (): Promise<void> =>
    avecVerrouAuth(async () => {
        const fermee = await seDeconnecter().then(
            () => true,
            () => false
        );
        clearAuthSession(fermee ? 'volontaire' : 'volontaire_non_fermee');
        annoncerDeconnexion(fermee);
    });
