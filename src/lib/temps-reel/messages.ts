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

export type MessageTempsReel =
    /** Premier message du serveur : toutes les connexions, la nôtre comprise. */
    | { type: 'auth_ok'; connexions: Connecte[] }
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
            connectes: z.array(connecteSchema),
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
                return { type: message.type, connexions: message.connectes };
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
