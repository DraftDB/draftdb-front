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
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockEnv = vi.hoisted(() => ({
    API_URL: '/',
}));
vi.mock('@/lib/env', () => mockEnv);

import { i18n } from '@/i18n/i18n';
import { AuthGuard, PublicGuard } from '@/components/auth-guard/auth-guard';
import { clearAuthSession, getAuthSession } from '@/lib/auth/auth-session';
import { reponseConnexion } from '@/test/session';
import { ProjetsPage } from '@/pages/projets-page/projets-page';
import { InscriptionPage } from '../inscription-page';

const PASSWORD = 'motdepasse-12';
const jsonResponse = (body: unknown, status: number) =>
    new Response(JSON.stringify(body), { status });
const created = () => jsonResponse(reponseConnexion('jwt-secret'), 201);
const projets = () => jsonResponse([], 200);

const fetchMock = vi.fn();

const renderApp = () =>
    render(
        <HelmetProvider>
            <MemoryRouter initialEntries={['/inscription']}>
                <Routes>
                    <Route path="/" element={<p>éditeur</p>} />
                    <Route element={<PublicGuard />}>
                        <Route
                            path="/inscription"
                            element={<InscriptionPage />}
                        />
                    </Route>
                    <Route element={<AuthGuard />}>
                        <Route path="/projets" element={<ProjetsPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        </HelmetProvider>
    );

const submit = async (login = 'alice', password = PASSWORD) => {
    const user = userEvent.setup();
    const loginField = screen.getByLabelText('Login');
    await user.clear(loginField);
    await user.type(loginField, login);
    for (const label of ['Mot de passe', 'Confirmer le mot de passe']) {
        const input = screen.getByLabelText(label);
        await user.clear(input);
        await user.type(input, password);
    }
    await user.click(screen.getByRole('button', { name: 'Créer le compte' }));
};

const storageContent = () =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }]);

describe('inscription, de la saisie à la liste des projets', () => {
    beforeAll(async () => {
        await i18n.changeLanguage('fr');
    });

    beforeEach(() => {
        clearAuthSession();
        localStorage.clear();
        sessionStorage.clear();
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('201 : connecté, redirigé vers une liste vide, rien de stocké', async () => {
        fetchMock
            .mockResolvedValueOnce(created())
            .mockResolvedValueOnce(projets());
        renderApp();
        await submit();

        expect(await screen.findByText('Aucun projet')).toBeInTheDocument();
        expect(
            screen.getByText('Connecté en tant que alice')
        ).toBeInTheDocument();
        expect(getAuthSession()).toEqual({
            compte: { id: 'u1', login: 'alice' },
            accessToken: 'jwt-secret',
            expiresAt: Date.UTC(2030, 0, 1),
        });
        expect(fetchMock.mock.calls.map(([route]) => route)).toEqual([
            '/api/auth/inscription',
            '/api/projets',
        ]);
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('/api/auth/inscription');
        expect(JSON.parse(init.body)).toEqual({
            login: 'alice',
            mot_de_passe: PASSWORD,
        });
        expect(init.headers).not.toHaveProperty('Authorization');
        expect(storageContent()).not.toContain('jwt-secret');
        expect(document.cookie).not.toContain('secret');
        expect(storageContent()).not.toContain(PASSWORD);
    });

    it('422 login déjà pris, puis correction', async () => {
        fetchMock
            .mockResolvedValueOnce(
                jsonResponse({ detail: 'Ce login est déjà pris' }, 422)
            )
            .mockResolvedValueOnce(created())
            .mockResolvedValueOnce(projets());
        renderApp();
        await submit('bob');

        expect(
            await screen.findByText('Ce login est déjà pris')
        ).toBeInTheDocument();
        expect(screen.getByLabelText('Login')).toHaveValue('bob');
        expect(getAuthSession()).toBeNull();

        await submit('alice');
        expect(await screen.findByText('Aucun projet')).toBeInTheDocument();
    });

    it.each([
        [
            'réseau',
            () => fetchMock.mockRejectedValue(new TypeError('Failed to fetch')),
            /Le serveur est injoignable/,
        ],
        [
            '500',
            () => fetchMock.mockResolvedValue(jsonResponse({}, 500)),
            /Une erreur inattendue/,
        ],
    ])('erreur %s : on reste sur la page', async (_name, arrange, message) => {
        arrange();
        renderApp();
        await submit();

        expect(await screen.findByText(message)).toBeInTheDocument();
        expect(screen.getByLabelText('Login')).toBeInTheDocument();
        expect(getAuthSession()).toBeNull();
    });

    it('saisie invalide : fetch n’est jamais appelé', async () => {
        renderApp();
        await submit('alice', 'court');

        expect(
            screen.getByText(
                'Le mot de passe doit contenir au moins 12 caractères'
            )
        ).toBeInTheDocument();
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('mot de passe de 129 caractères : message, aucune requête', async () => {
        renderApp();
        await submit('alice', 'a'.repeat(129));

        expect(
            screen.getByText(
                'Le mot de passe ne peut pas dépasser 128 caractères'
            )
        ).toBeInTheDocument();
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('mode local : la page renvoie à l’éditeur', () => {
        mockEnv.API_URL = '';
        renderApp();
        expect(screen.getByText('éditeur')).toBeInTheDocument();
        mockEnv.API_URL = '/';
    });
});
