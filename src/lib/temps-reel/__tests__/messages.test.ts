import { describe, expect, it } from 'vitest';
import { authOk, connecteServeur } from '@/test/faux-websocket';
import { lireMessage } from '../messages';

const lire = (message: unknown) => lireMessage(JSON.stringify(message));

const participant = {
    id_utilisateur: 'u2',
    login: 'zoe',
    est_concepteur: false,
    est_relecteur: true,
    est_responsable: false,
    date_invitation: '2026-12-29T17:03:13.570778Z',
};
const zoe = {
    id: 'u2',
    login: 'zoe',
    estConcepteur: false,
    estRelecteur: true,
    estResponsable: false,
};

describe('lireMessage', () => {
    it('auth_ok : les connexions, au format du front', () => {
        expect(lire(authOk())).toEqual({
            type: 'auth_ok',
            numero: 0,
            connexions: [
                {
                    idConnexion: 'c1',
                    id: 'u1',
                    login: 'alice',
                    estConcepteur: true,
                    estRelecteur: false,
                    estResponsable: false,
                },
            ],
        });
    });

    it('arrivée et départ d’une connexion', () => {
        expect(
            lire({
                type: 'connexion_ouverte',
                connexion: connecteServeur('c2', 'u2', 'zoe'),
            })
        ).toMatchObject({
            type: 'connexion_ouverte',
            connexion: { idConnexion: 'c2', id: 'u2' },
        });
        expect(lire({ type: 'connexion_fermee', id_connexion: 'c2' })).toEqual({
            type: 'connexion_fermee',
            idConnexion: 'c2',
        });
    });

    it('invitation, rôles, transmission et retrait', () => {
        expect(lire({ type: 'participant_ajoute', participant })).toEqual({
            type: 'participant_ajoute',
        });
        expect(lire({ type: 'roles_modifies', participant })).toEqual({
            type: 'roles_modifies',
            participants: [zoe],
        });
        expect(
            lire({
                type: 'responsable_transmis',
                nouveau_responsable: { ...participant, est_responsable: true },
                ancien_responsable: { ...participant, id_utilisateur: 'u1' },
            })
        ).toEqual({
            type: 'responsable_transmis',
            participants: [
                { ...zoe, estResponsable: true },
                { ...zoe, id: 'u1' },
            ],
        });
        expect(
            lire({ type: 'participant_retire', id_utilisateur: 'u2' })
        ).toEqual({ type: 'participant_retire', id: 'u2' });
    });

    it('opération du schéma', () => {
        expect(
            lire({
                type: 'operation_appliquee',
                numero_sequence: 43,
                cible: 'table',
                action: 'suppression',
                id_entite: 't',
                id_auteur: 'u2',
                recharger: false,
                apres: null,
            })
        ).toEqual({
            type: 'operation_appliquee',
            operation: {
                numero: 43,
                cible: 'table',
                action: 'suppression',
                idEntite: 't',
                idAuteur: 'u2',
                recharger: false,
                apres: null,
            },
        });
    });

    it.each([
        ['pas du JSON', '{'],
        ['trame binaire', new ArrayBuffer(2)],
        ['type inconnu', '{"type":"curseur","x":1,"y":2}'],
        ['champ manquant', '{"type":"connexion_fermee"}'],
        ['null', 'null'],
    ])('%s : ignoré', (_cas, texte) => {
        expect(lireMessage(texte)).toBeNull();
    });
});
