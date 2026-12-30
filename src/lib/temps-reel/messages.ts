import { z } from 'zod';
import type { Participant } from '@/lib/api/participants-api';

/**
 * Messages du canal temps réel (contrat § 3.16), traduits au format du front.
 * Seuls ceux dont l'éditeur se sert sont lus ; les autres sont ignorés.
 */

/** Une connexion à la séance : un onglet, et non une personne. */
export interface Connecte extends Participant {
    idConnexion: string;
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

export type MessageTempsReel =
    /** Premier message du serveur : toutes les connexions, la nôtre comprise. */
    | { type: 'auth_ok'; numero: number; connexions: Connecte[] }
    | { type: 'operation_appliquee'; operation: Operation }
    | { type: 'connexion_ouverte'; connexion: Connecte }
    | { type: 'connexion_fermee'; idConnexion: string }
    | { type: 'participant_ajoute' }
    | { type: 'roles_modifies'; participants: Participant[] }
    /** Le nouveau responsable, puis l'ancien. */
    | { type: 'responsable_transmis'; participants: Participant[] }
    | { type: 'participant_retire'; id: string };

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
    .object({ ...champsParticipant, id_connexion: z.string() })
    .transform(
        (serveur): Connecte => ({
            idConnexion: serveur.id_connexion,
            ...toParticipant(serveur),
        })
    );

// Les champs inconnus sont ignorés.
const messageSchema = z
    .discriminatedUnion('type', [
        z.object({
            type: z.literal('auth_ok'),
            numero_sequence: z.number(),
            connectes: z.array(connecteSchema),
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
    ])
    .transform((message): MessageTempsReel => {
        switch (message.type) {
            case 'auth_ok':
                return {
                    type: message.type,
                    numero: message.numero_sequence,
                    connexions: message.connectes,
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
                return { type: message.type, id: message.id_utilisateur };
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
