import type { MessageEnvoye } from './messages';

/**
 * Envoi des messages éphémères (contrat § 3.16). Le serveur ignore au-delà de
 * 30 messages par seconde : une seule file, au rythme du contrat, où la
 * dernière valeur remplace la précédente.
 */

export interface Point {
    x: number;
    y: number;
}
export interface PositionTable extends Point {
    id: string;
}

interface Options {
    envoyer: (message: MessageEnvoye) => void;
    /** Dernière opération affichée ; undefined si le schéma n'est pas suivi. */
    numero: () => number | undefined;
}

export interface Emission {
    deplacer: (tables: PositionTable[]) => void;
    /** Fin du geste : la suite passe par l'enregistrement de la disposition. */
    relacher: () => void;
    pointer: (point: Point) => void;
    selectionner: (idElement: string | null) => void;
    /** Nouvelle connexion : le serveur n'en connaît pas encore la sélection. */
    reprendre: () => void;
    arreter: () => void;
}

const INTERVALLE_MS = 50;
/** Les autres oublient un geste après 5 s sans nouvelle. */
const RAPPEL_MS = 2_000;
const TABLES_MAX = 50;

const arrondi = (valeur: number) => Math.round(valeur * 100) / 100;

export const creerEmission = ({ envoyer, numero }: Options): Emission => {
    /** Tables du geste en cours, à leur dernière position. */
    const enMain = new Map<string, Point>();
    /** Celles dont la position reste à envoyer. */
    const aDeplacer = new Set<string>();
    let curseur: Point | undefined;
    let selection: string | null = null;
    let selectionAEnvoyer = false;
    let curseurAuTour = false;
    let dernier = -Infinity;
    let minuteur: ReturnType<typeof setTimeout> | undefined;
    let rappel: ReturnType<typeof setTimeout> | undefined;

    const deplacement = (numeroSchema: number): MessageEnvoye => {
        const ids = [...aDeplacer].slice(0, TABLES_MAX);
        ids.forEach((id) => aDeplacer.delete(id));
        clearTimeout(rappel);
        rappel = setTimeout(() => {
            [...enMain.keys()].forEach((id) => aDeplacer.add(id));
            planifier();
        }, RAPPEL_MS);
        return {
            type: 'deplacement',
            numero_sequence: numeroSchema,
            tables: ids.flatMap((id) => {
                const point = enMain.get(id);
                return point
                    ? [{ id, x: arrondi(point.x), y: arrondi(point.y) }]
                    : [];
            }),
        };
    };

    const prochain = (): MessageEnvoye | undefined => {
        if (selectionAEnvoyer) {
            selectionAEnvoyer = false;
            return { type: 'presence', id_element: selection };
        }
        const numeroSchema = numero();
        if (numeroSchema === undefined) {
            aDeplacer.clear();
            curseur = undefined;
            return undefined;
        }
        if (aDeplacer.size > 0 && !(curseurAuTour && curseur)) {
            curseurAuTour = true;
            return deplacement(numeroSchema);
        }
        if (curseur) {
            const { x, y } = curseur;
            curseur = undefined;
            curseurAuTour = false;
            return { type: 'curseur', x: arrondi(x), y: arrondi(y) };
        }
        return undefined;
    };

    const emettre = () => {
        minuteur = undefined;
        const message = prochain();
        if (message) {
            dernier = Date.now();
            envoyer(message);
            planifier();
        }
    };

    const planifier = () => {
        if (
            minuteur !== undefined ||
            (!selectionAEnvoyer && aDeplacer.size === 0 && !curseur)
        ) {
            return;
        }
        const delai = dernier + INTERVALLE_MS - Date.now();
        if (delai <= 0) {
            emettre();
        } else {
            minuteur = setTimeout(emettre, delai);
        }
    };

    const relacher = () => {
        clearTimeout(rappel);
        enMain.clear();
        aDeplacer.clear();
    };

    return {
        deplacer: (tables) => {
            for (const { id, x, y } of tables) {
                enMain.set(id, { x, y });
                aDeplacer.add(id);
            }
            planifier();
        },
        relacher,
        pointer: (point) => {
            curseur = point;
            planifier();
        },
        selectionner: (idElement) => {
            if (idElement !== selection) {
                selection = idElement;
                selectionAEnvoyer = true;
                planifier();
            }
        },
        reprendre: () => {
            selectionAEnvoyer = selection !== null;
            planifier();
        },
        arreter: () => {
            relacher();
            clearTimeout(minuteur);
            curseur = undefined;
            selectionAEnvoyer = false;
        },
    };
};
