import React, { Profiler } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({ readonly: true }));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, valeurs?: object) =>
            [key.split('.').at(-1), ...Object.values(valeurs ?? {})].join(' '),
    }),
}));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({ readonly: mocks.readonly, createTable: vi.fn() }),
}));
vi.mock('@/hooks/use-delete-table', () => ({ useDeleteTable: () => vi.fn() }));
vi.mock('@/hooks/use-breakpoint', () => ({
    useBreakpoint: () => ({ isMd: true }),
}));

import {
    discussionsContext,
    discussionsNeutres,
} from '@/context/discussions-context/discussions-context';
import type { DBTable } from '@/lib/domain/db-table';
import { creerSeanceDiscussions } from '@/lib/discussions/seance-discussions';
import { discussionSchema } from '@/lib/domain/discussion';
import { TableNodeContextMenu } from '@/pages/editor-page/canvas/table-node/table-node-context-menu';
import { discussionServeur } from '@/test/discussions';
import { DiscussionButton, HiddenDiscussionsHint } from '../discussion-button';

const reveler = vi.fn();
let seance: ReturnType<typeof creerSeanceDiscussions>;
const recevoir = (id: string, autres = {}) =>
    act(() =>
        seance.recevoir(discussionSchema.parse(discussionServeur(id, autres)))
    );
const rendre = (enfants: React.ReactNode, actif = true, peutEcrire = true) =>
    render(
        <discussionsContext.Provider
            value={
                actif ? { ...seance, actif, peutEcrire } : discussionsNeutres
            }
        >
            {enfants}
        </discussionsContext.Provider>
    );

beforeEach(() => {
    reveler.mockReset();
    mocks.readonly = true;
    seance = creerSeanceDiscussions({ idProjet: 'p', reveler });
});

describe('DiscussionButton', () => {
    it('mode local : rien', () => {
        const { container } = rendre(
            <>
                <DiscussionButton idElement="t" libelle="client" />
                <HiddenDiscussionsHint idsColonnes={['t']} />
            </>,
            false
        );
        expect(container).toBeEmptyDOMElement();
    });

    it('sans discussion : ouvre la rédaction, sans cliquer la table', async () => {
        const surTable = vi.fn();
        rendre(
            <div onClick={surTable}>
                <DiscussionButton idElement="t" libelle="client" />
            </div>
        );
        await userEvent.click(
            screen.getByRole('button', { name: 'open_on client' })
        );
        expect(seance.vue.lire()).toMatchObject({
            element: { id: 't', libelle: 'client' },
            rediger: true,
        });
        expect(reveler).toHaveBeenCalledTimes(1);
        expect(surTable).not.toHaveBeenCalled();
    });

    it('discussion reçue : l’icône apparaît et mène au fil', async () => {
        rendre(<DiscussionButton idElement="t" libelle="client" />);
        recevoir('d1');
        recevoir('d2');
        const icone = screen.getByTestId('discussion-indicator');
        expect(icone).toHaveAccessibleName('see_on client 2');
        await userEvent.click(icone);
        expect(seance.vue.lire().rediger).toBe(false);
    });

    it('toutes réglées : l’icône change, et mène encore aux fils', async () => {
        rendre(<DiscussionButton idElement="t" libelle="client" />);
        recevoir('d1');
        const icone = screen.getByTestId('discussion-indicator');
        expect(icone).toHaveAttribute('data-status', 'open');
        recevoir('d1', { statut: 'REGLEE' });
        expect(icone).toHaveAttribute('data-status', 'settled');
        expect(icone).toHaveAccessibleName('see_settled_on client 1');
        await userEvent.click(icone);
        expect(seance.vue.lire().rediger).toBe(false);
    });

    it('version figée : seulement les éléments discutés', () => {
        const { container } = rendre(
            <DiscussionButton idElement="t" libelle="client" />,
            true,
            false
        );
        expect(container).toBeEmptyDOMElement();
        recevoir('d1');
        expect(screen.getByTestId('discussion-indicator')).toBeInTheDocument();
    });

    it('un message sur un autre élément ne redessine rien', () => {
        const surRendu = vi.fn();
        rendre(
            <Profiler id="bouton" onRender={surRendu}>
                <DiscussionButton idElement="t" libelle="client" />
            </Profiler>
        );
        surRendu.mockClear();
        recevoir('d1', { id_element: 'autre' });
        expect(surRendu).not.toHaveBeenCalled();
        recevoir('d2');
        expect(surRendu).toHaveBeenCalledTimes(1);
    });

    it('colonnes repliées : leurs discussions sont signalées', () => {
        rendre(<HiddenDiscussionsHint idsColonnes={['c1', 'c2']} />);
        expect(screen.queryByTestId('discussion-hidden-hint')).toBeNull();
        recevoir('d1', { id_element: 'c2' });
        expect(screen.getByText('hidden_columns 1')).toBeInTheDocument();
    });
});

describe('menu de la table sur le canevas', () => {
    const menu = (
        <TableNodeContextMenu
            table={{ id: 't', name: 'client' } as unknown as DBTable}
        >
            <p>table</p>
        </TableNodeContextMenu>
    );
    const entrees = () =>
        screen.queryAllByRole('menuitem').map((entree) => entree.textContent);

    it('lecture seule : seulement ouvrir une discussion', async () => {
        rendre(menu);
        fireEvent.contextMenu(screen.getByText('table'));
        expect(entrees()).toEqual(['open_on_element']);
        await userEvent.click(screen.getByRole('menuitem'));
        await waitFor(() =>
            expect(seance.vue.lire()).toMatchObject({
                element: { id: 't' },
                rediger: true,
            })
        );
    });

    it('lecture seule hors serveur : pas de menu', () => {
        rendre(menu, false);
        fireEvent.contextMenu(screen.getByText('table'));
        expect(entrees()).toEqual([]);
    });

    it('hors serveur : le menu d’origine', () => {
        mocks.readonly = false;
        rendre(menu, false);
        fireEvent.contextMenu(screen.getByText('table'));
        expect(entrees()).toEqual([
            'edit_table',
            'duplicate_table',
            'add_relationship',
            'delete_table',
        ]);
    });
});
