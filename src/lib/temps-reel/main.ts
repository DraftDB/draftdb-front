import type { Participant } from '@/lib/api/participants-api';
import type { EtatMain } from './messages';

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
