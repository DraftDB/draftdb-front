import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
    env: { API_URL: '/' },
    diagramId: '',
    toast: vi.fn(),
    appliquerOperation: vi.fn(),
    synchroniserSchema: vi.fn(),
}));
vi.mock('@/lib/env', () => mocks.env);
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({
        diagramId: mocks.diagramId,
        appliquerOperation: mocks.appliquerOperation,
        synchroniserSchema: mocks.synchroniserSchema,
        getTable: (id: string) => (id === 't' ? { name: 'client' } : null),
    }),
}));
vi.mock('@/components/toast/use-toast', () => ({ toast: mocks.toast }));
vi.mock('react-i18next', () => {
    // Nouvelle fonction à chaque rendu, comme après un changement de langue.
    return {
        useTranslation: () => ({
            t: (key: string, valeurs?: object) =>
                valeurs ? `${key} ${JSON.stringify(valeurs)}` : key,
        }),
    };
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
const arbre = (url = '/') => (
    <MemoryRouter initialEntries={[url]}>
        <Routes>
            {['/', '/diagrams/:diagramId'].map((path) => (
                <Route
                    key={path}
                    path={path}
                    element={
                        <TempsReelProvider>
                            <Temoin />
                        </TempsReelProvider>
                    }
                />
            ))}
            <Route path="*" element={<Destination />} />
        </Routes>
    </MemoryRouter>
);

const recevoir = (message: unknown) =>
    act(() => FauxWebSocket.dernier.recevoir(message));
const connecter = (mesRoles = {}) => {
    act(() => FauxWebSocket.dernier.accepter());
    recevoir(
        authOk([
            connecteServeur('c1', 'u1', 'alice', mesRoles),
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
    mocks.appliquerOperation.mockReturnValue(true);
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

    it('autre projet demandé dans l’URL, pas encore chargé : canal fermé', () => {
        render(arbre(`/diagrams/${AUTRE}`));
        expect(FauxWebSocket.ouverts).toHaveLength(0);
        expect(screen.getByText('inactif||0')).toBeInTheDocument();
    });

    it('projet de l’URL chargé : canal ouvert', () => {
        render(arbre(`/diagrams/${PROJET}`));
        expect(FauxWebSocket.ouverts).toHaveLength(1);
    });

    it('un nouveau rendu ou un changement de langue garde le canal', () => {
        const { rerender } = render(arbre());
        rerender(arbre());
        expect(FauxWebSocket.ouverts).toHaveLength(1);
    });

    it('StrictMode : un seul canal reste ouvert', () => {
        render(<React.StrictMode>{arbre()}</React.StrictMode>);
        expect(
            FauxWebSocket.ouverts.filter(
                ({ readyState }) => readyState !== FauxWebSocket.CLOSED
            )
        ).toHaveLength(1);
        connecter();
        expect(screen.getByText('en_direct|alice,zoe|1')).toBeInTheDocument();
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
        connecter({ est_responsable: true });
        recevoir({
            type: 'roles_modifies',
            participant: participant('u1', {
                est_responsable: true,
                est_relecteur: true,
            }),
        });
        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it.each([
        ['rôles', {}, { est_relecteur: true }, ['roles_modifies']],
        ['responsable', {}, { est_responsable: true }, ['nouveau_responsable']],
        ['aucun', {}, {}, []],
        ['transmis par moi', { est_responsable: true }, {}, []],
    ])(
        'droits changés pendant une coupure (%s) : dit au retour',
        (_cas, avant, apres, attendus) => {
            render(arbre());
            connecter(avant);
            expect(mocks.toast).not.toHaveBeenCalled();
            act(() => window.dispatchEvent(new Event('online')));
            connecter(apres);
            expect(mocks.toast.mock.calls.map(([{ title }]) => title)).toEqual(
                attendus.map((cas) => `temps_reel.${cas}.title`)
            );
        }
    );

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

describe('TempsReelProvider : schéma', () => {
    const operation = (autres: Record<string, unknown>) => ({
        type: 'operation_appliquee',
        numero_sequence: 7,
        cible: 'table',
        action: 'suppression',
        id_entite: 't',
        id_auteur: 'u2',
        recharger: false,
        apres: null,
        ...autres,
    });

    it('donne à l’éditeur le numéro du serveur et chaque opération', () => {
        render(arbre());
        act(() => FauxWebSocket.dernier.accepter());
        recevoir({ ...authOk(), numero_sequence: 6 });
        expect(mocks.synchroniserSchema).toHaveBeenCalledWith(6);
        recevoir(operation({}));
        expect(mocks.appliquerOperation).toHaveBeenCalledWith(PROJET, {
            numero: 7,
            cible: 'table',
            action: 'suppression',
            idEntite: 't',
            idAuteur: 'u2',
            recharger: false,
            apres: null,
        });
        // La liste des participants n'est pas à relire.
        expect(screen.getByText('en_direct|alice|1')).toBeInTheDocument();
    });

    it.each([
        [
            'table supprimée par un autre',
            {},
            'temps_reel.table_supprimee.title {"table":"client"}',
            'temps_reel.table_supprimee.description {"login":"zoe"}',
        ],
        [
            'import par un autre',
            { cible: 'projet', action: 'import', id_entite: null },
            'temps_reel.schema_importe.title',
            'temps_reel.schema_importe.description {"login":"zoe"}',
        ],
        [
            'auteur déjà parti',
            { id_auteur: 'u9' },
            'temps_reel.table_supprimee.title {"table":"client"}',
            'temps_reel.table_supprimee.description_anonyme',
        ],
    ])('message : %s', (_cas, autres, title, description) => {
        render(arbre());
        connecter();
        recevoir(operation(autres));
        expect(mocks.toast).toHaveBeenCalledTimes(1);
        expect(mocks.toast).toHaveBeenCalledWith({ title, description });
    });

    it.each([
        ['soi-même', { id_auteur: 'u1' }],
        ['un simple renommage', { action: 'modification', apres: {} }],
        ['une relation', { cible: 'relation' }],
        ['une table inconnue ici', { id_entite: 'x' }],
    ])('aucun message pour %s', (_cas, autres) => {
        render(arbre());
        connecter();
        recevoir(operation(autres));
        expect(mocks.appliquerOperation).toHaveBeenCalledTimes(1);
        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it('schéma en pause : aucun message', () => {
        mocks.appliquerOperation.mockReturnValue(false);
        render(arbre());
        connecter();
        recevoir(operation({}));
        expect(mocks.toast).not.toHaveBeenCalled();
    });
});
