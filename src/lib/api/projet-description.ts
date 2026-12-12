/**
 * Description d'un projet (CU 1.1), reçue par GET /api/projets/{id} (CU 1.6).
 *
 * Le Diagram de ChartDB n'a pas de champ description : elle est gardée hors de
 * Dexie, dans le localStorage, comme le numero_sequence (projets-api.ts). Pas
 * de changement de schéma Dexie, et la copie locale ouverte hors ligne garde
 * la dernière description connue.
 */

const DESCRIPTION_KEY_PREFIX = 'draftdb_projet_description:';

/** Événement émis à chaque écriture, pour mettre l'affichage à jour. */
export const PROJET_DESCRIPTION_EVENT = 'draftdb:projet-description';

const keyOf = (idProjet: string) => `${DESCRIPTION_KEY_PREFIX}${idProjet}`;

/** Dernière description connue du projet, ou undefined s'il n'en a pas. */
export const getProjetDescription = (idProjet: string): string | undefined => {
    if (!idProjet) {
        return undefined;
    }
    try {
        const value = localStorage.getItem(keyOf(idProjet));
        return value?.trim() ? value : undefined;
    } catch {
        return undefined;
    }
};

/**
 * Enregistre la description reçue du serveur. Une description vide, null ou
 * absente efface la valeur gardée (le back renvoie null s'il n'y en a pas).
 */
export const setProjetDescription = (
    idProjet: string,
    description: string | null | undefined
): void => {
    if (!idProjet) {
        return;
    }
    try {
        if (description?.trim()) {
            localStorage.setItem(keyOf(idProjet), description);
        } else {
            localStorage.removeItem(keyOf(idProjet));
        }
    } catch {
        // localStorage indisponible : la description sera relue au prochain GET.
        return;
    }
    if (typeof window !== 'undefined') {
        window.dispatchEvent(
            new CustomEvent(PROJET_DESCRIPTION_EVENT, { detail: idProjet })
        );
    }
};
