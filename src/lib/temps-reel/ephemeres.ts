import type { MessageEphemere } from './messages';

/**
 * Ce que font les autres en ce moment (contrat § 3.16) : gestes, curseurs et
 * sélections. Jamais enregistré. Hors de l'état React : à 20 messages par
 * seconde et par personne, seul ce qui les affiche doit se redessiner.
 */

/** Valeur lue par `useSyncExternalStore`. */
export interface Magasin<T> {
    lire: () => T;
    abonner: (prevenir: () => void) => () => void;
}

/** Position d'une table pendant le geste d'un autre. */
export interface Geste {
    x: number;
    y: number;
    /** Dernière opération que l'auteur du geste avait affichée. */
    numero: number;
    idConnexion: string;
    recu: number;
}
export interface Curseur {
    idConnexion: string;
    idUtilisateur: string;
    x: number;
    y: number;
    recu: number;
}
interface Selection {
    idConnexion: string;
    idUtilisateur: string;
    idElement: string | null;
}

export interface Ephemeres {
    /** Par table. */
    gestes: Magasin<ReadonlyMap<string, Geste>>;
    curseurs: Magasin<readonly Curseur[]>;
    /** Par table : les personnes qui l'ont sélectionnée. */
    selections: Magasin<ReadonlyMap<string, readonly string[]>>;
    recevoir: (message: MessageEphemere) => void;
    /** Nouvelle connexion : seules les sélections sont retenues. */
    reinitialiser: (selections: Selection[]) => void;
    /** Départ d'une connexion. */
    retirer: (idConnexion: string) => void;
    vider: () => void;
}

const DUREE_MS = 5_000;

export const creerMagasin = <T>(initiale: T) => {
    let valeur = initiale;
    const abonnes = new Set<() => void>();
    return {
        lire: () => valeur,
        ecrire: (suivante: T) => {
            valeur = suivante;
            abonnes.forEach((prevenir) => prevenir());
        },
        abonner: (prevenir: () => void) => {
            abonnes.add(prevenir);
            return () => {
                abonnes.delete(prevenir);
            };
        },
    };
};

/** `idCompte` : ses autres onglets ne sont pas montrés comme quelqu'un d'autre. */
export const creerEphemeres = (idCompte: string | undefined): Ephemeres => {
    const gestes = creerMagasin<ReadonlyMap<string, Geste>>(new Map());
    const curseurs = creerMagasin<readonly Curseur[]>([]);
    const selections = creerMagasin<ReadonlyMap<string, readonly string[]>>(
        new Map()
    );
    let connexions: Selection[] = [];
    let minuteur: ReturnType<typeof setTimeout> | undefined;

    const garderGestes = (garder: (geste: Geste) => boolean) => {
        const restent = [...gestes.lire()].filter(([, geste]) => garder(geste));
        if (restent.length < gestes.lire().size) {
            gestes.ecrire(new Map(restent));
        }
    };
    const garderCurseurs = (garder: (curseur: Curseur) => boolean) => {
        const restent = curseurs.lire().filter(garder);
        if (restent.length < curseurs.lire().length) {
            curseurs.ecrire(restent);
        }
    };
    const poserSelections = (suivantes: Selection[]) => {
        connexions = suivantes.filter(
            ({ idUtilisateur, idElement }) =>
                idElement !== null && idUtilisateur !== idCompte
        );
        const parTable = new Map<string, string[]>();
        for (const { idElement, idUtilisateur } of connexions) {
            const personnes = parTable.get(idElement!) ?? [];
            if (!personnes.includes(idUtilisateur)) {
                parTable.set(idElement!, [...personnes, idUtilisateur]);
            }
        }
        if (parTable.size > 0 || selections.lire().size > 0) {
            selections.ecrire(parTable);
        }
    };

    const purger = () => {
        minuteur = undefined;
        const limite = Date.now() - DUREE_MS;
        garderGestes(({ recu }) => recu > limite);
        garderCurseurs(({ recu }) => recu > limite);
        surveiller();
    };
    const surveiller = () => {
        if (
            minuteur === undefined &&
            (gestes.lire().size > 0 || curseurs.lire().length > 0)
        ) {
            minuteur = setTimeout(purger, 1_000);
        }
    };

    const reinitialiser = (suivantes: Selection[]) => {
        clearTimeout(minuteur);
        minuteur = undefined;
        garderGestes(() => false);
        garderCurseurs(() => false);
        poserSelections(suivantes);
    };

    return {
        gestes,
        curseurs,
        selections,
        recevoir: (message) => {
            const { idConnexion, idUtilisateur } = message;
            const recu = Date.now();
            if (message.type === 'deplacement') {
                const suivants = new Map(gestes.lire());
                for (const { id, x, y } of message.tables) {
                    const { numero } = message;
                    suivants.set(id, { x, y, numero, idConnexion, recu });
                }
                gestes.ecrire(suivants);
            } else if (message.type === 'curseur') {
                if (idUtilisateur !== idCompte) {
                    const { x, y } = message;
                    const curseur = { idConnexion, idUtilisateur, x, y, recu };
                    const actuels = curseurs.lire();
                    curseurs.ecrire(
                        actuels.some((c) => c.idConnexion === idConnexion)
                            ? actuels.map((c) =>
                                  c.idConnexion === idConnexion ? curseur : c
                              )
                            : [...actuels, curseur]
                    );
                }
            } else {
                poserSelections([
                    ...connexions.filter((c) => c.idConnexion !== idConnexion),
                    {
                        idConnexion,
                        idUtilisateur,
                        idElement: message.idElement,
                    },
                ]);
            }
            surveiller();
        },
        reinitialiser,
        retirer: (idConnexion) => {
            garderGestes((geste) => geste.idConnexion !== idConnexion);
            garderCurseurs((curseur) => curseur.idConnexion !== idConnexion);
            poserSelections(
                connexions.filter((c) => c.idConnexion !== idConnexion)
            );
        },
        vider: () => reinitialiser([]),
    };
};
