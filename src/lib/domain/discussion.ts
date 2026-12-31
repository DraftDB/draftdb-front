import { z } from 'zod';

/**
 * Discussion sur une table ou une colonne (CU 2.8 à 2.11), traduite du format
 * du serveur. Les textes sont affichés comme du texte brut.
 */
export type StatutDiscussion = 'OUVERTE' | 'REGLEE';

export interface MessageDiscussion {
    id: string;
    nature: 'MESSAGE' | 'CLOTURE' | 'REOUVERTURE';
    /** null : clôture ou réouverture sans explication. */
    contenu: string | null;
    dateEnvoi: string;
    auteur: string;
}

export interface Discussion {
    id: string;
    idElement: string;
    /** Élément tel que le serveur le connaissait : il a pu changer depuis. */
    element: { libelle: string; supprime: boolean };
    statut: StatutDiscussion;
    dateOuverture: string;
    /** Dans l'ordre d'envoi. Aucun n'est jamais modifié ni retiré. */
    messages: MessageDiscussion[];
}

const date = z.string().refine((valeur) => !Number.isNaN(Date.parse(valeur)));

// Les champs inconnus sont ignorés.
export const discussionSchema = z
    .object({
        id_discussion: z.string(),
        id_element: z.string(),
        element: z.object({
            nom: z.string(),
            nom_table: z.string().nullable(),
            supprime: z.boolean(),
        }),
        statut: z.enum(['OUVERTE', 'REGLEE']),
        date_ouverture: date,
        messages: z.array(
            z.object({
                id_message: z.string(),
                nature: z.enum(['MESSAGE', 'CLOTURE', 'REOUVERTURE']),
                contenu: z.string().nullable(),
                date_envoi: date,
                auteur: z.string(),
            })
        ),
    })
    .transform(
        ({ element, ...serveur }): Discussion => ({
            id: serveur.id_discussion,
            idElement: serveur.id_element,
            element: {
                libelle: element.nom_table
                    ? `${element.nom_table}.${element.nom}`
                    : element.nom,
                supprime: element.supprime,
            },
            statut: serveur.statut,
            dateOuverture: serveur.date_ouverture,
            messages: serveur.messages.map((message) => ({
                id: message.id_message,
                nature: message.nature,
                contenu: message.contenu,
                dateEnvoi: message.date_envoi,
                auteur: message.auteur,
            })),
        })
    );

export const LONGUEUR_MAX_MESSAGE = 2000;

/** Longueur comptée comme le serveur : en caractères, sans les bords. */
export const longueurMessage = (texte: string): number =>
    Array.from(texte.trim()).length;
