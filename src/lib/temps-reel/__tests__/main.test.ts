import { describe, expect, it } from 'vitest';
import { authOk } from '@/test/faux-websocket';
import { annoncesMain, estVerrouille, tablesModifiees } from '../main';
import type { EtatMain, Operation } from '../messages';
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

describe('tables modifiées par la personne qui a la main', () => {
    const operation = (autres: Partial<Operation>) => ({
        type: 'operation_appliquee' as const,
        operation: {
            numero: 7,
            cible: 'table',
            action: 'modification',
            idEntite: 't1',
            idAuteur: ZOE.id,
            recharger: false,
            apres: {
                id: 't1',
                name: 'clients',
                x: 0,
                y: 0,
                fields: [],
            },
            ...autres,
        },
    });
    const apres = (
        message: Parameters<typeof tablesModifiees>[1],
        avant: string[] = [],
        idCompte = ALICE.id
    ) => [
        ...tablesModifiees(
            new Set(avant),
            message,
            chez(ZOE),
            chez(ZOE),
            idCompte
        ),
    ];
    const relation = {
        id: 'r1',
        name: 'fk',
        sourceTableId: 't1',
        sourceFieldId: 'c1',
        targetTableId: 't2',
        targetFieldId: 'c2',
        sourceCardinality: 'one',
        targetCardinality: 'many',
    };

    it.each<[string, Partial<Operation>, string[]]>([
        ['table', {}, ['t0', 't1']],
        ['colonne', { cible: 'colonne', idEntite: 'c1' }, ['t0', 't1']],
        [
            'relation : ses deux tables',
            { cible: 'relation', action: 'ajout', apres: relation },
            ['t0', 't1', 't2'],
        ],
        [
            'déplacement',
            {
                cible: 'projet',
                idEntite: null,
                apres: {
                    disposition: [
                        { id: 't3', x: 1, y: 2, width: null, color: null },
                    ],
                },
            },
            ['t0', 't3'],
        ],
        ['suppression', { action: 'suppression', apres: null }, ['t0']],
        ['opération illisible', { apres: null }, ['t0']],
    ])('%s', (_cas, autres, attendues) => {
        expect(apres(operation(autres), ['t0'])).toEqual(attendues);
    });

    it('ni les opérations d’un autre, ni les siennes', () => {
        expect(apres(operation({ idAuteur: 'u3' }))).toEqual([]);
        expect(apres(operation({}), [], ZOE.id)).toEqual([]);
    });

    it('main libre : rien', () => {
        expect(
            tablesModifiees(new Set(), operation({}), LIBRE, LIBRE, ALICE.id)
                .size
        ).toBe(0);
    });

    it('gardées tant que la même personne a la main, effacées ensuite', () => {
        const suivre = (suivante: EtatMain) => [
            ...tablesModifiees(
                new Set(['t1']),
                { type: 'main_modifiee', main: suivante },
                chez(ZOE),
                suivante,
                'u3'
            ),
        ];
        expect(suivre(main)).toEqual(['t1']);
        expect(suivre(LIBRE)).toEqual([]);
        expect(suivre(chez(ALICE))).toEqual([]);
    });
});
