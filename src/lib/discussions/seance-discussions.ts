import {
    cleErreurDiscussion,
    cloturerDiscussion,
    listerDiscussions,
    ouvrirDiscussion,
    repondreDiscussion,
    rouvrirDiscussion,
} from '@/lib/api/discussions-api';
import type { CleErreurDiscussion } from '@/lib/api/discussions-api';
import { ApiError } from '@/lib/api/http-core';
import { LONGUEUR_MAX_MESSAGE, longueurMessage } from '@/lib/domain/discussion';
import type { Discussion, StatutDiscussion } from '@/lib/domain/discussion';
import { creerMagasin } from '@/lib/temps-reel/ephemeres';
import type { Magasin } from '@/lib/temps-reel/ephemeres';

/**
 * Discussions du projet ouvert (CU 2.8 à 2.11). Hors de l'état React : un
 * message reçu ne redessine que les icônes et les fils concernés, pas le
 * canevas ; une saisie survit à un changement d'onglet.
 */

export interface EtatDiscussions {
    /** La plus récente d'abord. */
    discussions: readonly Discussion[];
    chargement: boolean;
    /** Chargées au moins une fois. */
    charge: boolean;
    erreur: CleErreurDiscussion | null;
}

/** Ce que montre le panneau. */
export interface VueDiscussions {
    /** null : toutes les discussions du projet. */
    element: { id: string; libelle: string } | null;
    /** Formulaire de nouvelle discussion affiché. */
    rediger: boolean;
    /** null : tous les statuts. */
    filtre: StatutDiscussion | null;
    depliees: ReadonlySet<string>;
    /** Discussion dont l'en-tête doit prendre le focus. */
    aFocaliser: string | null;
    /** Change à chaque demande faite depuis le schéma. */
    demande: number;
}

export interface Brouillon {
    texte: string;
    envoi: boolean;
    erreur: CleErreurDiscussion | null;
}

export interface SeanceDiscussions {
    etat: Magasin<EtatDiscussions>;
    vue: Magasin<VueDiscussions>;
    brouillons: Magasin<ReadonlyMap<string, Brouillon>>;
    brouillon: (cle: string) => Brouillon | undefined;
    /** Discussions de l'élément qui ont ce statut. */
    compter: (idElement: string, statut: StatutDiscussion) => number;
    charger: () => Promise<void>;
    /** Discussion reçue par le canal temps réel. */
    recevoir: (discussion: Discussion) => void;
    arreter: () => void;
    /** Montre dans le panneau les discussions d'un élément. */
    montrer: (
        idElement: string,
        libelle: string,
        options?: { rediger?: boolean }
    ) => void;
    changerVue: (vue: Partial<VueDiscussions>) => void;
    /** Sans effet pendant l'envoi de ce texte. */
    ecrire: (cle: string, texte: string) => void;
    /** Efface la saisie, sauf pendant son envoi. */
    abandonner: (cle: string) => void;
    /** Envoie la saisie `nouvelle:<idElement>`. */
    ouvrir: (idElement: string) => Promise<void>;
    /** Envoie la saisie `reponse:<idDiscussion>`. */
    repondre: (idDiscussion: string) => Promise<void>;
    /** Envoie la saisie `cloture:<idDiscussion>`, qui peut être vide. */
    cloturer: (idDiscussion: string) => Promise<void>;
    /** Envoie la saisie `reouverture:<idDiscussion>`, qui peut être vide. */
    rouvrir: (idDiscussion: string) => Promise<void>;
}

export const cleNouvelle = (idElement: string) => `nouvelle:${idElement}`;
export const cleReponse = (idDiscussion: string) => `reponse:${idDiscussion}`;
export const cleCloture = (idDiscussion: string) => `cloture:${idDiscussion}`;
export const cleReouverture = (idDiscussion: string) =>
    `reouverture:${idDiscussion}`;

const parDateDecroissante = (a: Discussion, b: Discussion) =>
    Date.parse(b.dateOuverture) - Date.parse(a.dateOuverture);

/**
 * Rien n'est jamais supprimé, et chaque changement ajoute un message : la plus
 * longue des deux est la plus récente, quel que soit l'ordre d'arrivée.
 */
const fusionner = (
    actuelles: readonly Discussion[],
    recues: readonly Discussion[]
): Discussion[] => {
    const parId = new Map(actuelles.map((d) => [d.id, d]));
    for (const recue of recues) {
        const actuelle = parId.get(recue.id);
        if (!actuelle || recue.messages.length >= actuelle.messages.length) {
            parId.set(recue.id, recue);
        }
    }
    return [...parId.values()].sort(parDateDecroissante);
};

export const creerSeanceDiscussions = ({
    idProjet,
    reveler,
    lister = listerDiscussions,
}: {
    idProjet: string;
    /** Rend le panneau visible. */
    reveler: () => void;
    lister?: typeof listerDiscussions;
}): SeanceDiscussions => {
    const etat = creerMagasin<EtatDiscussions>({
        discussions: [],
        chargement: false,
        charge: false,
        erreur: null,
    });
    const vue = creerMagasin<VueDiscussions>({
        element: null,
        rediger: false,
        filtre: null,
        depliees: new Set(),
        aFocaliser: null,
        demande: 0,
    });
    const brouillons = creerMagasin<ReadonlyMap<string, Brouillon>>(new Map());
    let requete: AbortController | undefined;

    const changerEtat = (suivant: Partial<EtatDiscussions>) =>
        etat.ecrire({ ...etat.lire(), ...suivant });
    const changerVue = (suivante: Partial<VueDiscussions>) =>
        vue.ecrire({ ...vue.lire(), ...suivante });

    const brouillon = (cle: string) => brouillons.lire().get(cle);
    const poserBrouillon = (cle: string, valeur: Brouillon | undefined) => {
        const suivants = new Map(brouillons.lire());
        if (valeur) {
            suivants.set(cle, valeur);
        } else {
            suivants.delete(cle);
        }
        brouillons.ecrire(suivants);
    };

    const recevoir = (discussion: Discussion) =>
        changerEtat({
            discussions: fusionner(etat.lire().discussions, [discussion]),
        });

    const charger = async () => {
        requete?.abort();
        const courante = new AbortController();
        requete = courante;
        changerEtat({ chargement: true, erreur: null });
        try {
            const recues = await lister(idProjet, {
                signal: courante.signal,
            });
            if (requete === courante) {
                changerEtat({
                    discussions: fusionner(etat.lire().discussions, recues),
                    chargement: false,
                    charge: true,
                });
            }
        } catch (error) {
            if (requete === courante) {
                changerEtat({
                    chargement: false,
                    erreur: cleErreurDiscussion(error),
                });
            }
        }
    };

    /** La saisie n'est effacée qu'une fois enregistrée par le serveur. */
    const envoyer = async (
        cle: string,
        action: (contenu: string) => Promise<Discussion | null>,
        {
            facultatif = false,
            apres,
        }: {
            facultatif?: boolean;
            apres?: (discussion: Discussion) => void;
        } = {}
    ) => {
        const saisie = brouillon(cle);
        const texte = saisie?.texte ?? '';
        const longueur = longueurMessage(texte);
        if (
            saisie?.envoi ||
            (longueur === 0 && !facultatif) ||
            longueur > LONGUEUR_MAX_MESSAGE
        ) {
            return;
        }
        poserBrouillon(cle, { texte, envoi: true, erreur: null });
        try {
            const discussion = await action(texte.trim());
            poserBrouillon(cle, undefined);
            if (discussion) {
                recevoir(discussion);
                apres?.(discussion);
            } else {
                await charger();
            }
        } catch (error) {
            poserBrouillon(cle, {
                texte,
                envoi: false,
                erreur: cleErreurDiscussion(error),
            });
            if (error instanceof ApiError && error.status === 409) {
                // Quelqu'un a changé la discussion sans qu'on l'ait vu.
                await charger();
            }
        }
    };

    /** Clôture ou réouverture : le texte est facultatif. */
    const changerStatut = (
        id: string,
        cle: string,
        action: typeof cloturerDiscussion
    ) =>
        envoyer(cle, (contenu) => action(idProjet, id, contenu || null), {
            facultatif: true,
            // Le formulaire disparaît : le focus va à l'en-tête.
            apres: () => changerVue({ aFocaliser: id }),
        });

    return {
        etat,
        vue,
        brouillons,
        brouillon,
        compter: (idElement, statut) =>
            etat
                .lire()
                .discussions.filter(
                    (d) => d.idElement === idElement && d.statut === statut
                ).length,
        charger,
        recevoir,
        arreter: () => {
            requete?.abort();
            requete = undefined;
        },
        montrer: (id, libelle, { rediger = false } = {}) => {
            changerVue({
                element: { id, libelle },
                filtre: null,
                rediger,
                aFocaliser: null,
                demande: vue.lire().demande + 1,
            });
            reveler();
        },
        changerVue,
        ecrire: (cle, texte) => {
            if (!brouillon(cle)?.envoi) {
                poserBrouillon(cle, { texte, envoi: false, erreur: null });
            }
        },
        abandonner: (cle) => {
            if (!brouillon(cle)?.envoi) {
                poserBrouillon(cle, undefined);
            }
        },
        ouvrir: (idElement) =>
            envoyer(
                cleNouvelle(idElement),
                (contenu) => ouvrirDiscussion(idProjet, idElement, contenu),
                {
                    apres: ({ id }) => {
                        const { element, depliees } = vue.lire();
                        if (element?.id === idElement) {
                            changerVue({
                                rediger: false,
                                filtre: null,
                                depliees: new Set([...depliees, id]),
                                aFocaliser: id,
                            });
                        }
                    },
                }
            ),
        repondre: (id) =>
            envoyer(cleReponse(id), (contenu) =>
                repondreDiscussion(idProjet, id, contenu)
            ),
        cloturer: (id) => changerStatut(id, cleCloture(id), cloturerDiscussion),
        rouvrir: (id) =>
            changerStatut(id, cleReouverture(id), rouvrirDiscussion),
    };
};
