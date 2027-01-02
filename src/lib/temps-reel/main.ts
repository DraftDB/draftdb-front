import type { Participant } from '@/lib/api/participants-api';
import type { EtatMain, MessageTempsReel, Operation } from './messages';
import { lireEffet } from './schema';

/** RG-29 : tant que quelqu'un a la main, le schéma est figé pour les autres. */
export const estVerrouille = (
    main: EtatMain | null,
    idCompte: string | undefined
): boolean => !!main?.detenteur && main.detenteur.id !== idCompte;

export interface AnnonceMain {
    /** `obtenue` : par ce compte ; `prise` : par `login` ; `demande` : de `login`. */
    cas: 'obtenue' | 'prise' | 'demande';
    login: string;
}

/**
 * Ce qu'il faut dire à ce compte quand l'état change. `avant` est null à
 * l'ouverture du projet.
 */
export const annoncesMain = (
    avant: EtatMain | null,
    apres: EtatMain,
    moi: Pick<Participant, 'id' | 'estResponsable' | 'estConcepteur'>
): AnnonceMain[] => {
    const annonces: AnnonceMain[] = [];
    const { detenteur, demandes } = apres;
    if (detenteur && detenteur.id !== avant?.detenteur?.id) {
        const { login } = detenteur;
        if (detenteur.id !== moi.id) {
            // Un relecteur ne modifiait déjà pas le schéma.
            if (moi.estConcepteur) {
                annonces.push({ cas: 'prise', login });
            }
        } else if (avant && !moi.estResponsable) {
            // Le responsable la prend lui-même : rien à lui apprendre.
            annonces.push({ cas: 'obtenue', login });
        }
    }
    if (moi.estResponsable) {
        const connues = new Set(avant?.demandes.map(({ idPrise }) => idPrise));
        demandes
            .filter(({ id, idPrise }) => id !== moi.id && !connues.has(idPrise))
            .forEach(({ login }) => annonces.push({ cas: 'demande', login }));
    }
    return annonces;
};

const tablesTouchees = (operation: Operation): string[] => {
    const effet = lireEffet(operation);
    switch (effet?.type) {
        case 'table':
            return [effet.table.id];
        case 'relation':
            return [effet.relation.sourceTableId, effet.relation.targetTableId];
        case 'disposition':
            return effet.tables.map(({ id }) => id);
        default:
            return [];
    }
};

/**
 * Tables que la personne qui a la main a modifiées depuis qu'elle l'a, à mettre
 * en évidence chez les autres (`idCompte` : ce compte).
 */
export const tablesModifiees = (
    tables: ReadonlySet<string>,
    message: MessageTempsReel,
    mainAvant: EtatMain | null,
    main: EtatMain | null,
    idCompte: string | undefined
): ReadonlySet<string> => {
    const idDetenteur = main?.detenteur?.id;
    const gardees =
        idDetenteur === mainAvant?.detenteur?.id ? tables : new Set<string>();
    if (
        message.type !== 'operation_appliquee' ||
        message.operation.idAuteur !== idDetenteur ||
        idDetenteur === idCompte
    ) {
        return gardees;
    }
    return new Set([...gardees, ...tablesTouchees(message.operation)]);
};
