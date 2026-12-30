import { ApiError } from '@/lib/api/http-core';
import type { DBTable } from '@/lib/domain/db-table';

/**
 * Disposition des tables (contrat § 3.17) : l'enregistrée, celle du serveur, et
 * par-dessus ce que cet éditeur a envoyé et qui n'est pas encore confirmé.
 */

export interface Disposition {
    x: number;
    y: number;
    /** null : largeur par défaut. */
    width: number | null;
    color: string | null;
}
/** Une table et les seules propriétés à changer. */
export type Changement = { id: string } & Partial<Disposition>;

export interface DispositionEnregistree {
    numero: number;
    /** État complet des tables touchées. */
    tables: ({ id: string } & Disposition)[];
}

interface Options {
    envoyer: (changements: Changement[]) => Promise<DispositionEnregistree>;
    surReponse: (reponse: DispositionEnregistree) => void;
    /** Refus ou panne : ces tables reviennent à l'enregistrée. */
    surEchec: (erreur: unknown, ids: string[]) => void;
}

export interface Dispositions {
    /** Repart d'un projet lu sur le serveur. */
    initialiser: (tables: DBTable[], numero: number) => void;
    /** Nouvelle enregistrée ; `numero` si l'opération portait dessus. */
    poser: (id: string, disposition: Disposition, numero?: number) => void;
    retirer: (id: string) => void;
    /** Envoie, tout de suite ou après `delai` ms sans autre changement. */
    enregistrer: (changements: Changement[], delai?: number) => void;
    /** Le navigateur se ferme : sans attendre la fin du délai. */
    envoyerMaintenant: () => void;
    /** La table avec la disposition à afficher ; la même si rien ne change. */
    superposer: (table: DBTable) => DBTable;
    /**
     * Le schéma affiché en est à ce numéro : ce qu'il comprend n'est plus à
     * superposer. Renvoie les tables concernées.
     */
    liberer: (numero: number) => string[];
    /** Numéro de la dernière disposition connue de cette table. */
    numeroDe: (id: string) => number;
    arreter: () => void;
}

interface Envoi {
    changements: Map<string, Partial<Disposition>>;
    parti: boolean;
    numero?: number;
}

const TABLES_MAX = 500;

export const dispositionDe = ({
    x,
    y,
    width,
    color,
}: Partial<Disposition> & Pick<Disposition, 'x' | 'y'>): Disposition => ({
    x,
    y,
    width: width ?? null,
    color: color ?? null,
});

/** Format demandé par le serveur ; une autre couleur reste locale. */
const COULEUR = /^#[0-9a-f]{6}$/i;

/** Ce qui change dans la disposition des tables, propriété par propriété. */
export const changementsDisposition = (
    avant: DBTable[],
    apres: DBTable[]
): Changement[] => {
    const precedentes = new Map(avant.map((table) => [table.id, table]));
    return apres.flatMap((table) => {
        const precedente = precedentes.get(table.id);
        if (!precedente) {
            return [];
        }
        const a = dispositionDe(precedente);
        const b = dispositionDe(table);
        const valeurs: Partial<Disposition> = {
            ...(a.x !== b.x ? { x: b.x } : {}),
            ...(a.y !== b.y ? { y: b.y } : {}),
            ...(a.width !== b.width ? { width: b.width } : {}),
            ...(a.color !== b.color && COULEUR.test(b.color ?? '')
                ? { color: b.color }
                : {}),
        };
        return Object.keys(valeurs).length > 0
            ? [{ id: table.id, ...valeurs }]
            : [];
    });
};

/** Tables que le serveur ne connaît plus, si c'est la raison du refus. */
const tablesDisparues = (erreur: unknown): unknown[] => {
    if (!(erreur instanceof ApiError) || erreur.code !== 'TABLE_INTROUVABLE') {
        return [];
    }
    const { detail } = (erreur.details ?? {}) as { detail?: { ids?: unknown } };
    return Array.isArray(detail?.ids) ? detail.ids : [];
};

export const creerDispositions = ({
    envoyer,
    surReponse,
    surEchec,
}: Options): Dispositions => {
    let enregistrees = new Map<string, Disposition>();
    let numeros = new Map<string, number>();
    let base = 0;
    /** Tables affichées avant la relecture qui suit un import. */
    let inconnues: Changement[] = [];
    let envois: Envoi[] = [];
    let enCours = false;
    let arrete = false;
    let minuteur: ReturnType<typeof setTimeout> | undefined;

    const oublier = (envoi: Envoi) => {
        envois = envois.filter((autre) => autre !== envoi);
    };

    const vider = async (): Promise<void> => {
        clearTimeout(minuteur);
        minuteur = undefined;
        const envoi = envois.find(({ parti }) => !parti);
        if (enCours || !envoi) {
            return;
        }
        for (const id of envoi.changements.keys()) {
            if (!enregistrees.has(id)) {
                envoi.changements.delete(id);
            }
        }
        if (envoi.changements.size === 0) {
            oublier(envoi);
            return vider();
        }
        envoi.parti = true;
        enCours = true;
        let reponse: DispositionEnregistree | undefined;
        let erreur: unknown;
        try {
            reponse = await envoyer(
                [...envoi.changements].map(([id, valeurs]) => ({
                    id,
                    ...valeurs,
                }))
            );
        } catch (e) {
            erreur = e;
        }
        enCours = false;
        if (reponse) {
            envoi.numero = reponse.numero;
            if (!arrete) {
                surReponse(reponse);
            }
        } else {
            const disparues = tablesDisparues(erreur).filter(
                (id) => typeof id === 'string' && envoi.changements.delete(id)
            );
            if (disparues.length > 0) {
                envoi.parti = false;
            } else {
                oublier(envoi);
                if (!arrete) {
                    surEchec(erreur, [...envoi.changements.keys()]);
                }
            }
        }
        if (minuteur === undefined) {
            void vider();
        }
    };

    const enregistrer: Dispositions['enregistrer'] = (
        changements,
        delai = 0
    ) => {
        for (const { id, ...valeurs } of changements) {
            if (!enregistrees.has(id)) {
                inconnues.push({ id, ...valeurs });
                continue;
            }
            const enAttente = envois.filter(({ parti }) => !parti);
            // Le dernier : un envoi à refaire contient des valeurs plus vieilles.
            let envoi =
                [...enAttente].reverse().find((e) => e.changements.has(id)) ??
                enAttente.find((e) => e.changements.size < TABLES_MAX);
            if (!envoi) {
                envoi = { changements: new Map(), parti: false };
                envois.push(envoi);
            }
            envoi.changements.set(id, {
                ...envoi.changements.get(id),
                ...valeurs,
            });
        }
        if (delai === 0) {
            void vider();
        } else {
            clearTimeout(minuteur);
            minuteur = setTimeout(() => void vider(), delai);
        }
    };

    return {
        initialiser: (tables, numero) => {
            enregistrees = new Map(
                tables.map((table) => [table.id, dispositionDe(table)])
            );
            numeros = new Map();
            base = numero;
            const aReprendre = inconnues.filter(({ id }) =>
                enregistrees.has(id)
            );
            inconnues = [];
            if (aReprendre.length > 0) {
                enregistrer(aReprendre);
            }
        },
        poser: (id, disposition, numero) => {
            enregistrees.set(id, disposition);
            if (numero !== undefined) {
                numeros.set(id, numero);
            }
        },
        retirer: (id) => {
            enregistrees.delete(id);
        },
        enregistrer,
        envoyerMaintenant: () => void vider(),
        superposer: (table) => {
            const enregistree = enregistrees.get(table.id);
            if (!enregistree) {
                return table;
            }
            const { x, y, width, color }: Disposition = Object.assign(
                {},
                enregistree,
                ...envois.map(({ changements }) => changements.get(table.id))
            );
            const vue = {
                x,
                y,
                width: width ?? undefined,
                color: color ?? table.color,
            };
            return vue.x === table.x &&
                vue.y === table.y &&
                vue.width === (table.width ?? undefined) &&
                vue.color === table.color
                ? table
                : { ...table, ...vue };
        },
        liberer: (numero) => {
            const compris = envois.filter(
                (envoi) => envoi.numero !== undefined && envoi.numero <= numero
            );
            compris.forEach(oublier);
            return compris.flatMap(({ changements }) => [
                ...changements.keys(),
            ]);
        },
        numeroDe: (id) => numeros.get(id) ?? base,
        arreter: () => {
            arrete = true;
            void vider();
        },
    };
};
