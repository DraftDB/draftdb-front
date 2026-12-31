import { describe, expect, it } from 'vitest';
import { authOk, connecteServeur } from '@/test/faux-websocket';
import { VERSION_1, versionServeur } from '@/test/version-fixtures';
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
            main: null,
            connexions: [
                {
                    idConnexion: 'c1',
                    idElement: null,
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

    it('gestes, curseurs et sélections des autres', () => {
        const auteur = { id_connexion: 'c2', id_utilisateur: 'u2' };
        const lu = { idConnexion: 'c2', idUtilisateur: 'u2' };
        const tables = [{ id: 't', x: 1.5, y: 2 }];
        expect(
            lire({
                type: 'deplacement',
                ...auteur,
                numero_sequence: 42,
                tables,
            })
        ).toEqual({ type: 'deplacement', ...lu, numero: 42, tables });
        expect(lire({ type: 'curseur', ...auteur, x: 1, y: 2 })).toEqual({
            type: 'curseur',
            ...lu,
            x: 1,
            y: 2,
        });
        expect(lire({ type: 'presence', ...auteur, id_element: null })).toEqual(
            { type: 'presence', ...lu, idElement: null }
        );
        expect(lire({ type: 'curseur', ...auteur, x: 'a', y: 2 })).toBeNull();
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

    it('version soumise ou décidée', () => {
        expect(
            lire({
                type: 'version',
                version: versionServeur({ statut: 'EN_ATTENTE' }),
            })
        ).toMatchObject({
            type: 'version',
            version: { id: VERSION_1, statut: 'EN_ATTENTE' },
        });
        expect(lire({ type: 'version', version: { nom: 'x' } })).toBeNull();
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
