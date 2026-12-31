import React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
    env: { API_URL: '/' },
    chartdb: {
        diagramId: '',
        appliquerOperation: vi.fn(),
        synchroniserSchema: vi.fn(),
        verrouillerSchema: vi.fn(),
        numeroSchema: vi.fn(),
        getTable: vi.fn(),
    },
    listerDiscussions: vi.fn(),
    showSidePanel: vi.fn(),
    selectSidebarSection: vi.fn(),
}));
vi.mock('@/lib/env', () => mocks.env);
vi.mock('@/hooks/use-chartdb', () => ({ useChartDB: () => mocks.chartdb }));
vi.mock('@/hooks/use-layout', () => ({
    useLayout: () => ({
        showSidePanel: mocks.showSidePanel,
        selectSidebarSection: mocks.selectSidebarSection,
    }),
}));
vi.mock('@/lib/api/discussions-api', () => ({
    listerDiscussions: mocks.listerDiscussions,
    ouvrirDiscussion: vi.fn(),
    repondreDiscussion: vi.fn(),
    cloturerDiscussion: vi.fn(),
    rouvrirDiscussion: vi.fn(),
    cleErreurDiscussion: () => 'erreur',
}));

import { HorsCollaboration } from '@/context/collaboration-context/hors-collaboration';
import { TempsReelProvider } from '@/context/temps-reel-context/temps-reel-provider';
import { useDiscussions } from '@/hooks/use-discussions';
import { setAuthSession } from '@/lib/auth/auth-session';
import { discussionServeur } from '@/test/discussions';
import { authOk, FauxWebSocket } from '@/test/faux-websocket';
import { sessionDeTest } from '@/test/session';
import { DiscussionsProvider } from '../discussions-provider';
import { DiscussionsVersionProvider } from '../discussions-version-provider';

const PROJET = '3f2b8c1e-0000-4000-8000-000000000001';
const AUTRE = '3f2b8c1e-0000-4000-8000-000000000002';

let discussions: ReturnType<typeof useDiscussions>;
let rendus = 0;
const Temoin: React.FC = () => {
    discussions = useDiscussions();
    rendus += 1;
    return null;
};
let figees: ReturnType<typeof useDiscussions>;
const TemoinFige: React.FC = () => {
    figees = useDiscussions();
    return null;
};
const arbre = () => (
    <MemoryRouter>
        <DiscussionsProvider>
            <TempsReelProvider>
                <Temoin />
                <HorsCollaboration>
                    <TemoinFige />
                </HorsCollaboration>
            </TempsReelProvider>
        </DiscussionsProvider>
    </MemoryRouter>
);
const ids = () => discussions.etat.lire().discussions.map(({ id }) => id);

beforeEach(() => {
    vi.clearAllMocks();
    mocks.env.API_URL = '/';
    mocks.chartdb.diagramId = PROJET;
    mocks.listerDiscussions.mockResolvedValue([]);
    FauxWebSocket.installer();
    setAuthSession(sessionDeTest());
});
afterEach(() => vi.unstubAllGlobals());

it.each([
    ['mode local', '', PROJET],
    ['diagramme local', '/', 'abc'],
])('%s : inactif, rien n’est demandé', (_cas, url, id) => {
    mocks.env.API_URL = url;
    mocks.chartdb.diagramId = id;
    render(arbre());
    expect(discussions.actif).toBe(false);
    expect(mocks.listerDiscussions).not.toHaveBeenCalled();
});

it('chargées à l’ouverture et à chaque connexion', async () => {
    render(arbre());
    expect(discussions.actif).toBe(true);
    expect(mocks.listerDiscussions).toHaveBeenCalledTimes(1);
    expect(mocks.listerDiscussions.mock.calls[0][0]).toBe(PROJET);
    for (const appels of [2, 3]) {
        await act(async () => {
            FauxWebSocket.dernier.accepter();
            FauxWebSocket.dernier.recevoir(authOk());
        });
        expect(mocks.listerDiscussions).toHaveBeenCalledTimes(appels);
        act(() => window.dispatchEvent(new Event('online')));
    }
});

it('un message du canal ajoute la discussion sans redessiner l’éditeur', async () => {
    render(arbre());
    await act(async () => {
        FauxWebSocket.dernier.accepter();
        FauxWebSocket.dernier.recevoir(authOk());
    });
    const recevoir = (discussion: unknown) =>
        act(() =>
            FauxWebSocket.dernier.recevoir({ type: 'discussion', discussion })
        );
    const avant = rendus;
    recevoir(discussionServeur('d1'));
    recevoir({ id_discussion: 'illisible' });
    expect(ids()).toEqual(['d1']);
    expect(rendus).toBe(avant);
    // Une version figée ne montre pas les discussions du schéma courant.
    expect(figees.actif).toBe(false);
    expect(figees.etat.lire().discussions).toEqual([]);
});

it('autre projet : on repart de zéro', async () => {
    mocks.listerDiscussions.mockResolvedValueOnce([
        { id: 'd1', messages: [], dateOuverture: '2026-12-31' },
    ]);
    const { rerender } = render(arbre());
    await act(async () => {});
    discussions.ecrire('nouvelle:t', 'texte');
    expect(ids()).toEqual(['d1']);
    mocks.chartdb.diagramId = AUTRE;
    rerender(arbre());
    await act(async () => {});
    expect(ids()).toEqual([]);
    expect(discussions.brouillon('nouvelle:t')).toBeUndefined();
    expect(mocks.listerDiscussions.mock.lastCall?.[0]).toBe(AUTRE);
});

it('montrer un élément ouvre le panneau « Discussions »', () => {
    render(arbre());
    act(() => discussions.montrer('t', 'client'));
    expect(mocks.showSidePanel).toHaveBeenCalled();
    expect(mocks.selectSidebarSection).toHaveBeenCalledWith('discussions');
});

it('version consultée : ses discussions, rattachées aux éléments affichés', async () => {
    mocks.listerDiscussions.mockResolvedValue([
        { id: 'd1', idElement: 'serveur', messages: [], dateOuverture: '2026' },
        { id: 'd2', idElement: 'parti', messages: [], dateOuverture: '2025' },
    ]);
    const reveler = vi.fn();
    render(
        <DiscussionsVersionProvider
            idProjet={PROJET}
            idVersion="v"
            idsAffiches={new Map([['serveur', 'affiche']])}
            reveler={reveler}
        >
            <Temoin />
        </DiscussionsVersionProvider>
    );
    await act(async () => {});
    expect(mocks.listerDiscussions).toHaveBeenCalledWith(
        PROJET,
        expect.objectContaining({ idVersion: 'v' })
    );
    expect(
        discussions.etat.lire().discussions.map(({ idElement }) => idElement)
    ).toEqual(['affiche', 'parti']);
    expect(discussions).toMatchObject({ actif: true, peutEcrire: false });
    act(() => discussions.montrer('affiche', 'client'));
    expect(reveler).toHaveBeenCalledTimes(1);
});
