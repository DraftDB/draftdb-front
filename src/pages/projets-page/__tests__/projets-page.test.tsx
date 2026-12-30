import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const mockEnv = vi.hoisted(() => ({ API_URL: '/' }));
vi.mock('@/lib/env', () => mockEnv);
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
        i18n: { language: 'fr' },
    }),
}));

import { setAuthSession } from '@/lib/auth/auth-session';
import { sessionDeTest } from '@/test/session';
import { ProjetsPage } from '../projets-page';

const ID = '3f2b8c1e-0000-4000-8000-000000000001';
const projet = {
    id_projet: ID,
    nom: 'Boutique',
    description: 'Ventes en ligne',
    type_base: 'generic',
    date_creation: '2026-12-01T10:00:00Z',
    est_responsable: true,
    est_concepteur: true,
    est_relecteur: false,
};

const Destination: React.FC = () => {
    const { pathname, state } = useLocation();
    return <p>{`${pathname} ${JSON.stringify(state)}`}</p>;
};

const EtatNavigation: React.FC = () => (
    <p data-testid="etat">{JSON.stringify(useLocation().state)}</p>
);

const renderPage = (state?: unknown) =>
    render(
        <HelmetProvider>
            <MemoryRouter initialEntries={[{ pathname: '/projets', state }]}>
                <Routes>
                    <Route
                        path="/projets"
                        element={
                            <>
                                <ProjetsPage />
                                <EtatNavigation />
                            </>
                        }
                    />
                    <Route path="*" element={<Destination />} />
                </Routes>
            </MemoryRouter>
        </HelmetProvider>
    );

describe('ProjetsPage', () => {
    const fetchMock = vi.fn();
    const repondre = (body: unknown, status = 200) =>
        fetchMock.mockImplementation(
            async () => new Response(JSON.stringify(body), { status })
        );

    beforeEach(() => {
        mockEnv.API_URL = '/';
        setAuthSession(sessionDeTest());
        fetchMock.mockReset();
        vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('affiche les projets du serveur, avec leurs rôles, et les ouvre', async () => {
        repondre([
            projet,
            {
                ...projet,
                id_projet: ID.replace(/1$/, '2'),
                nom: 'Relu',
                description: null,
                est_responsable: false,
                est_concepteur: false,
                est_relecteur: true,
            },
        ]);
        renderPage();

        const [premier, second] = await screen.findAllByRole('listitem');
        expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
            '/api/projets',
        ]);
        expect(premier).toHaveTextContent('Boutique');
        expect(premier).toHaveTextContent('Ventes en ligne');
        expect(premier).toHaveTextContent('projets_page.roles.responsable');
        expect(premier).toHaveTextContent('projets_page.roles.concepteur');
        expect(premier).not.toHaveTextContent('projets_page.roles.relecteur');
        expect(second).toHaveTextContent('projets_page.roles.relecteur');

        fireEvent.click(within(premier).getByRole('link'));
        expect(screen.getByText(`/diagrams/${ID} null`)).toBeInTheDocument();
    });

    it('liste vide', async () => {
        repondre([]);
        renderPage();
        expect(
            await screen.findByText('projets_page.empty_title')
        ).toBeInTheDocument();
    });

    it.each([
        [
            'réseau',
            () => fetchMock.mockRejectedValue(new TypeError('x')),
            'network',
        ],
        ['500', () => repondre({}, 500), 'unknown'],
        ['réponse invalide', () => repondre([{ nom: 'x' }]), 'unknown'],
    ])('erreur (%s), puis « Réessayer »', async (_cas, arrange, cle) => {
        arrange();
        renderPage();
        expect(await screen.findByRole('alert')).toHaveTextContent(
            `projets_page.errors.${cle}`
        );
        repondre([projet]);
        fireEvent.click(
            screen.getByRole('button', { name: 'auth_guard.retry' })
        );
        expect(await screen.findByText('Boutique')).toBeInTheDocument();
    });

    it('« Nouveau projet » : ouvre l’éditeur en demandant la création', async () => {
        repondre([]);
        renderPage();
        fireEvent.click(
            screen.getByRole('button', { name: 'projets_page.new_project' })
        );
        expect(
            screen.getByText('/ {"nouveauProjet":true}')
        ).toBeInTheDocument();
    });

    it('mode local : renvoie à l’éditeur, sans requête', () => {
        mockEnv.API_URL = '';
        renderPage();
        expect(screen.getByText('/ null')).toBeInTheDocument();
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each(['acces_retire', 'projet_introuvable'])(
        'accès perdu dans l’éditeur (%s) : dit pourquoi',
        async (accesPerdu) => {
            repondre([]);
            renderPage({ accesPerdu });
            expect(await screen.findByRole('alert')).toHaveTextContent(
                `temps_reel.${accesPerdu}.title`
            );
            // Effacé de l'historique : recharger la page ne le répète pas.
            expect(screen.getByTestId('etat')).toHaveTextContent('null');
        }
    );

    it('arrivée normale : aucun bandeau', async () => {
        repondre([projet]);
        renderPage();
        await screen.findByText('Boutique');
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});
