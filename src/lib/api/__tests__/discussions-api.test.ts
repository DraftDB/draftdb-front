import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockEnv = vi.hoisted(() => ({ API_URL: '/' }));
vi.mock('@/lib/env', () => mockEnv);

import { discussionServeur, messageServeur } from '@/test/discussions';
import { sessionDeTest } from '@/test/session';
import { setAuthSession } from '@/lib/auth/auth-session';
import { en } from '@/i18n/locales/en';
import { fr } from '@/i18n/locales/fr';
import { ApiError } from '../http-client';
import {
    cleErreurDiscussion,
    cloturerDiscussion,
    listerDiscussions,
    ouvrirDiscussion,
    repondreDiscussion,
    rouvrirDiscussion,
} from '../discussions-api';

const fetchMock = vi.fn();
const repondre = (corps: unknown, status = 200) =>
    fetchMock.mockResolvedValue(
        new Response(JSON.stringify(corps), { status })
    );
const requete = () => {
    const [url, { method, body }] = fetchMock.mock.calls[0];
    return [method, url, body && JSON.parse(body)];
};

beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    setAuthSession(sessionDeTest());
});
afterEach(() => vi.unstubAllGlobals());

describe('listerDiscussions', () => {
    it('lit les discussions du projet', async () => {
        repondre([
            discussionServeur('d1', {
                id_element: 'c',
                element: {
                    nature: 'COLONNE',
                    nom: 'email',
                    nom_table: 'client',
                    supprime: true,
                },
                statut: 'REGLEE',
                champ_inconnu: 1,
            }),
        ]);
        expect(await listerDiscussions('p/1')).toEqual([
            {
                id: 'd1',
                idElement: 'c',
                element: { libelle: 'client.email', supprime: true },
                statut: 'REGLEE',
                dateOuverture: '2026-12-31T10:00:00Z',
                messages: [
                    {
                        id: 'd1-m1',
                        nature: 'MESSAGE',
                        contenu: 'texte d1-m1',
                        dateEnvoi: '2026-12-31T10:00:00Z',
                        auteur: 'zoe',
                    },
                ],
            },
        ]);
        expect(requete()).toEqual([
            'GET',
            '/api/projets/p%2F1/discussions',
            undefined,
        ]);
    });

    it('telles qu’elles étaient à la date d’une version', async () => {
        repondre([]);
        await listerDiscussions('p', { idVersion: 'v' });
        expect(requete()[1]).toBe('/api/projets/p/discussions?id_version=v');
    });

    it('une discussion illisible est écartée, pas les autres', async () => {
        repondre([
            { id_discussion: 'x' },
            discussionServeur('d2', {
                messages: [messageServeur('m', 'a', { date_envoi: 'hier' })],
            }),
            discussionServeur('d1'),
        ]);
        expect((await listerDiscussions('p')).map(({ id }) => id)).toEqual([
            'd1',
        ]);
    });

    it('une réponse inattendue n’est pas prise pour « aucune discussion »', async () => {
        repondre({ detail: 'x' });
        await expect(listerDiscussions('p')).rejects.toThrow();
    });
});

describe('ouvrirDiscussion', () => {
    it('envoie l’élément et le message', async () => {
        repondre(discussionServeur(), 201);
        expect((await ouvrirDiscussion('p', 't', 'Pourquoi ?'))?.id).toBe('d1');
        expect(requete()).toEqual([
            'POST',
            '/api/projets/p/discussions',
            { id_element: 't', contenu: 'Pourquoi ?' },
        ]);
    });

    it('réussie mais illisible : null, et non une erreur qui ferait renvoyer', async () => {
        repondre({}, 201);
        expect(await ouvrirDiscussion('p', 't', 'a')).toBeNull();
    });
});

describe('repondreDiscussion', () => {
    it('envoie le message dans la discussion', async () => {
        repondre(discussionServeur('d/1'), 201);
        expect((await repondreDiscussion('p', 'd/1', 'Oui'))?.id).toBe('d/1');
        expect(requete()).toEqual([
            'POST',
            '/api/projets/p/discussions/d%2F1/messages',
            { contenu: 'Oui' },
        ]);
    });
});

describe('cloturerDiscussion', () => {
    it.each(['On garde', null])('décision : %s', async (decision) => {
        repondre(discussionServeur('d1', { statut: 'REGLEE' }));
        expect((await cloturerDiscussion('p', 'd1', decision))?.statut).toBe(
            'REGLEE'
        );
        expect(requete()).toEqual([
            'POST',
            '/api/projets/p/discussions/d1/cloture',
            { decision },
        ]);
    });
});

describe('rouvrirDiscussion', () => {
    it.each(['Nouveau besoin', null])('raison : %s', async (raison) => {
        repondre(discussionServeur('d1'));
        expect((await rouvrirDiscussion('p', 'd1', raison))?.statut).toBe(
            'OUVERTE'
        );
        expect(requete()).toEqual([
            'POST',
            '/api/projets/p/discussions/d1/reouverture',
            { raison },
        ]);
    });
});

describe('cleErreurDiscussion', () => {
    it.each([
        [0, undefined, 'network'],
        [503, undefined, 'network'],
        [401, undefined, 'unauthenticated'],
        [403, undefined, 'forbidden'],
        [404, 'ELEMENT_INTROUVABLE', 'element_introuvable'],
        [404, undefined, 'not_found'],
        [409, 'DISCUSSION_REGLEE', 'discussion_reglee'],
        [409, 'DISCUSSION_OUVERTE', 'discussion_ouverte'],
        [409, undefined, 'unknown'],
        [422, undefined, 'validation'],
        [500, undefined, 'unknown'],
    ])('%s %s : %s, traduite', (status, code, cas) => {
        const cle = cleErreurDiscussion(
            new ApiError({ status, code, message: 'x' })
        );
        expect(cle).toBe(`discussions_panel.errors.${cas}`);
        for (const { translation } of [en, fr]) {
            const erreurs: Record<string, string> | undefined =
                translation.discussions_panel?.errors;
            expect(erreurs?.[cas]).toBeTruthy();
        }
    });

    it('autre chose qu’une erreur du serveur', () => {
        expect(cleErreurDiscussion(new Error('x'))).toBe(
            'discussions_panel.errors.unknown'
        );
    });
});
