import { describe, expect, it } from 'vitest';
import { authOk } from '@/test/faux-websocket';
import { annoncesMain, estVerrouille } from '../main';
import type { EtatMain } from '../messages';
import { lireMessage } from '../messages';

const ZOE = { id: 'u2', login: 'zoe' };
const ALICE = { id: 'u1', login: 'alice' };
const LIBRE: EtatMain = { detenteur: null, demandes: [] };
const chez = (detenteur: EtatMain['detenteur']): EtatMain => ({
    detenteur,
    demandes: [],
});
const demande = ({ id, login }: typeof ZOE, idPrise = `d-${id}`): EtatMain => ({
    detenteur: null,
    demandes: [{ id, login, idPrise }],
});

const mainServeur = {
    detenteur: { id_utilisateur: 'u2', login: 'zoe' },
    demandes: [
        {
            id_utilisateur: 'u1',
            login: 'alice',
            id_prise: 'd1',
            date_demande: '2026-12-30T13:22:11.506105Z',
        },
    ],
};
const main: EtatMain = {
    detenteur: ZOE,
    demandes: [{ ...ALICE, idPrise: 'd1' }],
};

describe('messages de la prise de main', () => {
    const lire = (message: unknown) => lireMessage(JSON.stringify(message));

    it('état complet, à la connexion et à chaque changement', () => {
        expect(lire({ ...authOk(), main: mainServeur })).toMatchObject({
            main,
        });
        expect(lire({ type: 'main_modifiee', main: mainServeur })).toEqual({
            type: 'main_modifiee',
            main,
        });
    });

    it('serveur sans prise de main : connexion acceptée, état absent', () => {
        expect(lire(authOk())).toMatchObject({ type: 'auth_ok', main: null });
    });

    it('main libérée ou refusée', () => {
        expect(
            lire({
                type: 'main_liberee',
                id_utilisateur: 'u2',
                motif: 'RETIREE',
            })
        ).toEqual({ type: 'main_liberee', id: 'u2', motif: 'RETIREE' });
        expect(lire({ type: 'main_refusee', id_utilisateur: 'u2' })).toEqual({
            type: 'main_refusee',
            id: 'u2',
        });
    });
});

describe('estVerrouille', () => {
    it.each([
        ['pas de prise de main', null, false],
        ['libre', LIBRE, false],
        ['une demande ne bloque rien', demande(ZOE), false],
        ['à moi', chez(ALICE), false],
        ['à un autre', chez(ZOE), true],
    ])('%s', (_cas, etat, attendu) => {
        expect(estVerrouille(etat, 'u1')).toBe(attendu);
    });
});

describe('annoncesMain', () => {
    const concepteur = {
        id: 'u1',
        estResponsable: false,
        estConcepteur: true,
    };
    const responsable = { ...concepteur, estResponsable: true };
    const relecteur = { ...concepteur, estConcepteur: false };

    it.each([
        ['on me donne la main', concepteur, LIBRE, chez(ALICE), ['obtenue']],
        ['je la prends (responsable)', responsable, LIBRE, chez(ALICE), []],
        ['un autre la prend', concepteur, LIBRE, chez(ZOE), ['prise zoe']],
        ['relecteur : rien ne change', relecteur, LIBRE, chez(ZOE), []],
        ['libérée', concepteur, chez(ZOE), LIBRE, []],
        ['inchangée', concepteur, chez(ZOE), chez(ZOE), []],
        ['demande', responsable, LIBRE, demande(ZOE), ['demande zoe']],
        ['demande déjà vue', responsable, demande(ZOE), demande(ZOE), []],
        [
            'demande refaite',
            responsable,
            demande(ZOE),
            demande(ZOE, 'd-2'),
            ['demande zoe'],
        ],
        ['pas pour les autres', concepteur, LIBRE, demande(ZOE), []],
        ['ouverture : déjà prise', concepteur, null, chez(ZOE), ['prise zoe']],
        ['ouverture : déjà à moi', concepteur, null, chez(ALICE), []],
    ])('%s', (_cas, moi, avant, apres, attendues) => {
        expect(
            annoncesMain(avant, apres, moi).map(({ cas, login }) =>
                cas === 'obtenue' ? cas : `${cas} ${login}`
            )
        ).toEqual(attendues);
    });
});
