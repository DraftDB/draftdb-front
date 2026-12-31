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
    schemaEnPause: false,
    verrouillerSchema: vi.fn(),
    numeroSchema: () => 42,
}));
vi.mock('@/lib/env', () => mocks.env);
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({
        diagramId: mocks.diagramId,
        appliquerOperation: mocks.appliquerOperation,
        synchroniserSchema: mocks.synchroniserSchema,
        schemaEnPause: mocks.schemaEnPause,
        verrouillerSchema: mocks.verrouillerSchema,
        numeroSchema: mocks.numeroSchema,
        getTable: (id: string) => (id === 't' ? { name: 'client' } : null),
    }),
}));
vi.mock('@/components/toast/use-toast', () => ({ toast: mocks.toast }));
vi.mock('react-i18next', () => {
    // Nouvelle fonction à chaque rendu, comme après un changement de langue.
    return {
        useTranslation: () => ({
            i18n: { language: 'fr' },
            t: (key: string, valeurs?: object) =>
                valeurs ? `${key} ${JSON.stringify(valeurs)}` : key,
        }),
    };
});

import { useCollaboration } from '@/hooks/use-collaboration';
import { useTempsReel } from '@/hooks/use-temps-reel';
import { clearAuthSession, setAuthSession } from '@/lib/auth/auth-session';
import { authOk, connecteServeur, FauxWebSocket } from '@/test/faux-websocket';
import { sessionDeTest } from '@/test/session';
import { versionServeur } from '@/test/version-fixtures';
import { TempsReelProvider } from '../temps-reel-provider';

const PROJET = '3f2b8c1e-0000-4000-8000-000000000001';
const AUTRE = '3f2b8c1e-0000-4000-8000-000000000002';

const Temoin: React.FC = () => {
    const { etat, personnes, versionParticipants } = useTempsReel();
    const logins = personnes.map(({ login }) => login).join(',');
    return <p>{`${etat}|${logins}|${versionParticipants}`}</p>;
};
let collaboration: ReturnType<typeof useCollaboration>;
let rendus = 0;
const TemoinGestes: React.FC = () => {
    collaboration = useCollaboration();
    rendus += 1;
    return null;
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
                            <TemoinGestes />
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
    mocks.schemaEnPause = false;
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

describe('TempsReelProvider : versions (CU 3.4)', () => {
    const TemoinVersions: React.FC = () => (
        <p>révision {useTempsReel().revisionVersions}</p>
    );
    const soumise = (id_soumetteur = 'u2') => ({
        type: 'version',
        version: versionServeur({
            statut: 'EN_ATTENTE',
            id_soumetteur,
            soumetteur: 'zoe',
        }),
    });
    const titres = () => mocks.toast.mock.calls.map(([{ title }]) => title);

    it('chaque annonce demande une relecture, sans toucher aux participants', () => {
        render(
            <MemoryRouter>
                <TempsReelProvider>
                    <Temoin />
                    <TemoinVersions />
                </TempsReelProvider>
            </MemoryRouter>
        );
        connecter();
        expect(screen.getByText('révision 1')).toBeInTheDocument();
        recevoir(soumise());
        expect(screen.getByText('révision 2')).toBeInTheDocument();
        expect(screen.getByText('en_direct|alice,zoe|1')).toBeInTheDocument();
    });

    it('un relecteur est prévenu, avec le nom de la version', () => {
        render(arbre());
        connecter({ est_relecteur: true });
        recevoir(soumise());
        expect(titres()).toEqual([
            'version_workflow.request_toast.title {"login":"zoe"}',
        ]);
        expect(mocks.toast.mock.calls[0][0].description).toContain(
            'Livraison 1'
        );
    });

    it.each([
        ['un non-relecteur', {}, 'u2'],
        ['le soumetteur, aussi relecteur', { est_relecteur: true }, 'u1'],
    ])("%s n'est pas prévenu", (_cas, roles, soumetteur) => {
        render(arbre());
        connecter(roles);
        recevoir(soumise(soumetteur));
        expect(mocks.toast).not.toHaveBeenCalled();
    });
});

describe('TempsReelProvider : décisions (CU 3.5)', () => {
    const decidee = (id_relecteur: string) => ({
        type: 'version',
        version: versionServeur({
            statut: 'REFUSEE',
            decision: {
                verdict: 'REFUSEE',
                motif: 'x',
                date_decision: '2026-12-31T11:00:00Z',
                id_relecteur,
                relecteur: 'zoe',
            },
        }),
    });

    it.each([
        ['un concepteur est prévenu', {}, 'u2', 1],
        [
            'le responsable aussi',
            { est_concepteur: false, est_responsable: true },
            'u2',
            1,
        ],
        ['pas un simple relecteur', { est_concepteur: false }, 'u2', 0],
        ["pas l'auteur de la décision", {}, 'u1', 0],
    ])('%s', (_cas, roles, relecteur, nombre) => {
        render(arbre());
        connecter(roles);
        recevoir(decidee(relecteur));
        expect(mocks.toast).toHaveBeenCalledTimes(nombre);
        if (nombre > 0) {
            expect(mocks.toast.mock.calls[0][0].title).toBe(
                'version_workflow.decision_toast.REFUSEE {"login":"zoe"}'
            );
        }
    });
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

describe('TempsReelProvider : gestes, curseurs et sélections', () => {
    const ZOE = { id_connexion: 'c2', id_utilisateur: 'u2' };
    const tables = [{ id: 't', x: 1, y: 2 }];
    const envoyes = () => FauxWebSocket.dernier.envoyes.slice(1);

    it('ceux des autres arrivent sans redessiner l’éditeur, et partent avec eux', () => {
        render(arbre());
        connecter();
        const avant = rendus;
        recevoir({ type: 'deplacement', ...ZOE, numero_sequence: 3, tables });
        recevoir({ type: 'curseur', ...ZOE, x: 5, y: 6 });
        recevoir({ type: 'presence', ...ZOE, id_element: 't' });
        const { gestes, curseurs, selections } = collaboration;
        expect(gestes.lire().get('t')).toMatchObject({ x: 1, numero: 3 });
        expect(curseurs.lire()).toHaveLength(1);
        expect(selections.lire().get('t')).toEqual(['u2']);
        expect(rendus).toBe(avant);

        recevoir({ type: 'connexion_fermee', id_connexion: 'c2' });
        expect(gestes.lire().size).toBe(0);
        expect(curseurs.lire()).toEqual([]);
        expect(selections.lire().size).toBe(0);
    });

    it('coupure : plus aucun geste ni curseur affiché', () => {
        render(arbre());
        connecter();
        recevoir({ type: 'curseur', ...ZOE, x: 5, y: 6 });
        act(() => FauxWebSocket.dernier.couper());
        expect(collaboration.curseurs.lire()).toEqual([]);
    });

    it('les miens partent ; seul en ligne, la sélection seulement', () => {
        vi.useFakeTimers();
        render(arbre());
        // Le canevas l'annonce avant la connexion.
        collaboration.selectionner('t');
        act(() => FauxWebSocket.dernier.accepter());
        recevoir(authOk([connecteServeur('c1', 'u1', 'alice')]));
        collaboration.deplacer(tables);
        collaboration.pointer({ x: 1, y: 1 });
        vi.advanceTimersByTime(200);
        expect(envoyes()).toEqual([{ type: 'presence', id_element: 't' }]);

        recevoir({
            type: 'connexion_ouverte',
            connexion: connecteServeur('c2', 'u2', 'zoe'),
        });
        collaboration.deplacer(tables);
        vi.advanceTimersByTime(200);
        expect(envoyes()[1]).toEqual({
            type: 'deplacement',
            numero_sequence: 42,
            tables,
        });
        vi.useRealTimers();
    });

    it('déplacement interdit aux relecteurs seuls, sauf schéma en pause', () => {
        const { rerender } = render(arbre());
        expect(collaboration.deplacementInterdit).toBe(false);
        connecter({ est_concepteur: false, est_relecteur: true });
        expect(collaboration.deplacementInterdit).toBe(true);
        recevoir({
            type: 'roles_modifies',
            participant: participant('u1', { est_relecteur: true }),
        });
        expect(collaboration.deplacementInterdit).toBe(false);
        recevoir({
            type: 'roles_modifies',
            participant: participant('u1', { est_concepteur: false }),
        });
        expect(collaboration.deplacementInterdit).toBe(true);
        mocks.schemaEnPause = true;
        rerender(arbre());
        expect(collaboration.deplacementInterdit).toBe(false);
    });
});

describe('TempsReelProvider : prise de main', () => {
    const LIBRE = { detenteur: null, demandes: [] };
    const chez = (id_utilisateur: string, login: string) => ({
        detenteur: { id_utilisateur, login },
        demandes: [],
    });
    const demandeDeZoe = {
        detenteur: null,
        demandes: [{ id_utilisateur: 'u2', login: 'zoe', id_prise: 'd1' }],
    };
    const ouvrir = (main: object | undefined, mesRoles = {}) => {
        act(() => FauxWebSocket.dernier.accepter());
        recevoir({
            ...authOk([
                connecteServeur('c1', 'u1', 'alice', mesRoles),
                connecteServeur('c2', 'u2', 'zoe'),
            ]),
            main,
        });
    };
    const titres = () => mocks.toast.mock.calls.map(([{ title }]) => title);

    it('un autre a la main : verrouillé, sans déplacement, jusqu’à la fin', () => {
        const { unmount } = render(arbre());
        ouvrir(LIBRE);
        expect(mocks.verrouillerSchema).toHaveBeenLastCalledWith(false);
        expect(collaboration.deplacementInterdit).toBe(false);
        recevoir({ type: 'main_modifiee', main: chez('u2', 'zoe') });
        expect(mocks.verrouillerSchema).toHaveBeenLastCalledWith(true);
        expect(collaboration.deplacementInterdit).toBe(true);
        // Une coupure ne rend pas la main.
        act(() => FauxWebSocket.dernier.couper());
        expect(mocks.verrouillerSchema).toHaveBeenLastCalledWith(true);
        unmount();
        expect(mocks.verrouillerSchema).toHaveBeenLastCalledWith(false);
    });

    it('main libérée pendant une coupure : déverrouillé au retour', () => {
        render(arbre());
        ouvrir(chez('u2', 'zoe'));
        act(() => window.dispatchEvent(new Event('online')));
        ouvrir(LIBRE);
        expect(mocks.verrouillerSchema).toHaveBeenLastCalledWith(false);
    });

    it('serveur sans prise de main : rien n’est verrouillé', () => {
        render(arbre());
        ouvrir(undefined);
        expect(mocks.verrouillerSchema).not.toHaveBeenCalledWith(true);
        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it('obtenue, puis retirée', () => {
        render(arbre());
        ouvrir(LIBRE);
        recevoir({ type: 'main_modifiee', main: chez('u1', 'alice') });
        expect(mocks.verrouillerSchema).toHaveBeenLastCalledWith(false);
        recevoir({
            type: 'main_liberee',
            id_utilisateur: 'u1',
            motif: 'RETIREE',
        });
        recevoir({ type: 'main_modifiee', main: LIBRE });
        expect(titres()).toEqual([
            'prise_de_main.obtenue.title',
            'prise_de_main.perdue.title',
        ]);
    });

    it.each([
        ['rendue par moi', 'u1', 'RENDUE', {}],
        ['celle d’un autre', 'u2', 'RETIREE', {}],
        [
            'donnée par moi, responsable',
            'u1',
            'RETIREE',
            { est_responsable: true },
        ],
    ])('%s : pas d’annonce de perte', (_cas, id_utilisateur, motif, roles) => {
        render(arbre());
        ouvrir(LIBRE, roles);
        recevoir({ type: 'main_liberee', id_utilisateur, motif });
        expect(mocks.toast).not.toHaveBeenCalled();
    });

    it('main perdue pendant une coupure : dit au retour', () => {
        render(arbre());
        ouvrir(chez('u1', 'alice'));
        act(() => window.dispatchEvent(new Event('online')));
        ouvrir(LIBRE);
        expect(titres()).toEqual(['prise_de_main.perdue.title']);
    });

    it('demande : seul le responsable est prévenu', () => {
        render(arbre());
        ouvrir(LIBRE, { est_responsable: true });
        recevoir({ type: 'main_modifiee', main: demandeDeZoe });
        expect(titres()).toEqual([
            'prise_de_main.demande.title {"login":"zoe"}',
        ]);
        // La liste des participants n'est pas à relire.
        expect(screen.getByText(/\|1$/)).toBeInTheDocument();
    });

    it('refus : seul le demandeur est prévenu', () => {
        render(arbre());
        ouvrir(LIBRE);
        recevoir({ type: 'main_refusee', id_utilisateur: 'u2' });
        expect(mocks.toast).not.toHaveBeenCalled();
        recevoir({ type: 'main_refusee', id_utilisateur: 'u1' });
        expect(titres()).toEqual(['prise_de_main.refusee.title']);
    });
});
