import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@/hooks/use-auth', () => ({
    useAuth: () => ({ compte: { id: 'u1', login: 'alice' } }),
}));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, valeurs?: Record<string, unknown>) =>
            valeurs ? `${key} [${Object.values(valeurs).join(' | ')}]` : key,
    }),
}));

import { tempsReelContext } from '@/context/temps-reel-context/temps-reel-context';
import type { TempsReelContext } from '@/context/temps-reel-context/temps-reel-context';
import { chartDBContext } from '@/context/chartdb-context/chartdb-context';
import type { ChartDBContext } from '@/context/chartdb-context/chartdb-context';
import { PersonnesEnLigne } from '../personnes-en-ligne';

const personne = (id: string, login: string, estResponsable = false) => ({
    id,
    login,
    estConcepteur: true,
    estRelecteur: false,
    estResponsable,
});
const ALICE = personne('u1', 'alice', true);
const ZOE = personne('u2', 'zoe');

const rendre = (
    etat: TempsReelContext['etat'],
    personnes: TempsReelContext['personnes']
) =>
    render(
        <tempsReelContext.Provider
            value={{
                etat,
                personnes,
                versionParticipants: 0,
                revisionVersions: 0,
                main: null,
            }}
        >
            <PersonnesEnLigne />
        </tempsReelContext.Provider>
    );

describe('PersonnesEnLigne', () => {
    it('sans canal : rien', () => {
        const { container } = rendre('inactif', []);
        expect(container).toBeEmptyDOMElement();
    });

    it('une pastille par personne ; le nom du bouton dit qui et l’état', () => {
        rendre('en_direct', [ALICE, ZOE]);
        const bouton = screen.getByRole('button', {
            name: 'temps_reel.bouton [alice, zoe | temps_reel.etats.en_direct]',
        });
        expect(bouton).toHaveTextContent(/AL.*ZO/);
        expect(bouton).not.toHaveTextContent('+');
    });

    it('au-delà de trois, le reste est compté', () => {
        rendre('en_direct', [
            ALICE,
            ZOE,
            personne('u3', 'bob'),
            personne('u4', 'chloe'),
            personne('u5', 'dan'),
        ]);
        const bouton = screen.getByRole('button');
        expect(bouton).toHaveTextContent('+2');
        expect(bouton).not.toHaveTextContent('CH');
    });

    it('au clic : noms, « (vous) » et rôles', async () => {
        rendre('en_direct', [ALICE, ZOE]);
        await userEvent.click(screen.getByRole('button'));
        const lignes = within(screen.getByRole('dialog')).getAllByRole(
            'listitem'
        );
        expect(lignes).toHaveLength(2);
        expect(lignes[0]).toHaveTextContent('alice participants_dialog.vous');
        expect(lignes[0]).toHaveTextContent('projets_page.roles.responsable');
        expect(lignes[1]).toHaveTextContent('zoe');
        expect(lignes[1]).not.toHaveTextContent('participants_dialog.vous');
        expect(
            screen.queryByText('temps_reel.interrompu')
        ).not.toBeInTheDocument();
    });

    it('connexion coupée : la liste prévient qu’elle peut être ancienne', async () => {
        rendre('reconnexion', [ALICE]);
        await userEvent.click(screen.getByRole('button'));
        expect(screen.getByText('temps_reel.interrompu')).toBeInTheDocument();
    });

    it('avant la première connexion : l’état seul, sans parler de coupure', async () => {
        rendre('connexion', []);
        await userEvent.click(
            screen.getByRole('button', { name: 'temps_reel.etats.connexion' })
        );
        const bulle = within(screen.getByRole('dialog'));
        expect(
            bulle.getByText('temps_reel.etats.connexion')
        ).toBeInTheDocument();
        expect(
            bulle.queryByText('temps_reel.interrompu')
        ).not.toBeInTheDocument();
    });

    it('l’état est annoncé aux lecteurs d’écran', () => {
        rendre('reconnexion', [ALICE]);
        expect(screen.getByRole('status')).toHaveTextContent(
            'temps_reel.etats.reconnexion'
        );
    });

    it('schéma en pause : dit à la place de « En direct », et expliqué', async () => {
        render(
            <chartDBContext.Provider
                value={{ schemaEnPause: true } as ChartDBContext}
            >
                <tempsReelContext.Provider
                    value={{
                        etat: 'en_direct',
                        personnes: [ALICE],
                        versionParticipants: 0,
                        revisionVersions: 0,
                        main: null,
                    }}
                >
                    <PersonnesEnLigne />
                </tempsReelContext.Provider>
            </chartDBContext.Provider>
        );
        expect(screen.getByRole('status')).toHaveTextContent(
            'temps_reel.etats.en_pause'
        );
        await userEvent.click(screen.getByRole('button'));
        expect(screen.getByRole('dialog')).toHaveTextContent(
            'temps_reel.schema_en_pause.description'
        );
    });
});
