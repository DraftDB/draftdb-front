import { describe, expect, it } from 'vitest';
import { appliquerMessage, regrouperParPersonne } from '../connectes';
import type { Connecte } from '../messages';

const connecte = (
    idConnexion: string,
    id: string,
    login: string,
    estResponsable = false
): Connecte => ({
    idConnexion,
    idElement: null,
    id,
    login,
    estConcepteur: true,
    estRelecteur: false,
    estResponsable,
});
const ALICE = connecte('c1', 'u1', 'alice', true);
const ZOE = connecte('c2', 'u2', 'zoe');
const ZOE_BIS = connecte('c3', 'u2', 'zoe');

describe('appliquerMessage', () => {
    it('auth_ok remplace tout', () => {
        expect(
            appliquerMessage([ZOE], {
                type: 'auth_ok',
                numero: 0,
                connexions: [ALICE],
                main: null,
            })
        ).toEqual([ALICE]);
    });

    it('une arrivée déjà connue ne crée pas de doublon', () => {
        const message = { type: 'connexion_ouverte', connexion: ZOE } as const;
        const une = appliquerMessage([ALICE], message);
        expect(une).toEqual([ALICE, ZOE]);
        expect(appliquerMessage(une, message)).toEqual([ALICE, ZOE]);
    });

    it('un départ ne retire que cet onglet, et tolère un inconnu', () => {
        const tous = [ALICE, ZOE, ZOE_BIS];
        expect(
            appliquerMessage(tous, {
                type: 'connexion_fermee',
                idConnexion: 'c2',
            })
        ).toEqual([ALICE, ZOE_BIS]);
        expect(
            appliquerMessage(tous, {
                type: 'connexion_fermee',
                idConnexion: 'absent',
            })
        ).toEqual(tous);
    });

    it('des rôles modifiés valent pour tous les onglets de la personne', () => {
        const participant = {
            id: 'u2',
            login: 'zoe',
            estConcepteur: true,
            estRelecteur: true,
            estResponsable: false,
        };
        expect(
            appliquerMessage([ALICE, ZOE, ZOE_BIS], {
                type: 'roles_modifies',
                participants: [participant],
            })
        ).toEqual([
            ALICE,
            { ...ZOE, estRelecteur: true },
            { ...ZOE_BIS, estRelecteur: true },
        ]);
    });

    it('un retrait enlève tous les onglets de la personne', () => {
        expect(
            appliquerMessage([ALICE, ZOE, ZOE_BIS], {
                type: 'participant_retire',
                id: 'u2',
            })
        ).toEqual([ALICE]);
    });
});

describe('regrouperParPersonne', () => {
    it('une entrée par personne, le compte connecté d’abord, puis par login', () => {
        const bob = connecte('c4', 'u3', 'Bob');
        expect(
            regrouperParPersonne([ZOE, bob, ALICE, ZOE_BIS], 'u2').map(
                ({ login }) => login
            )
        ).toEqual(['zoe', 'alice', 'Bob']);
    });
});
