import type { Participant } from '@/lib/api/participants-api';
import type { Connecte, MessageTempsReel } from './messages';

/** Connexions à la séance après ce message. */
export const appliquerMessage = (
    connexions: Connecte[],
    message: MessageTempsReel
): Connecte[] => {
    switch (message.type) {
        case 'auth_ok':
            return message.connexions;
        case 'connexion_ouverte':
            // Une arrivée simultanée à la nôtre peut déjà être dans `auth_ok`.
            return [
                ...connexions.filter(
                    ({ idConnexion }) =>
                        idConnexion !== message.connexion.idConnexion
                ),
                message.connexion,
            ];
        case 'connexion_fermee':
            return connexions.filter(
                ({ idConnexion }) => idConnexion !== message.idConnexion
            );
        case 'roles_modifies':
        case 'responsable_transmis':
            return connexions.map((connexion) => {
                const participant = message.participants.find(
                    ({ id }) => id === connexion.id
                );
                return participant
                    ? { ...connexion, ...participant }
                    : connexion;
            });
        case 'participant_retire':
            return connexions.filter(({ id }) => id !== message.id);
        case 'participant_ajoute':
        case 'operation_appliquee':
        case 'main_modifiee':
        case 'main_liberee':
        case 'main_refusee':
        case 'version':
        case 'discussion':
        case 'deplacement':
        case 'curseur':
        case 'presence':
            return connexions;
    }
};

/** Une entrée par personne : le compte connecté d'abord, puis par login. */
export const regrouperParPersonne = (
    connexions: Connecte[],
    idCompte: string | undefined
): Participant[] => {
    const personnes = new Map<string, Participant>(
        connexions.map((connexion) => [connexion.id, connexion])
    );
    return [...personnes.values()].sort(
        (a, b) =>
            Number(b.id === idCompte) - Number(a.id === idCompte) ||
            a.login.localeCompare(b.login)
    );
};
