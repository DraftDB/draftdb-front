/**
 * Porte numérotée des opérations du schéma (contrat § 3.16) : chacune est
 * appliquée une seule fois, dans l'ordre du serveur, qu'elle arrive par le canal
 * ou par la réponse HTTP d'une écriture de l'éditeur.
 */

/** Projet relu : son numéro, et de quoi le reporter dans l'éditeur. */
export interface Relecture {
    numero: number;
    appliquer: () => void;
}

export interface OptionsSuivi {
    /** Dernière opération comprise dans l'état affiché. */
    numero: number;
    relire: () => Promise<Relecture>;
}

export interface Suivi {
    /** Dernière opération comprise dans l'état affiché. */
    numero: () => number;
    recevoir: (numero: number, appliquer: () => void) => void;
    /** Le serveur en est à ce numéro : relit le projet s'il est en avance. */
    synchroniser: (numero: number) => void;
    /** Relit le projet, même sans nouvelle opération. */
    actualiser: () => void;
    /** Garde les opérations sans les appliquer, jusqu'à `reprendre`. */
    suspendre: () => void;
    reprendre: () => void;
    arreter: () => void;
}

/** Deux messages peuvent se croiser : un trou se comble souvent tout seul. */
const DELAI_TROU_MS = 2_000;
const DELAI_MAX_MS = 30_000;

export const creerSuivi = ({ numero, relire }: OptionsSuivi): Suivi => {
    let local = numero;
    /** Numéro à atteindre par une relecture. */
    let objectif = numero;
    let forcee = false;
    let lecture = false;
    let suspendu = false;
    let arrete = false;
    let echecs = 0;
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    const attente = new Map<number, () => void>();

    const programmer = (delai: number) => {
        clearTimeout(minuteur);
        minuteur = setTimeout(() => void lancerRelecture(), delai);
    };

    /** Applique ce qui suit `local`, puis surveille le trou qui reste. */
    const avancer = () => {
        const avant = local;
        for (
            let suivante = attente.get(local + 1);
            suivante;
            suivante = attente.get(local + 1)
        ) {
            local += 1;
            attente.delete(local);
            suivante();
        }
        for (const cle of attente.keys()) {
            if (cle <= local) {
                attente.delete(cle);
            }
        }
        if (forcee || local < objectif || lecture) {
            return;
        }
        if (attente.size === 0) {
            clearTimeout(minuteur);
            minuteur = undefined;
        } else if (minuteur === undefined || local !== avant) {
            programmer(DELAI_TROU_MS);
        }
    };

    const lancerRelecture = async () => {
        clearTimeout(minuteur);
        minuteur = undefined;
        if (arrete || lecture) {
            return;
        }
        if (suspendu) {
            forcee = true;
            return;
        }
        lecture = true;
        forcee = false;
        const dejaEnAttente = [...attente.keys()];
        let relecture: Relecture | undefined;
        try {
            relecture = await relire();
        } catch {
            // Réseau ou serveur : nouvel essai plus bas.
        }
        lecture = false;
        if (arrete) {
            return;
        }
        if (!relecture) {
            forcee = true;
            programmer(Math.min(DELAI_TROU_MS * 2 ** echecs, DELAI_MAX_MS));
            echecs += 1;
            return;
        }
        echecs = 0;
        if (suspendu) {
            forcee = true;
            return;
        }
        const depassee = relecture.numero < local;
        if (depassee) {
            // Une opération est arrivée entre-temps : ne pas revenir en arrière.
            forcee = true;
        } else {
            local = relecture.numero;
            relecture.appliquer();
        }
        if (forcee || local < objectif) {
            programmer(DELAI_TROU_MS);
        }
        avancer();
        if (!depassee) {
            // Reçue avant la relecture et toujours hors de portée : elle ne
            // vient pas de ce projet. La garder ferait relire sans fin.
            dejaEnAttente.forEach((cle) => attente.delete(cle));
            avancer();
        }
    };

    return {
        numero: () => local,
        recevoir: (numeroRecu, appliquer) => {
            if (arrete || numeroRecu <= local) {
                return;
            }
            attente.set(numeroRecu, appliquer);
            if (!suspendu) {
                avancer();
            }
        },
        synchroniser: (numeroServeur) => {
            if (arrete || numeroServeur <= local) {
                return;
            }
            objectif = Math.max(objectif, numeroServeur);
            void lancerRelecture();
        },
        actualiser: () => {
            forcee = true;
            void lancerRelecture();
        },
        suspendre: () => {
            suspendu = true;
        },
        reprendre: () => {
            if (!suspendu) {
                return;
            }
            suspendu = false;
            if (forcee || local < objectif) {
                void lancerRelecture();
            }
            avancer();
        },
        arreter: () => {
            arrete = true;
            clearTimeout(minuteur);
            attente.clear();
        },
    };
};
