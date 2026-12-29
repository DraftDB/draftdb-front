import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const mockEnv = vi.hoisted(() => ({ API_URL: '/' }));
vi.mock('@/lib/env', () => mockEnv);
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

import {
    clearAuthSession,
    getAuthState,
    resetAuthSession,
    setAuthSession,
} from '@/lib/auth/auth-session';
import { reponseConnexion, sessionDeTest } from '@/test/session';
import { AuthGuard, PublicGuard } from '../auth-guard';

const fetchMock = vi.fn();
const repondre = (status: number, body: unknown = {}) =>
    fetchMock.mockImplementation(
        async () => new Response(JSON.stringify(body), { status })
    );

const Page: React.FC<{ nom: string }> = ({ nom }) => {
    const { pathname, search, hash } = useLocation();
    return <p data-testid="page">{`${nom} ${pathname}${search}${hash}`}</p>;
};

const renderAt = (path: string) =>
    render(
        <React.StrictMode>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route element={<PublicGuard />}>
                        <Route
                            path="/connexion"
                            element={<Page nom="publique" />}
                        />
                    </Route>
                    <Route element={<AuthGuard />}>
                        <Route path="*" element={<Page nom="protégée" />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        </React.StrictMode>
    );
const page = () => screen.getByTestId('page').textContent;

describe('garde des routes', () => {
    beforeEach(() => {
        mockEnv.API_URL = '/';
        resetAuthSession();
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('au chargement : attente, un seul rafraichir (StrictMode), puis la page', async () => {
        repondre(200, reponseConnexion());
        renderAt('/projets');
        expect(screen.getByRole('status')).toHaveTextContent(
            'auth_guard.loading'
        );
        expect(await screen.findByTestId('page')).toHaveTextContent(
            'protégée /projets'
        );
        expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
            '/api/auth/rafraichir',
        ]);
    });

    it('sans connexion : /connexion, avec la page demandée en retour', async () => {
        repondre(401);
        renderAt('/diagrams/abc?vue=1#t');
        await screen.findByTestId('page');
        expect(page()).toBe(
            'publique /connexion?retour=%2Fdiagrams%2Fabc%3Fvue%3D1%23t'
        );
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['réseau coupé', undefined],
        ['503', 503],
        ['504', 504],
    ])(
        '%s : ne déconnecte pas, « Réessayer » relance',
        async (_cas, status) => {
            if (status) {
                repondre(status, { detail: 'Service indisponible' });
            } else {
                fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
            }
            renderAt('/projets');
            const retry = await screen.findByRole('button', {
                name: 'auth_guard.retry',
            });
            expect(getAuthState().statut).toBe('inconnu');

            repondre(200, reponseConnexion());
            fireEvent.click(retry);
            expect(await screen.findByTestId('page')).toHaveTextContent(
                'protégée /projets'
            );
        }
    );

    it('session expirée en cours de route : retour à la page quittée', () => {
        setAuthSession(sessionDeTest());
        renderAt('/compte');
        expect(page()).toBe('protégée /compte');
        act(() => clearAuthSession('expiree'));
        expect(page()).toBe('publique /connexion?retour=%2Fcompte');
    });

    it('déconnexion demandée : pas de retour', () => {
        setAuthSession(sessionDeTest());
        renderAt('/compte');
        act(() => clearAuthSession('volontaire'));
        expect(page()).toBe('publique /connexion');
    });

    it.each([
        ['/connexion', '/projets'],
        ['/connexion?retour=%2Fcompte', '/compte'],
        ['/connexion?retour=%2F%2Fpirate.example', '/projets'],
        ['/connexion?retour=https%3A%2F%2Fpirate.example', '/projets'],
        ['/connexion?retour=%2Fconnexion', '/projets'],
    ])('déjà connecté, %s : renvoyé sur %s', async (depart, arrivee) => {
        repondre(200, reponseConnexion());
        renderAt(depart);
        expect(await screen.findByTestId('page')).toHaveTextContent(
            `protégée ${arrivee}`
        );
    });

    it('page publique et serveur injoignable : la page s’affiche', async () => {
        fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
        renderAt('/connexion');
        expect(await screen.findByTestId('page')).toHaveTextContent(
            'publique /connexion'
        );
    });

    it('mode local : aucun écran de compte, aucune requête', () => {
        mockEnv.API_URL = '';
        const { unmount } = renderAt('/diagrams/abc');
        expect(page()).toBe('protégée /diagrams/abc');
        unmount();
        renderAt('/connexion');
        expect(page()).toBe('protégée /');
        expect(fetchMock).not.toHaveBeenCalled();
    });
});
