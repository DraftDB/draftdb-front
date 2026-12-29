import React from 'react';
import {
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';

const mockEnv = vi.hoisted(() => ({ API_URL: '/' }));
vi.mock('@/lib/env', () => mockEnv);

import { i18n } from '@/i18n/i18n';
import { getAuthSession, setAuthSession } from '@/lib/auth/auth-session';
import { sessionDeTest } from '@/test/session';
import { ComptePage } from '../compte-page';

const fetchMock = vi.fn();
const repondre = (status: number, body?: unknown) =>
    fetchMock.mockImplementation(
        async () => new Response(body ? JSON.stringify(body) : null, { status })
    );

const champs = () => [
    screen.getByLabelText('Mot de passe actuel'),
    screen.getByLabelText('Nouveau mot de passe'),
    screen.getByLabelText('Confirmer le nouveau mot de passe'),
];
const envoyer = async (
    actuel = 'ancien-mot-12',
    nouveau = 'nouveau-mot-12',
    confirmation = nouveau
) => {
    const user = userEvent.setup();
    const saisies = [actuel, nouveau, confirmation];
    for (const [i, champ] of champs().entries()) {
        await user.type(champ, saisies[i]);
    }
    await user.click(
        screen.getByRole('button', { name: 'Changer le mot de passe' })
    );
};

describe('ComptePage', () => {
    beforeAll(async () => {
        await i18n.changeLanguage('fr');
    });

    beforeEach(() => {
        setAuthSession(sessionDeTest());
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
        render(
            <HelmetProvider>
                <MemoryRouter>
                    <ComptePage />
                </MemoryRouter>
            </HelmetProvider>
        );
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('affiche le login et les bons types de champs', () => {
        expect(
            screen.getByText('Connecté en tant que alice')
        ).toBeInTheDocument();
        expect(champs().map((c) => c.getAttribute('autocomplete'))).toEqual([
            'current-password',
            'new-password',
            'new-password',
        ]);
    });

    it('succès : message, champs vidés, toujours connecté', async () => {
        repondre(204);
        await envoyer();
        expect(await screen.findByRole('status')).toHaveTextContent(
            'Mot de passe changé'
        );
        champs().forEach((champ) => expect(champ).toHaveValue(''));
        expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
            mot_de_passe_actuel: 'ancien-mot-12',
            nouveau_mot_de_passe: 'nouveau-mot-12',
        });
        expect(getAuthSession()).not.toBeNull();
    });

    it('mot de passe actuel faux : erreur sous ce champ, qui reprend le curseur', async () => {
        repondre(422, {
            detail: { code: 'MOT_DE_PASSE_ACTUEL_FAUX', message: 'x' },
        });
        await envoyer();
        const [actuel, nouveau] = champs();
        await vi.waitFor(() =>
            expect(actuel).toHaveAccessibleDescription(
                'Le mot de passe actuel est incorrect'
            )
        );
        expect(actuel).toHaveFocus();
        expect(nouveau).toHaveValue('nouveau-mot-12');
        expect(screen.getAllByRole('alert')).toHaveLength(1);
        expect(getAuthSession()).not.toBeNull();
    });

    it('429 : compte bloqué', async () => {
        repondre(429, { detail: { code: 'COMPTE_BLOQUE', message: 'x' } });
        await envoyer();
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'ce compte est bloqué'
        );
    });

    it.each([
        ['ancien-mot-12', 'court', 'court', /au moins 12 caractères/],
        ['ancien-mot-12', 'nouveau-mot-12', 'autre', /sont différents/],
        [
            'meme-mot-1234',
            'meme-mot-1234',
            'meme-mot-1234',
            /différent de l'actuel/,
        ],
    ])(
        'saisie refusée (%s, %s, %s) : aucune requête',
        async (actuel, nouveau, confirmation, message) => {
            await envoyer(actuel, nouveau, confirmation);
            expect(screen.getByRole('alert')).toHaveTextContent(message);
            expect(fetchMock).not.toHaveBeenCalled();
        }
    );
});
