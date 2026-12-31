import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({
    listerDiscussions: vi.fn(),
    ouvrirDiscussion: vi.fn(),
    repondreDiscussion: vi.fn(),
    cloturerDiscussion: vi.fn(),
    rouvrirDiscussion: vi.fn(),
    focusOnTable: vi.fn(),
    chartdb: {} as Record<string, unknown>,
}));
vi.mock('@/lib/api/discussions-api', () => ({
    listerDiscussions: mocks.listerDiscussions,
    ouvrirDiscussion: mocks.ouvrirDiscussion,
    repondreDiscussion: mocks.repondreDiscussion,
    cloturerDiscussion: mocks.cloturerDiscussion,
    rouvrirDiscussion: mocks.rouvrirDiscussion,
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
        <discussionsContext.Provider
            value={{ ...seance, actif: true, peutEcrire: true }}
        >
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
            <discussionsContext.Provider
                value={{ ...seance, actif: true, peutEcrire: true }}
            >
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
            <discussionsContext.Provider
                value={{ ...seance, actif: true, peutEcrire: true }}
            >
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
            <discussionsContext.Provider
                value={{ ...seance, actif: true, peutEcrire: true }}
            >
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

describe('DiscussionsSection : clôturer', () => {
    const cloture = (contenu: string | null) => ({
        statut: 'REGLEE',
        messages: [
            messageServeur('m1', 'Unique ?'),
            messageServeur('m2', contenu, { nature: 'CLOTURE', auteur: 'bob' }),
        ],
    });
    const demander = async () => {
        await rendre([discussion('d1')]);
        await userEvent.click(screen.getByTestId('discussion-toggle'));
        await userEvent.click(screen.getByTestId('discussion-settle'));
        return screen.getByLabelText('form.decision_label');
    };
    const confirmer = () =>
        userEvent.click(
            screen.getByRole('button', { name: 'form.decision_submit' })
        );

    it('la décision est facultative', async () => {
        expect(await demander()).toHaveFocus();
        mocks.cloturerDiscussion.mockResolvedValue(
            discussion('d1', cloture(null))
        );
        await confirmer();
        expect(mocks.cloturerDiscussion.mock.calls).toEqual([
            ['p', 'd1', null],
        ]);
        expect(screen.getByTestId('discussion-status')).toHaveTextContent(
            'status_settled'
        );
        expect(screen.getByRole('log')).toHaveTextContent('settled_by bob');
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
        expect(screen.getByTestId('discussion-toggle')).toHaveFocus();
    });

    it('la décision est mise en avant, fil replié compris', async () => {
        await rendre([discussion('d1', cloture('Oui, unique'))]);
        const carte = cartes()[0];
        expect(carte).toHaveTextContent('Unique ?');
        expect(
            within(carte).getByTestId('discussion-decision').textContent
        ).toBe('decision Oui, unique');
        await userEvent.click(screen.getByTestId('discussion-toggle'));
        expect(screen.getByRole('log')).toHaveTextContent('Oui, unique');
    });

    it('« Annuler » referme sans rien envoyer', async () => {
        await userEvent.type(await demander(), 'a');
        await userEvent.click(
            screen.getByRole('button', { name: 'form.cancel' })
        );
        expect(screen.queryByLabelText('form.decision_label')).toBeNull();
        expect(mocks.cloturerDiscussion).not.toHaveBeenCalled();
    });

    it('réglée par un autre pendant la saisie : la décision écrite reste', async () => {
        const champ = await demander();
        await userEvent.type(champ, 'Ma décision');
        act(() => seance.recevoir(discussion('d1', cloture('La sienne'))));
        expect(champ).toHaveValue('Ma décision');
        expect(champ).toHaveFocus();
        expect(
            screen.getByRole('button', { name: 'form.decision_submit' })
        ).toBeDisabled();
    });

    it('filtre par statut ; un fil déplié ne disparaît pas sous les yeux', async () => {
        await rendre([
            discussion('d1', cloture(null)),
            discussion('d2'),
            discussion('d3'),
        ]);
        expect(cartes()).toHaveLength(3);
        await userEvent.click(
            screen.getByRole('button', { name: 'filter_settled 1' })
        );
        expect(cartes()).toHaveLength(1);
        const enCours = screen.getByRole('button', { name: 'filter_open 2' });
        await userEvent.click(enCours);
        expect(enCours).toHaveAttribute('aria-pressed', 'true');
        expect(cartes()).toHaveLength(2);
        await userEvent.click(screen.getAllByTestId('discussion-toggle')[0]);
        act(() => seance.recevoir(discussion('d2', cloture(null))));
        expect(cartes()).toHaveLength(2);
    });

    it('consultation d’une version : lecture seule', async () => {
        mocks.listerDiscussions.mockResolvedValue([discussion('d1')]);
        seance = creerSeanceDiscussions({ idProjet: 'p', reveler: () => {} });
        render(
            <discussionsContext.Provider
                value={{ ...seance, actif: true, peutEcrire: false }}
            >
                <DiscussionsSection />
            </discussionsContext.Provider>
        );
        await act(() => seance.charger());
        act(() => seance.montrer('t', 'client'));
        await userEvent.click(screen.getByTestId('discussion-toggle'));
        expect(screen.getByText('version_hint')).toBeInTheDocument();
        expect(screen.getByRole('log')).toBeInTheDocument();
        expect(screen.queryByRole('textbox')).toBeNull();
        expect(screen.queryByTestId('discussion-settle')).toBeNull();
        expect(screen.queryByTestId('discussion-new')).toBeNull();
    });
});

describe('DiscussionsSection : rouvrir', () => {
    const REGLEE = [
        messageServeur('m1', 'Unique ?'),
        messageServeur('m2', 'Oui, unique', { nature: 'CLOTURE' }),
    ];
    const reglee = () =>
        discussion('d1', { statut: 'REGLEE', messages: REGLEE });
    const rouverte = (raison: string | null) =>
        discussion('d1', {
            messages: [
                ...REGLEE,
                messageServeur('m3', raison, {
                    nature: 'REOUVERTURE',
                    auteur: 'bob',
                }),
            ],
        });
    const demander = async () => {
        await rendre([reglee()]);
        await userEvent.click(screen.getByTestId('discussion-toggle'));
        await userEvent.click(screen.getByTestId('discussion-reopen'));
        return screen.getByLabelText('form.reason_label');
    };
    const confirmer = () =>
        userEvent.click(
            screen.getByRole('button', { name: 'form.reason_submit' })
        );

    it('avec une raison : la décision reste visible, on peut répondre', async () => {
        const champ = await demander();
        expect(champ).toHaveFocus();
        await userEvent.type(champ, 'Nouveau besoin');
        mocks.rouvrirDiscussion.mockResolvedValue(rouverte('Nouveau besoin'));
        await confirmer();
        expect(mocks.rouvrirDiscussion.mock.calls).toEqual([
            ['p', 'd1', 'Nouveau besoin'],
        ]);
        const fil = screen.getByRole('log');
        expect(fil).toHaveTextContent('decision Oui, unique');
        expect(fil).toHaveTextContent(/reopened_by bob.*reason Nouveau besoin/);
        expect(screen.getByTestId('discussion-status')).toHaveTextContent(
            'status_open'
        );
        expect(screen.getByLabelText('form.reply_label')).toBeInTheDocument();
    });

    it('la raison est facultative', async () => {
        await demander();
        mocks.rouvrirDiscussion.mockResolvedValue(rouverte(null));
        await confirmer();
        expect(mocks.rouvrirDiscussion.mock.calls).toEqual([['p', 'd1', null]]);
        expect(screen.getByRole('log')).not.toHaveTextContent('reason');
    });

    it('une discussion ouverte ne se rouvre pas', async () => {
        await rendre([rouverte(null)]);
        await userEvent.click(screen.getByTestId('discussion-toggle'));
        expect(screen.queryByTestId('discussion-reopen')).toBeNull();
        expect(screen.getByTestId('discussion-settle')).toBeInTheDocument();
    });

    it('rouverte par un autre pendant la saisie : la raison écrite reste', async () => {
        const champ = await demander();
        await userEvent.type(champ, 'Ma raison');
        act(() => seance.recevoir(rouverte('La sienne')));
        expect(champ).toHaveValue('Ma raison');
        expect(champ).toHaveFocus();
        expect(screen.getByTestId('discussion-form-blocked')).toHaveTextContent(
            'already_open'
        );
    });

    it('réglée pendant une réponse, puis rouverte : la réponse peut partir', async () => {
        await rendre([discussion('d1', { messages: REGLEE.slice(0, 1) })]);
        await userEvent.click(screen.getByTestId('discussion-toggle'));
        await userEvent.type(zone(), 'en cours');
        act(() => seance.recevoir(reglee()));
        const envoi = screen.getByRole('button', { name: 'form.reply_submit' });
        expect(envoi).toBeDisabled();
        act(() => seance.recevoir(rouverte(null)));
        expect(zone()).toHaveValue('en cours');
        expect(envoi).toBeEnabled();
    });
});
