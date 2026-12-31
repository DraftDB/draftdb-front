import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
    listerDiscussions: vi.fn(),
    ouvrirDiscussion: vi.fn(),
    repondreDiscussion: vi.fn(),
    cloturerDiscussion: vi.fn(),
    rouvrirDiscussion: vi.fn(),
}));
vi.mock('@/lib/api/discussions-api', () => ({
    ...api,
    cleErreurDiscussion: () => 'erreur',
}));

import { ApiError } from '@/lib/api/http-core';
import { discussionSchema } from '@/lib/domain/discussion';
import { discussionServeur, messageServeur } from '@/test/discussions';
import { creerSeanceDiscussions } from '../seance-discussions';

const discussion = (...args: Parameters<typeof discussionServeur>) =>
    discussionSchema.parse(discussionServeur(...args));
const avecMessages = (id: string, nombre: number) =>
    discussion(id, {
        messages: Array.from({ length: nombre }, (_, i) =>
            messageServeur(`m${i}`)
        ),
    });
const differe = <T>() => {
    let resoudre!: (valeur: T) => void;
    let rejeter!: (erreur: unknown) => void;
    const promesse = new Promise<T>((oui, non) => {
        resoudre = oui;
        rejeter = non;
    });
    return { promesse, resoudre, rejeter };
};
const reveler = vi.fn();
const creer = () => creerSeanceDiscussions({ idProjet: 'p', reveler });
const ids = (seance: ReturnType<typeof creer>) =>
    seance.etat.lire().discussions.map(({ id }) => id);

beforeEach(() => {
    vi.resetAllMocks();
    api.listerDiscussions.mockResolvedValue([]);
});

describe('chargement', () => {
    it('la plus récente d’abord ; comptées par élément', async () => {
        api.listerDiscussions.mockResolvedValue([
            discussion('d1'),
            discussion('d2', { date_ouverture: '2026-12-31T12:00:00+01:00' }),
            discussion('d3', { date_ouverture: '2027-01-01T00:00:00Z' }),
            discussion('d4', { id_element: 'c', statut: 'REGLEE' }),
        ]);
        const seance = creer();
        const fin = seance.charger();
        expect(seance.etat.lire()).toMatchObject({
            chargement: true,
            charge: false,
        });
        await fin;
        expect(seance.etat.lire()).toMatchObject({
            chargement: false,
            charge: true,
            erreur: null,
        });
        expect(ids(seance)).toEqual(['d3', 'd2', 'd1', 'd4']);
        expect(seance.compter('t', 'OUVERTE')).toBe(3);
        expect(seance.compter('c', 'OUVERTE')).toBe(0);
        expect(seance.compter('c', 'REGLEE')).toBe(1);
        expect(seance.compter('autre', 'OUVERTE')).toBe(0);
    });

    it('échec : dit, sans effacer ce qui est affiché', async () => {
        const seance = creer();
        seance.recevoir(discussion('d1'));
        api.listerDiscussions.mockRejectedValue(new Error('x'));
        await seance.charger();
        expect(seance.etat.lire()).toMatchObject({
            chargement: false,
            erreur: 'erreur',
        });
        expect(ids(seance)).toEqual(['d1']);
    });

    it('une réponse en retard ne fait pas reculer un message reçu entre-temps', async () => {
        const reponse = differe<unknown>();
        api.listerDiscussions.mockReturnValue(reponse.promesse);
        const seance = creer();
        const fin = seance.charger();
        seance.recevoir(avecMessages('d1', 2));
        seance.recevoir(discussion('nouvelle'));
        reponse.resoudre([avecMessages('d1', 1)]);
        await fin;
        expect(ids(seance).sort()).toEqual(['d1', 'nouvelle']);
        expect(
            seance.etat.lire().discussions.find(({ id }) => id === 'd1')
                ?.messages
        ).toHaveLength(2);
    });

    it('rechargée ou arrêtée : la réponse précédente est abandonnée', async () => {
        const premiere = differe<unknown>();
        api.listerDiscussions.mockReturnValueOnce(premiere.promesse);
        const seance = creer();
        const fin = seance.charger();
        await seance.charger();
        expect(api.listerDiscussions.mock.calls[0][1].signal.aborted).toBe(
            true
        );
        premiere.rejeter(new Error('abandon'));
        await fin;
        expect(seance.etat.lire().erreur).toBeNull();

        const derniere = differe<unknown>();
        api.listerDiscussions.mockReturnValueOnce(derniere.promesse);
        const apres = seance.charger();
        seance.arreter();
        derniere.resoudre([discussion('d1')]);
        await apres;
        expect(ids(seance)).toEqual([]);
    });
});

describe('ouverture', () => {
    it('ajoute la discussion, la déplie et vide la saisie', async () => {
        const seance = creer();
        seance.montrer('t', 'client', { rediger: true });
        expect(reveler).toHaveBeenCalledTimes(1);
        expect(seance.vue.lire()).toMatchObject({
            element: { id: 't', libelle: 'client' },
            rediger: true,
        });
        seance.ecrire('nouvelle:t', '  Pourquoi ?  ');
        api.ouvrirDiscussion.mockResolvedValue(discussion('d1'));
        await seance.ouvrir('t');
        expect(api.ouvrirDiscussion.mock.calls).toEqual([
            ['p', 't', 'Pourquoi ?'],
        ]);
        expect(ids(seance)).toEqual(['d1']);
        expect(seance.brouillon('nouvelle:t')).toBeUndefined();
        expect(seance.vue.lire()).toMatchObject({
            rediger: false,
            aFocaliser: 'd1',
        });
        expect(seance.vue.lire().depliees.has('d1')).toBe(true);
    });

    it('échec : la saisie reste, avec le motif, et peut repartir', async () => {
        const seance = creer();
        seance.montrer('t', 'client', { rediger: true });
        seance.ecrire('nouvelle:t', 'Pourquoi ?');
        api.ouvrirDiscussion.mockRejectedValue(new Error('x'));
        await seance.ouvrir('t');
        expect(seance.brouillon('nouvelle:t')).toEqual({
            texte: 'Pourquoi ?',
            envoi: false,
            erreur: 'erreur',
        });
        expect(seance.vue.lire().rediger).toBe(true);
        api.ouvrirDiscussion.mockResolvedValue(discussion('d1'));
        await seance.ouvrir('t');
        expect(ids(seance)).toEqual(['d1']);
    });

    it('un seul envoi à la fois, sans modification pendant l’envoi', async () => {
        const reponse = differe<unknown>();
        api.ouvrirDiscussion.mockReturnValue(reponse.promesse);
        const seance = creer();
        seance.ecrire('nouvelle:t', 'a');
        const fin = seance.ouvrir('t');
        void seance.ouvrir('t');
        seance.ecrire('nouvelle:t', 'b');
        expect(api.ouvrirDiscussion).toHaveBeenCalledTimes(1);
        expect(seance.brouillon('nouvelle:t')).toMatchObject({
            texte: 'a',
            envoi: true,
        });
        reponse.resoudre(discussion('d1'));
        await fin;
    });

    it.each(['', '  \n ', 'x'.repeat(2001)])(
        'message vide ou trop long : rien n’est envoyé',
        async (texte) => {
            const seance = creer();
            seance.ecrire('nouvelle:t', texte);
            await seance.ouvrir('t');
            expect(api.ouvrirDiscussion).not.toHaveBeenCalled();
        }
    );

    it('passé à un autre élément pendant l’envoi : sa saisie reste ouverte', async () => {
        const reponse = differe<unknown>();
        api.ouvrirDiscussion.mockReturnValue(reponse.promesse);
        const seance = creer();
        seance.montrer('t', 'client', { rediger: true });
        seance.ecrire('nouvelle:t', 'a');
        const fin = seance.ouvrir('t');
        seance.montrer('u', 'facture', { rediger: true });
        reponse.resoudre(discussion('d1'));
        await fin;
        expect(seance.vue.lire()).toMatchObject({
            element: { id: 'u' },
            rediger: true,
            aFocaliser: null,
        });
    });

    it('réponse illisible : la liste est relue', async () => {
        const seance = creer();
        seance.ecrire('nouvelle:t', 'a');
        api.ouvrirDiscussion.mockResolvedValue(null);
        await seance.ouvrir('t');
        expect(api.listerDiscussions).toHaveBeenCalledTimes(1);
        expect(seance.brouillon('nouvelle:t')).toBeUndefined();
    });

    it('un message reçu ne touche pas à la saisie', () => {
        const seance = creer();
        seance.ecrire('nouvelle:t', 'en cours');
        seance.recevoir(discussion('d1'));
        expect(seance.brouillon('nouvelle:t')?.texte).toBe('en cours');
    });
});

describe('réponse', () => {
    it('ajoute le message et vide la saisie de ce fil seulement', async () => {
        const seance = creer();
        seance.recevoir(avecMessages('d1', 1));
        seance.ecrire('reponse:d1', ' Oui ');
        seance.ecrire('reponse:d2', 'autre fil');
        api.repondreDiscussion.mockResolvedValue(avecMessages('d1', 2));
        await seance.repondre('d1');
        expect(api.repondreDiscussion.mock.calls).toEqual([['p', 'd1', 'Oui']]);
        expect(seance.etat.lire().discussions[0].messages).toHaveLength(2);
        expect(seance.brouillon('reponse:d1')).toBeUndefined();
        expect(seance.brouillon('reponse:d2')?.texte).toBe('autre fil');
    });

    it('l’écho du canal arrivé avant la réponse ne double rien', async () => {
        const seance = creer();
        seance.recevoir(avecMessages('d1', 1));
        seance.ecrire('reponse:d1', 'Oui');
        api.repondreDiscussion.mockImplementation(async () => {
            seance.recevoir(avecMessages('d1', 2));
            seance.recevoir(avecMessages('d1', 3));
            return avecMessages('d1', 2);
        });
        await seance.repondre('d1');
        expect(ids(seance)).toEqual(['d1']);
        expect(seance.etat.lire().discussions[0].messages).toHaveLength(3);
    });

    it('réglée entre-temps (409) : saisie gardée, liste relue', async () => {
        const seance = creer();
        seance.ecrire('reponse:d1', 'Oui');
        api.repondreDiscussion.mockRejectedValue(
            new ApiError({ status: 409, message: 'x' })
        );
        await seance.repondre('d1');
        expect(seance.brouillon('reponse:d1')).toMatchObject({
            texte: 'Oui',
            erreur: 'erreur',
        });
        expect(api.listerDiscussions).toHaveBeenCalledTimes(1);
    });
});

describe('clôture', () => {
    const reglee = (nombre: number) => ({
        ...avecMessages('d1', nombre),
        statut: 'REGLEE' as const,
    });

    it.each([
        [' On garde ', 'On garde'],
        ['', null],
        ['  ', null],
    ])('décision « %s » : envoyée %s', async (texte, decision) => {
        const seance = creer();
        seance.recevoir(avecMessages('d1', 1));
        seance.ecrire('cloture:d1', texte);
        api.cloturerDiscussion.mockResolvedValue(reglee(2));
        await seance.cloturer('d1');
        expect(api.cloturerDiscussion.mock.calls).toEqual([
            ['p', 'd1', decision],
        ]);
        expect(seance.compter('t', 'REGLEE')).toBe(1);
        expect(seance.compter('t', 'OUVERTE')).toBe(0);
        expect(seance.brouillon('cloture:d1')).toBeUndefined();
        expect(seance.vue.lire().aFocaliser).toBe('d1');
    });

    it('échec : la décision reste', async () => {
        const seance = creer();
        seance.ecrire('cloture:d1', 'On garde');
        api.cloturerDiscussion.mockRejectedValue(new Error('x'));
        await seance.cloturer('d1');
        expect(seance.brouillon('cloture:d1')).toEqual({
            texte: 'On garde',
            envoi: false,
            erreur: 'erreur',
        });
    });

    it('abandonner efface la saisie, sauf pendant l’envoi', async () => {
        const seance = creer();
        seance.ecrire('cloture:d1', 'a');
        seance.abandonner('cloture:d1');
        expect(seance.brouillon('cloture:d1')).toBeUndefined();

        seance.ecrire('cloture:d1', 'a');
        const reponse = differe<unknown>();
        api.cloturerDiscussion.mockReturnValue(reponse.promesse);
        const fin = seance.cloturer('d1');
        seance.abandonner('cloture:d1');
        expect(seance.brouillon('cloture:d1')?.envoi).toBe(true);
        reponse.resoudre(reglee(2));
        await fin;
    });
});

describe('réouverture', () => {
    it.each([
        ['Nouveau besoin', 'Nouveau besoin'],
        ['', null],
    ])('raison « %s » : envoyée %s', async (texte, raison) => {
        const seance = creer();
        seance.recevoir({ ...avecMessages('d1', 2), statut: 'REGLEE' });
        seance.ecrire('reouverture:d1', texte);
        api.rouvrirDiscussion.mockResolvedValue(avecMessages('d1', 3));
        await seance.rouvrir('d1');
        expect(api.rouvrirDiscussion.mock.calls).toEqual([['p', 'd1', raison]]);
        expect(seance.compter('t', 'OUVERTE')).toBe(1);
        expect(seance.brouillon('reouverture:d1')).toBeUndefined();
    });
});
