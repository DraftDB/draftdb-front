import { z } from 'zod';
import type { Participant } from '@/lib/api/participants-api';
import { parseVersionSummary } from '@/lib/api/version-history';
import type { VersionSummary } from '@/lib/api/version-history';
import { discussionSchema } from '@/lib/domain/discussion';
import type { Discussion } from '@/lib/domain/discussion';

/**
 * Messages du canal temps réel (contrat § 3.16), traduits au format du front.
 * Seuls ceux dont l'éditeur se sert sont lus ; les autres sont ignorés.
 */

/** Une connexion à la séance : un onglet, et non une personne. */
export interface Connecte extends Participant {
    idConnexion: string;
    /** Élément sélectionné dans cet onglet. */
    idElement: string | null;
}

/** Modification validée du schéma (RG-16 : une par numéro). */
export interface Operation {
    numero: number;
    cible: string;
    action: string;
    idEntite: string | null;
    idAuteur: string;
    /** `apres` ne dit pas tout : le projet est à relire. */
    recharger: boolean;
    /** État après l'opération ; null pour une suppression. */
    apres: Record<string, unknown> | null;
}

export interface PersonneMain {
    id: string;
    login: string;
}

/** Qui a la main, et qui la demande (contrat § 3.21). */
export interface EtatMain {
    /** null : libre, chacun modifie selon ses rôles. */
    detenteur: PersonneMain | null;
    /** De la plus ancienne à la plus récente. */
    demandes: (PersonneMain & { idPrise: string })[];
}

interface Auteur {
    idConnexion: string;
    idUtilisateur: string;
}

/** Relayé sans être enregistré, ni garanti. */
export type MessageEphemere = Auteur &
    (
        | {
              type: 'deplacement';
              numero: number;
              tables: { id: string; x: number; y: number }[];
          }
        | { type: 'curseur'; x: number; y: number }
        | { type: 'presence'; idElement: string | null }
    );

/** Ce que l'éditeur envoie, au format du serveur. */
export type MessageEnvoye =
    | {
          type: 'deplacement';
          numero_sequence: number;
          tables: { id: string; x: number; y: number }[];
      }
    | { type: 'curseur'; x: number; y: number }
    | { type: 'presence'; id_element: string | null };

export type MessageTempsReel =
    | MessageEphemere
    /** Premier message du serveur : toutes les connexions, la nôtre comprise. */
    | {
          type: 'auth_ok';
          numero: number;
          connexions: Connecte[];
          /** null : le serveur ne connaît pas la prise de main. */
          main: EtatMain | null;
      }
    | { type: 'operation_appliquee'; operation: Operation }
    | { type: 'connexion_ouverte'; connexion: Connecte }
    | { type: 'connexion_fermee'; idConnexion: string }
    | { type: 'participant_ajoute' }
    | { type: 'roles_modifies'; participants: Participant[] }
    /** Le nouveau responsable, puis l'ancien. */
    | { type: 'responsable_transmis'; participants: Participant[] }
    | { type: 'participant_retire'; id: string }
    | { type: 'main_modifiee'; main: EtatMain }
    /** Fin de la main de `id` ; `main_modifiee` suit. */
    | { type: 'main_liberee'; id: string; motif: string }
    /** La demande de `id` est refusée ; `main_modifiee` suit. */
    | { type: 'main_refusee'; id: string }
    /** Version soumise ou décidée. */
    | { type: 'version'; version: VersionSummary }
    /** Discussion ouverte ou modifiée, en entier (CU 2.8 à 2.11). */
    | { type: 'discussion'; discussion: Discussion };

const champsParticipant = {
    id_utilisateur: z.string(),
    login: z.string(),
    est_concepteur: z.boolean(),
    est_relecteur: z.boolean(),
    est_responsable: z.boolean(),
};
const participantServeur = z.object(champsParticipant);

const toParticipant = (
    serveur: z.infer<typeof participantServeur>
): Participant => ({
    id: serveur.id_utilisateur,
    login: serveur.login,
    estConcepteur: serveur.est_concepteur,
    estRelecteur: serveur.est_relecteur,
    estResponsable: serveur.est_responsable,
});

const participantSchema = participantServeur.transform(toParticipant);
const connecteSchema = z
    .object({
        ...champsParticipant,
        id_connexion: z.string(),
        id_element: z.string().nullable().default(null),
    })
    .transform(
        (serveur): Connecte => ({
            idConnexion: serveur.id_connexion,
            idElement: serveur.id_element,
            ...toParticipant(serveur),
        })
    );

const personneMain = { id_utilisateur: z.string(), login: z.string() };
const mainSchema = z
    .object({
        detenteur: z.object(personneMain).nullable(),
        demandes: z.array(z.object({ ...personneMain, id_prise: z.string() })),
    })
    .transform(
        ({ detenteur, demandes }): EtatMain => ({
            detenteur: detenteur && {
                id: detenteur.id_utilisateur,
                login: detenteur.login,
            },
            demandes: demandes.map(({ id_utilisateur, login, id_prise }) => ({
                id: id_utilisateur,
                login,
                idPrise: id_prise,
            })),
        })
    );

const versionSchema = z.unknown().transform((valeur, ctx): VersionSummary => {
    const version = parseVersionSummary(valeur);
    if (version === null) {
        ctx.addIssue({ code: 'custom', message: 'version illisible' });
        return z.NEVER;
    }
    return version;
});

const auteur = { id_connexion: z.string(), id_utilisateur: z.string() };

// Les champs inconnus sont ignorés.
const messageSchema = z
    .discriminatedUnion('type', [
        z.object({
            type: z.literal('auth_ok'),
            numero_sequence: z.number(),
            connectes: z.array(connecteSchema),
            main: mainSchema.nullable().default(null),
        }),
        z.object({
            type: z.literal('operation_appliquee'),
            numero_sequence: z.number(),
            cible: z.string(),
            action: z.string(),
            id_entite: z.string().nullable(),
            id_auteur: z.string(),
            recharger: z.boolean(),
            apres: z.record(z.string(), z.unknown()).nullable(),
        }),
        z.object({
            type: z.literal('connexion_ouverte'),
            connexion: connecteSchema,
        }),
        z.object({
            type: z.literal('connexion_fermee'),
            id_connexion: z.string(),
        }),
        z.object({ type: z.literal('participant_ajoute') }),
        z.object({
            type: z.literal('roles_modifies'),
            participant: participantSchema,
        }),
        z.object({
            type: z.literal('responsable_transmis'),
            nouveau_responsable: participantSchema,
            ancien_responsable: participantSchema,
        }),
        z.object({
            type: z.literal('participant_retire'),
            id_utilisateur: z.string(),
        }),
        z.object({ type: z.literal('main_modifiee'), main: mainSchema }),
        z.object({
            type: z.literal('main_liberee'),
            id_utilisateur: z.string(),
            motif: z.string(),
        }),
        z.object({
            type: z.literal('main_refusee'),
            id_utilisateur: z.string(),
        }),
        z.object({ type: z.literal('version'), version: versionSchema }),
        z.object({
            type: z.literal('discussion'),
            discussion: discussionSchema,
        }),
        z.object({
            type: z.literal('deplacement'),
            ...auteur,
            numero_sequence: z.number(),
            tables: z.array(
                z.object({ id: z.string(), x: z.number(), y: z.number() })
            ),
        }),
        z.object({
            type: z.literal('curseur'),
            ...auteur,
            x: z.number(),
            y: z.number(),
        }),
        z.object({
            type: z.literal('presence'),
            ...auteur,
            id_element: z.string().nullable(),
        }),
    ])
    .transform((message): MessageTempsReel => {
        switch (message.type) {
            case 'auth_ok':
                return {
                    type: message.type,
                    numero: message.numero_sequence,
                    connexions: message.connectes,
                    main: message.main,
                };
            case 'operation_appliquee':
                return {
                    type: message.type,
                    operation: {
                        numero: message.numero_sequence,
                        cible: message.cible,
                        action: message.action,
                        idEntite: message.id_entite,
                        idAuteur: message.id_auteur,
                        recharger: message.recharger,
                        apres: message.apres,
                    },
                };
            case 'connexion_fermee':
                return {
                    type: message.type,
                    idConnexion: message.id_connexion,
                };
            case 'roles_modifies':
                return {
                    type: message.type,
                    participants: [message.participant],
                };
            case 'responsable_transmis':
                return {
                    type: message.type,
                    participants: [
                        message.nouveau_responsable,
                        message.ancien_responsable,
                    ],
                };
            case 'participant_retire':
            case 'main_refusee':
                return { type: message.type, id: message.id_utilisateur };
            case 'main_liberee':
                return {
                    type: message.type,
                    id: message.id_utilisateur,
                    motif: message.motif,
                };
            case 'deplacement':
                return {
                    type: message.type,
                    idConnexion: message.id_connexion,
                    idUtilisateur: message.id_utilisateur,
                    numero: message.numero_sequence,
                    tables: message.tables,
                };
            case 'curseur':
                return {
                    type: message.type,
                    idConnexion: message.id_connexion,
                    idUtilisateur: message.id_utilisateur,
                    x: message.x,
                    y: message.y,
                };
            case 'presence':
                return {
                    type: message.type,
                    idConnexion: message.id_connexion,
                    idUtilisateur: message.id_utilisateur,
                    idElement: message.id_element,
                };
            default:
                return message;
        }
    });

/** Message reçu, ou null s'il est illisible, inconnu ou incomplet. */
export const lireMessage = (donnees: unknown): MessageTempsReel | null => {
    if (typeof donnees !== 'string') {
        return null;
    }
    try {
        return messageSchema.safeParse(JSON.parse(donnees)).data ?? null;
    } catch {
        return null;
    }
};
