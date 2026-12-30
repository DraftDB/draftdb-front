import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
    env: { API_URL: '/' },
    diagramId: '',
    toast: vi.fn(),
}));
vi.mock('@/lib/env', () => mocks.env);
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({ diagramId: mocks.diagramId }),
}));
vi.mock('@/components/toast/use-toast', () => ({ toast: mocks.toast }));
vi.mock('react-i18next', () => {
    const t = (key: string) => key;
    return { useTranslation: () => ({ t }) };
});

import { useTempsReel } from '@/hooks/use-temps-reel';
import { clearAuthSession, setAuthSession } from '@/lib/auth/auth-session';
import { authOk, connecteServeur, FauxWebSocket } from '@/test/faux-websocket';
import { sessionDeTest } from '@/test/session';
import { TempsReelProvider } from '../temps-reel-provider';

const PROJET = '3f2b8c1e-0000-4000-8000-000000000001';
const AUTRE = '3f2b8c1e-0000-4000-8000-000000000002';

const Temoin: React.FC = () => {
    const { etat, personnes, versionParticipants } = useTempsReel();
    const logins = personnes.map(({ login }) => login).join(',');
    return <p>{`${etat}|${logins}|${versionParticipants}`}</p>;
};
const Destination: React.FC = () => {
    const { pathname, state } = useLocation();
    return <p>{`${pathname} ${JSON.stringify(state)}`}</p>;
};
const arbre = () => (
    <MemoryRouter initialEntries={['/diagrams/x']}>
        <Routes>
            <Route
                path="/diagrams/:id"
                element={
                    <TempsReelProvider>
                        <Temoin />
                    </TempsReelProvider>
                }
            />
            <Route path="*" element={<Destination />} />
        </Routes>
    </MemoryRouter>
);

const recevoir = (message: unknown) =>
    act(() => FauxWebSocket.dernier.recevoir(message));
const connecter = () => {
    act(() => FauxWebSocket.dernier.accepter());
    recevoir(
        authOk([
            connecteServeur('c1', 'u1', 'alice'),
            connecteServeur('c2', 'u2', 'zoe'),
            connecteServeur('c3', 'u2', 'zoe'),
        ])
    );
};
const participant = (
    id_utilisateur: string,
    roles: Record<string, boolean> = {}
) => ({
    id_utilisateur,
    login: id_utilisateur === 'u1' ? 'alice' : 'zoe',
    est_concepteur: true,
    est_relecteur: false,
    est_responsable: false,
    ...roles,
});

beforeEach(() => {
    vi.clearAllMocks();
    mocks.env.API_URL = '/';
    mocks.diagramId = PROJET;
    FauxWebSocket.installer();
    setAuthSession(sessionDeTest());
});
afterEach(() => vi.unstubAllGlobals());

describe('TempsReelProvider : vie du canal', () => {
    it.each([
        ['mode local', '', PROJET],
        ['diagramme local', '/', 'abc'],
        ['aucun projet', '/', ''],
    ])('%s : aucun canal', (_cas, url, id) => {
        mocks.env.API_URL = url;
        mocks.diagramId = id;
        render(arbre());
        expect(FauxWebSocket.ouverts).toHaveLength(0);
        expect(screen.getByText('inactif||0')).toBeInTheDocument();
    });

    it('personnes en ligne, une fois chacune ; fermé en quittant', () => {
        const { unmount } = render(arbre());
        expect(FauxWebSocket.dernier.url).toContain(PROJET);
        expect(screen.getByText('connexion||0')).toBeInTheDocument();
        connecter();
        expect(screen.getByText('en_direct|alice,zoe|1')).toBeInTheDocument();
        recevoir({ type: 'connexion_fermee', id_connexion: 'c2' });
        expect(screen.getByText('en_direct|alice,zoe|1')).toBeInTheDocument();
        recevoir({ type: 'connexion_fermee', id_connexion: 'c3' });
        expect(screen.getByText('en_direct|alice|1')).toBeInTheDocument();

        unmount();
        expect(FauxWebSocket.dernier.readyState).toBe(FauxWebSocket.CLOSED);
    });

    it('autre projet : nouveau canal, sans les personnes du précédent', () => {
        const { rerender } = render(arbre());
        connecter();
        mocks.diagramId = AUTRE;
        rerender(arbre());
        expect(FauxWebSocket.ouverts).toHaveLength(2);
        expect(FauxWebSocket.ouverts[0].readyState).toBe(FauxWebSocket.CLOSED);
        expect(FauxWebSocket.dernier.url).toContain(AUTRE);
        expect(screen.getByText(/^connexion\|\|/)).toBeInTheDocument();
    });

    it('un jeton rafraîchi garde le canal ; une déconnexion le ferme', () => {
        render(arbre());
        connecter();
        act(() => setAuthSession(sessionDeTest({ accessToken: 'nouveau' })));
        expect(FauxWebSocket.ouverts).toHaveLength(1);
        act(() => clearAuthSession('volontaire'));
        expect(FauxWebSocket.dernier.readyState).toBe(FauxWebSocket.CLOSED);
        expect(screen.getByText(/^inactif\|\|/)).toBeInTheDocument();
    });
});

describe('TempsReelProvider : participants', () => {
    it('chaque annonce de participant change la version', () => {
        render(arbre());
        connecter();
        recevoir({
            type: 'participant_ajoute',
            participant: participant('u3'),
        });
        expect(screen.getByText(/\|2$/)).toBeInTheDocument();
        recevoir({ type: 'roles_modifies', participant: participant('u2') });
        expect(screen.getByText(/\|3$/)).toBeInTheDocument();
        recevoir({ type: 'participant_retire', id_utilisateur: 'u2' });
        expect(screen.getByText('en_direct|alice|4')).toBeInTheDocument();
        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it('mes rôles changés par le responsable : une notification', () => {
        render(arbre());
        connecter();
        recevoir({
            type: 'roles_modifies',
            participant: participant('u1', { est_relecteur: true }),
        });
        expect(mocks.toast.mock.calls).toEqual([
            [
                {
                    title: 'temps_reel.roles_modifies.title',
                    description: 'temps_reel.roles_modifies.description',
                },
            ],
        ]);
    });

    it('mes rôles changés par moi, responsable : rien', () => {
        render(arbre());
        connecter();
        recevoir({
            type: 'roles_modifies',
            participant: participant('u1', { est_responsable: true }),
        });
        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it('transmission : seul le nouveau responsable est prévenu', () => {
        render(arbre());
        connecter();
        recevoir({
            type: 'responsable_transmis',
            nouveau_responsable: participant('u2', { est_responsable: true }),
            ancien_responsable: participant('u1'),
        });
        expect(mocks.toast).not.toHaveBeenCalled();
        recevoir({
            type: 'responsable_transmis',
            nouveau_responsable: participant('u1', { est_responsable: true }),
            ancien_responsable: participant('u2'),
        });
        expect(mocks.toast.mock.calls).toEqual([
            [
                {
                    title: 'temps_reel.nouveau_responsable.title',
                    description: 'temps_reel.nouveau_responsable.description',
                },
            ],
        ]);
    });

    it.each([
        [4403, 'acces_retire'],
        [4404, 'projet_introuvable'],
    ])(
        'fermeture %i : retour à « Mes projets » avec le motif',
        (code, motif) => {
            render(arbre());
            connecter();
            act(() => FauxWebSocket.dernier.couper(code));
            expect(
                screen.getByText(`/projets {"accesPerdu":"${motif}"}`)
            ).toBeInTheDocument();
        }
    );
});
