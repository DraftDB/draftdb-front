const NOM = 'draftdb-auth';

let file: Promise<unknown> = Promise.resolve();

/**
 * Exécute une seule action à la fois parmi celles qui changent le cookie de
 * connexion : rafraîchir, se connecter, se déconnecter. Le serveur remplace le
 * refresh token à chaque rafraîchissement : deux onglets qui l'enverraient en
 * même temps utiliseraient deux fois le même, et l'un serait refusé.
 *
 * Le verrou vaut pour tous les onglets avec `navigator.locks`. Sans cette API
 * (page servie en HTTP hors localhost), il ne vaut que pour cet onglet.
 */
export const avecVerrouAuth = <T>(action: () => Promise<T>): Promise<T> => {
    const locks = globalThis.navigator?.locks;
    if (locks) {
        return locks.request(NOM, action) as Promise<T>;
    }
    const resultat = file.then(action);
    file = resultat.catch(() => undefined);
    return resultat;
};
