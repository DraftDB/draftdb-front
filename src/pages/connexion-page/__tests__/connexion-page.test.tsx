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
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';

const mockEnv = vi.hoisted(() => ({ API_URL: '/' }));
vi.mock('@/lib/env', () => mockEnv);

import { i18n } from '@/i18n/i18n';
import {
    clearAuthSession,
    getAuthSession,
    getAuthState,
} from '@/lib/auth/auth-session';
import { reponseConnexion } from '@/test/session';
import { ConnexionPage } from '../connexion-page';

const fetchMock = vi.fn();
const repondre = (status: number, body: unknown = {}) =>
    fetchMock.mockImplementation(
        async () => new Response(JSON.stringify(body), { status })
    );

const renderPage = (path = '/connexion') =>
    render(
        <HelmetProvider>
            <MemoryRouter initialEntries={[path]}>
                <ConnexionPage />
            </MemoryRouter>
        </HelmetProvider>
    );
const login = () => screen.getByLabelText('Login');
const motDePasse = () => screen.getByLabelText('Mot de passe');
const envoyer = async () => {
    const user = userEvent.setup();
    await user.type(login(), 'alice');
    await user.type(motDePasse(), 'mauvais');
    await user.click(screen.getByRole('button', { name: 'Se connecter' }));
};

describe('ConnexionPage', () => {
    beforeAll(async () => {
        await i18n.changeLanguage('fr');
    });

    beforeEach(() => {
        clearAuthSession();
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('champs reconnus par les gestionnaires de mots de passe', () => {
        renderPage();
        expect(login()).toHaveAttribute('autocomplete', 'username');
        expect(login()).toHaveFocus();
        expect(motDePasse()).toHaveAttribute(
            'autocomplete',
            'current-password'
        );
        expect(motDePasse()).toHaveAttribute('type', 'password');
    });

    it('champs vides : erreurs reliées aux champs, aucune requête', async () => {
        renderPage();
        await userEvent.click(
            screen.getByRole('button', { name: 'Se connecter' })
        );
        expect(login()).toBeInvalid();
        expect(login()).toHaveAccessibleDescription('Le login est obligatoire');
        expect(login()).toHaveFocus();
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('succès : ouvre la session', async () => {
        repondre(200, reponseConnexion());
        renderPage();
        await envoyer();
        await waitFor(() =>
            expect(getAuthSession()?.compte.login).toBe('alice')
        );
    });

    it('401 : message, login gardé, mot de passe vidé et actif', async () => {
        repondre(401, { detail: 'Login ou mot de passe incorrect.' });
        renderPage();
        await envoyer();
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Login ou mot de passe incorrect.'
        );
        expect(login()).toHaveValue('alice');
        expect(motDePasse()).toHaveValue('');
        expect(motDePasse()).toHaveFocus();
        expect(getAuthSession()).toBeNull();
        // Un mauvais mot de passe n'est pas une session expirée.
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('429 : donne l’heure de fin du blocage', async () => {
        const fin = new Date(2030, 0, 1, 14, 5);
        repondre(429, {
            detail: {
                code: 'COMPTE_BLOQUE',
                message: 'x',
                bloque_jusqu_au: fin.toISOString(),
            },
        });
        renderPage();
        await envoyer();
        expect(await screen.findByRole('alert')).toHaveTextContent(
            "ce compte est bloqué jusqu'à 14:05"
        );
    });

    it('429 de nginx : demande d’attendre, sans parler de blocage', async () => {
        repondre(429, { detail: { code: 'TROP_DE_REQUETES', message: 'x' } });
        renderPage();
        await envoyer();
        const alerte = await screen.findByRole('alert');
        expect(alerte).toHaveTextContent(
            'Trop de tentatives. Réessayez dans quelques secondes.'
        );
        expect(alerte).not.toHaveTextContent('bloqué');
    });

    it('réseau coupé : le dit, saisie conservée', async () => {
        fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
        renderPage();
        await envoyer();
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Le serveur est injoignable'
        );
        expect(motDePasse()).toHaveValue('mauvais');
    });

    it('le lien vers l’inscription garde un retour valide seulement', () => {
        const { unmount } = renderPage('/connexion?retour=%2Fcompte');
        const lien = () =>
            screen.getByRole('link', { name: 'Créer un compte' });
        expect(lien()).toHaveAttribute('href', '/inscription?retour=%2Fcompte');
        unmount();
        renderPage('/connexion?retour=%2F%2Fpirate.example');
        expect(lien()).toHaveAttribute('href', '/inscription');
    });

    it('session expirée : le signale', () => {
        clearAuthSession('expiree');
        renderPage();
        expect(screen.getByRole('status')).toHaveTextContent(
            'Votre session a expiré'
        );
    });

    it('déconnexion non fermée sur le serveur : prévient et permet de réessayer', async () => {
        clearAuthSession('volontaire_non_fermee');
        fetchMock.mockImplementation(
            async () => new Response(null, { status: 204 })
        );
        renderPage();
        expect(screen.getByRole('alert')).toHaveTextContent(
            'Déconnexion incomplète'
        );
        await userEvent.click(
            screen.getByRole('button', { name: 'Réessayer la déconnexion' })
        );
        await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
        expect(getAuthState()).toMatchObject({ motif: 'volontaire' });
    });
});
