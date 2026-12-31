import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({
    listerDiscussions: vi.fn(),
    ouvrirDiscussion: vi.fn(),
    repondreDiscussion: vi.fn(),
    focusOnTable: vi.fn(),
    chartdb: {} as Record<string, unknown>,
}));
vi.mock('@/lib/api/discussions-api', () => ({
    listerDiscussions: mocks.listerDiscussions,
    ouvrirDiscussion: mocks.ouvrirDiscussion,
    repondreDiscussion: mocks.repondreDiscussion,
    cleErreurDiscussion: () => 'erreur',
}));
vi.mock('@/hooks/use-chartdb', () => ({ useChartDB: () => mocks.chartdb }));
vi.mock('@/hooks/use-focus-on', () => ({
    useFocusOn: () => ({ focusOnTable: mocks.focusOnTable }),
}));
vi.mock('@/components/empty-state/empty-state', () => ({
    EmptyState: ({ title }: { title: string }) => <p>{title}</p>,
}));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        i18n: { language: 'fr' },
        t: (key: string, valeurs?: object) =>
            [
                key.replace('discussions_panel.', ''),
                ...Object.values(valeurs ?? {}),
            ].join(' '),
    }),
}));

import { discussionsContext } from '@/context/discussions-context/discussions-context';
import { creerSeanceDiscussions } from '@/lib/discussions/seance-discussions';
import { discussionSchema } from '@/lib/domain/discussion';
import { discussionServeur, messageServeur } from '@/test/discussions';
import { DiscussionsSection } from '../discussions-section';

const discussion = (...args: Parameters<typeof discussionServeur>) =>
    discussionSchema.parse(discussionServeur(...args));
const TABLES = [
    { id: 't', name: 'client', fields: [{ id: 'c', name: 'email' }] },
    { id: 'u', name: 'facture', fields: [] },
];

let seance: ReturnType<typeof creerSeanceDiscussions>;
const rendre = async (
    discussions: ReturnType<typeof discussion>[] | Error = []
) => {
    if (discussions instanceof Error) {
        mocks.listerDiscussions.mockRejectedValue(discussions);
    } else {
        mocks.listerDiscussions.mockResolvedValue(discussions);
    }
    seance = creerSeanceDiscussions({ idProjet: 'p', reveler: () => {} });
    const rendu = render(
        <discussionsContext.Provider value={{ ...seance, actif: true }}>
            <DiscussionsSection />
        </discussionsContext.Provider>
    );
    await act(() => seance.charger());
    return rendu;
};
const cartes = () => screen.queryAllByTestId('discussion-card');
const zone = () => screen.getByRole('textbox');

beforeEach(() => {
    vi.resetAllMocks();
    mocks.chartdb = { tables: TABLES, schemaEnPause: false };
});

describe('DiscussionsSection : liste', () => {
    it('chargement, puis aucune discussion', async () => {
        mocks.listerDiscussions.mockReturnValue(new Promise(() => {}));
        seance = creerSeanceDiscussions({ idProjet: 'p', reveler: () => {} });
        render(
            <discussionsContext.Provider value={{ ...seance, actif: true }}>
                <DiscussionsSection />
            </discussionsContext.Provider>
        );
        act(() => void seance.charger());
        expect(screen.getByRole('status')).toHaveTextContent('loading');
        mocks.listerDiscussions.mockResolvedValue([]);
        await act(() => seance.charger());
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        expect(screen.getByText('empty')).toBeInTheDocument();
    });

    it('échec du chargement : dit, et « réessayer » relit', async () => {
        await rendre(new Error('x'));
        expect(screen.getByRole('alert')).toHaveTextContent('erreur');
        expect(screen.queryByText('empty')).not.toBeInTheDocument();
        mocks.listerDiscussions.mockResolvedValue([discussion()]);
        await userEvent.click(screen.getByRole('button', { name: 'retry' }));
        expect(cartes()).toHaveLength(1);
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('déplier montre les messages, en texte brut', async () => {
        const html = '<img src=x onerror="alert(1)"> **gras**';
        const { container } = await rendre([
            discussion('d1', {
                messages: [
                    messageServeur('m1', html),
                    messageServeur('m2', 'suite', { auteur: 'bob' }),
                ],
            }),
        ]);
        const bouton = screen.getByTestId('discussion-toggle');
        expect(bouton).toHaveAttribute('aria-expanded', 'false');
        await userEvent.click(bouton);
        expect(bouton).toHaveAttribute('aria-expanded', 'true');
        const messages = within(screen.getByRole('log')).getAllByTestId(
            'discussion-message'
        );
        expect(messages[0]).toHaveTextContent(html);
        expect(messages[1]).toHaveTextContent(/^bob.*suite$/);
        expect(container.querySelector('img')).toBeNull();
    });

    it('nom actuel de l’élément ; un clic centre la vue sur sa table', async () => {
        await rendre([
            discussion('d1', {
                id_element: 'c',
                element: {
                    nature: 'COLONNE',
                    nom: 'ancien',
                    nom_table: 'client',
                    supprime: false,
                },
            }),
        ]);
        await userEvent.click(
            screen.getByRole('button', { name: 'go_to_element client.email' })
        );
        expect(mocks.focusOnTable.mock.calls).toEqual([['t']]);
    });

    it('élément supprimé : la discussion reste, signalée', async () => {
        await rendre([discussion('d1', { id_element: 'parti' })]);
        expect(cartes()[0]).toHaveTextContent('client');
        expect(
            screen.getByTestId('discussion-element-deleted')
        ).toBeInTheDocument();
        expect(screen.queryByTestId('discussion-locate')).toBeNull();
    });

    it('schéma en pause : un élément absent n’est pas dit supprimé', async () => {
        mocks.chartdb = { tables: [], schemaEnPause: true };
        await rendre([discussion('d1')]);
        expect(screen.queryByTestId('discussion-element-deleted')).toBeNull();
    });

    it('d’un seul élément, puis toutes', async () => {
        await rendre([discussion('d1'), discussion('d2', { id_element: 'u' })]);
        act(() => seance.montrer('t', 'client'));
        expect(cartes()).toHaveLength(1);
        expect(
            screen.getByRole('heading', { name: 'title_element client' })
        ).toHaveFocus();
        await userEvent.click(screen.getByTestId('discussions-show-all'));
        expect(cartes()).toHaveLength(2);
    });
});

describe('DiscussionsSection : ouvrir une discussion', () => {
    const rediger = async () => {
        const rendu = await rendre();
        act(() => seance.montrer('t', 'client', { rediger: true }));
        return rendu;
    };

    it('envoie le message, puis montre la discussion', async () => {
        await rediger();
        expect(zone()).toHaveFocus();
        expect(zone()).toHaveAccessibleName('form.new_label');
        const bouton = screen.getByRole('button', { name: 'form.new_submit' });
        expect(bouton).toBeDisabled();
        await userEvent.type(zone(), 'Pourquoi ?');
        mocks.ouvrirDiscussion.mockResolvedValue(
            discussion('d1', { messages: [messageServeur('m', 'Pourquoi ?')] })
        );
        await userEvent.click(bouton);
        expect(mocks.ouvrirDiscussion.mock.calls).toEqual([
            ['p', 't', 'Pourquoi ?'],
        ]);
        expect(
            screen.queryByLabelText('form.new_label')
        ).not.toBeInTheDocument();
        expect(screen.getByRole('log')).toHaveTextContent('Pourquoi ?');
        expect(screen.getByTestId('discussion-toggle')).toHaveFocus();
    });

    it('Ctrl+Entrée envoie ; Entrée seule passe à la ligne', async () => {
        await rediger();
        mocks.ouvrirDiscussion.mockResolvedValue(discussion());
        await userEvent.type(zone(), 'a{Enter}b');
        expect(mocks.ouvrirDiscussion).not.toHaveBeenCalled();
        await userEvent.type(zone(), '{Control>}{Enter}{/Control}');
        expect(mocks.ouvrirDiscussion.mock.calls).toEqual([['p', 't', 'a\nb']]);
    });

    it('échec : dit, saisie gardée', async () => {
        await rediger();
        mocks.ouvrirDiscussion.mockRejectedValue(new Error('x'));
        await userEvent.type(zone(), 'Pourquoi ?');
        await userEvent.click(
            screen.getByRole('button', { name: 'form.new_submit' })
        );
        expect(screen.getByRole('alert')).toHaveTextContent('erreur');
        expect(zone()).toHaveValue('Pourquoi ?');
        expect(zone()).toHaveFocus();
    });

    it('message reçu ou changement d’onglet : la saisie reste', async () => {
        const { unmount } = await rediger();
        await userEvent.type(zone(), 'en cours');
        act(() => seance.recevoir(discussion('d1')));
        expect(zone()).toHaveValue('en cours');
        expect(zone()).toHaveFocus();
        unmount();
        render(
            <discussionsContext.Provider value={{ ...seance, actif: true }}>
                <DiscussionsSection />
            </discussionsContext.Provider>
        );
        expect(zone()).toHaveValue('en cours');
    });

    it('table supprimée pendant la saisie : texte gardé, envoi impossible', async () => {
        const { rerender } = await rediger();
        await userEvent.type(zone(), 'en cours');
        mocks.chartdb = { tables: [], schemaEnPause: false };
        rerender(
            <discussionsContext.Provider value={{ ...seance, actif: true }}>
                <DiscussionsSection />
            </discussionsContext.Provider>
        );
        expect(zone()).toHaveValue('en cours');
        expect(
            screen.getByTestId('discussion-form-blocked')
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: 'form.new_submit' })
        ).toBeDisabled();
    });

    it('« Annuler » ferme et efface', async () => {
        await rediger();
        await userEvent.type(zone(), 'a');
        await userEvent.click(
            screen.getByRole('button', { name: 'form.cancel' })
        );
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
        await userEvent.click(screen.getByTestId('discussion-new'));
        expect(zone()).toHaveValue('');
    });

    it('trop long : compté, envoi impossible', async () => {
        await rediger();
        act(() => seance.ecrire('nouvelle:t', 'é'.repeat(2001)));
        expect(screen.getByText('form.counter 2001 2000')).toBeInTheDocument();
        expect(zone()).toBeInvalid();
        expect(
            screen.getByRole('button', { name: 'form.new_submit' })
        ).toBeDisabled();
    });
});

describe('DiscussionsSection : répondre', () => {
    const deplier = async (autres = {}) => {
        await rendre([discussion('d1', autres)]);
        await userEvent.click(screen.getByTestId('discussion-toggle'));
    };
    const deux = {
        messages: [messageServeur('m1'), messageServeur('m2', 'Oui')],
    };

    it('la réponse suit le fil ; le champ est prêt pour la suivante', async () => {
        await deplier();
        mocks.repondreDiscussion.mockResolvedValue(discussion('d1', deux));
        await userEvent.type(zone(), 'Oui');
        await userEvent.click(
            screen.getByRole('button', { name: 'form.reply_submit' })
        );
        expect(mocks.repondreDiscussion.mock.calls).toEqual([
            ['p', 'd1', 'Oui'],
        ]);
        expect(screen.getAllByTestId('discussion-message')).toHaveLength(2);
        expect(zone()).toHaveValue('');
        expect(zone()).toHaveFocus();
    });

    it('réponse d’un autre pendant la saisie : rien n’est perdu', async () => {
        await deplier();
        await userEvent.type(zone(), 'en cours');
        act(() => seance.recevoir(discussion('d1', deux)));
        expect(screen.getAllByTestId('discussion-message')).toHaveLength(2);
        expect(zone()).toHaveValue('en cours');
        expect(zone()).toHaveFocus();
    });

    it('réglée pendant la saisie : texte gardé, envoi impossible', async () => {
        await deplier();
        await userEvent.type(zone(), 'en cours');
        act(() =>
            seance.recevoir(discussion('d1', { ...deux, statut: 'REGLEE' }))
        );
        expect(zone()).toHaveValue('en cours');
        expect(screen.getByTestId('discussion-form-blocked')).toHaveTextContent(
            'settled_reply'
        );
        expect(
            screen.getByRole('button', { name: 'form.reply_submit' })
        ).toBeDisabled();
    });

    it('réglée : on ne répond pas', async () => {
        await deplier({ statut: 'REGLEE' });
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
        expect(screen.getByText('settled_reply')).toBeInTheDocument();
    });

    it('élément supprimé : on peut encore répondre (RG-25)', async () => {
        await deplier({ id_element: 'parti' });
        await userEvent.type(zone(), 'Oui');
        expect(
            screen.getByRole('button', { name: 'form.reply_submit' })
        ).toBeEnabled();
    });
});
