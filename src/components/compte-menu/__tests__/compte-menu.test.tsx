import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';

const mockEnv = vi.hoisted(() => ({ API_URL: '/' }));
vi.mock('@/lib/env', () => mockEnv);
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

import {
    getAuthState,
    resetAuthSession,
    setAuthSession,
} from '@/lib/auth/auth-session';
import { sessionDeTest } from '@/test/session';
import { CompteMenu } from '../compte-menu';

const Chemin: React.FC = () => <p>{useLocation().pathname}</p>;
const renderMenu = () =>
    render(
        <MemoryRouter>
            <CompteMenu />
            <Chemin />
        </MemoryRouter>
    );
const ouvrir = async () => {
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'compte_menu.label' }));
    return user;
};

describe('CompteMenu', () => {
    const fetchMock = vi.fn();

    beforeEach(() => {
        setAuthSession(sessionDeTest());
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('sans compte (mode local) : rien', () => {
        resetAuthSession();
        renderMenu();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it.each([
        ['compte_menu.projets', '/projets'],
        ['compte_menu.compte', '/compte'],
    ])('%s mène à %s', async (name, chemin) => {
        renderMenu();
        const user = await ouvrir();
        expect(screen.getByText('alice')).toBeInTheDocument();
        await user.click(screen.getByRole('menuitem', { name }));
        expect(screen.getByText(chemin)).toBeInTheDocument();
    });

    it.each([
        [
            'serveur joignable',
            async () => new Response(null, { status: 204 }),
            'volontaire',
        ],
        [
            'serveur injoignable',
            async () => {
                throw new TypeError('Failed to fetch');
            },
            'volontaire_non_fermee',
        ],
    ])('se déconnecter, %s', async (_cas, reponse, motif) => {
        fetchMock.mockImplementation(reponse);
        renderMenu();
        const user = await ouvrir();
        await user.click(
            screen.getByRole('menuitem', { name: 'compte_menu.sign_out' })
        );
        await waitFor(() =>
            expect(getAuthState()).toEqual({ statut: 'deconnecte', motif })
        );
        expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
            '/api/auth/deconnexion',
        ]);
    });
});
