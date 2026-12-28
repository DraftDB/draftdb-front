import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockEnv = vi.hoisted(() => ({ API_URL: '/', USER_ID: '' }));
vi.mock('@/lib/env', () => mockEnv);
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

import { clearAuthSession, setAuthSession } from '@/lib/auth/auth-session';
import { ProjetsPage } from '../projets-page';

const renderPage = () =>
    render(
        <HelmetProvider>
            <MemoryRouter initialEntries={['/projets']}>
                <Routes>
                    <Route path="/" element={<p>éditeur</p>} />
                    <Route path="/inscription" element={<p>inscription</p>} />
                    <Route path="/projets" element={<ProjetsPage />} />
                </Routes>
            </MemoryRouter>
        </HelmetProvider>
    );

describe('ProjetsPage', () => {
    beforeEach(() => {
        mockEnv.API_URL = '/';
        clearAuthSession();
    });

    it('connecté : liste vide et bouton vers l’éditeur', () => {
        setAuthSession({
            compte: { id: 'u1', login: 'alice' },
            accessToken: 'jwt',
            refreshToken: 'refresh',
        });
        renderPage();
        expect(
            screen.getByText('projets_page.connected_as')
        ).toBeInTheDocument();
        expect(
            screen.getByText('projets_page.empty_title')
        ).toBeInTheDocument();
        fireEvent.click(
            screen.getByRole('button', { name: 'projets_page.open_editor' })
        );
        expect(screen.getByText('éditeur')).toBeInTheDocument();
    });

    it('non connecté : le dit et propose de créer un compte', () => {
        renderPage();
        expect(
            screen.getByText('projets_page.signed_out_title')
        ).toBeInTheDocument();
        expect(screen.queryByText('projets_page.empty_title')).toBeNull();
        fireEvent.click(
            screen.getByRole('button', { name: 'projets_page.create_account' })
        );
        expect(screen.getByText('inscription')).toBeInTheDocument();
    });

    it('mode local : renvoie à l’éditeur', () => {
        mockEnv.API_URL = '';
        renderPage();
        expect(screen.getByText('éditeur')).toBeInTheDocument();
    });
});
