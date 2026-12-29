import Dexie from 'dexie';
import { isUuid } from '@/lib/api/http-core';

/**
 * Copies locales des projets du serveur, quand un autre compte se connecte sur
 * ce navigateur. Un id UUID est celui d'un projet du serveur : sa copie est
 * supprimée. Les diagrammes purement locaux (id non UUID) restent.
 */
const DB_NAME = 'ChartDB';
/** Seule donnée du compte écrite dans le navigateur : son identifiant. */
export const DERNIER_COMPTE_KEY = 'draftdb_dernier_compte';
/** Données des projets gardées hors de Dexie, suivies de l'id du projet. */
const PREFIXES_PROJET = [
    'draftdb_numero_sequence:',
    'draftdb_projet_description:',
];

/**
 * Supprime les copies en une transaction. La base est ouverte telle qu'elle
 * existe, sans déclarer de version : ce code ne peut pas la migrer.
 */
const supprimerDiagrammesServeur = async (): Promise<void> => {
    if (!(await Dexie.exists(DB_NAME))) {
        return;
    }
    const db = new Dexie(DB_NAME);
    try {
        await db.open();
        await db.transaction('rw', db.tables, async () => {
            for (const table of db.tables) {
                if (table.name === 'diagrams') {
                    await table.filter(({ id }) => isUuid(id)).delete();
                } else if (table.name === 'config') {
                    await table
                        .filter((config) => isUuid(config.defaultDiagramId))
                        .modify({ defaultDiagramId: '' });
                } else {
                    // Tables, relations, zones, notes, filtres…
                    await table
                        .filter(({ diagramId }) => isUuid(diagramId))
                        .delete();
                }
            }
        });
    } finally {
        db.close();
    }
};

const supprimerClesProjet = (): void => {
    for (const key of Object.keys(localStorage)) {
        if (
            PREFIXES_PROJET.some(
                (prefix) =>
                    key.startsWith(prefix) && isUuid(key.slice(prefix.length))
            )
        ) {
            localStorage.removeItem(key);
        }
    }
};

/**
 * À appeler avant d'ouvrir la session. Sans compte mémorisé, le propriétaire
 * des copies est inconnu : elles sont supprimées aussi.
 *
 * En cas d'échec, la connexion continue et le compte n'est pas mémorisé : la
 * suppression sera retentée à la prochaine connexion.
 */
export const preparerCopiesLocales = async (
    idCompte: string,
    supprimerDiagrammes: () => Promise<void> = supprimerDiagrammesServeur
): Promise<void> => {
    try {
        if (localStorage.getItem(DERNIER_COMPTE_KEY) === idCompte) {
            return;
        }
        await supprimerDiagrammes();
        supprimerClesProjet();
        localStorage.setItem(DERNIER_COMPTE_KEY, idCompte);
    } catch {
        // Stockage du navigateur indisponible (navigation privée…).
    }
};
