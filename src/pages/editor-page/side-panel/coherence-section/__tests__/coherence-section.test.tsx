import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { UseCoherence } from '@/hooks/use-coherence';
import {
    cleanTables,
    makeRelationship,
} from '@/lib/coherence/__tests__/fixtures';

const mocks = vi.hoisted(() => ({
    coherence: {} as unknown,
    focusOnTable: vi.fn(),
    focusOnRelationship: vi.fn(),
    verify: vi.fn(),
}));

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, options?: { n?: number }) =>
            options?.n !== undefined ? `${key}:${options.n}` : key,
    }),
}));
vi.mock('@/hooks/use-coherence', () => ({
    useCoherence: () => mocks.coherence as UseCoherence,
}));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({
        tables: cleanTables(),
        relationships: [makeRelationship()],
        getRelationship: (id: string) =>
            id === 'rel1' ? makeRelationship() : null,
    }),
}));
vi.mock('@/hooks/use-focus-on', () => ({
    useFocusOn: () => ({
        focusOnTable: mocks.focusOnTable,
        focusOnRelationship: mocks.focusOnRelationship,
    }),
}));
vi.mock('@/components/empty-state/empty-state', () => ({
    EmptyState: ({ title }: { title: string }) => (
        <div data-testid="empty-state">{title}</div>
    ),
}));

import { CoherenceSection } from '../coherence-section';

const setCoherence = (overrides: Partial<UseCoherence> = {}) => {
    mocks.coherence = {
        report: null,
        stale: false,
        loading: false,
        canVerifyOnServer: true,
        verify: mocks.verify,
        numeroSequence: undefined,
        checkedAt: undefined,
        ...overrides,
    } satisfies UseCoherence;
};

describe('CoherenceSection', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        setCoherence();
    });

    it('le serveur ne signale rien : message « aucun problème »', () => {
        setCoherence({ report: { erreurs: [], avertissements: [] } });
        render(<CoherenceSection />);
        expect(screen.getByTestId('empty-state').textContent).toBe(
            'coherence_panel.no_issues'
        );
        expect(screen.queryByTestId('coherence-errors')).toBeNull();
        expect(screen.queryByTestId('coherence-warnings')).toBeNull();
    });

    it('liste les erreurs puis les avertissements, avec leur nombre et leur message tel quel', () => {
        setCoherence({
            report: {
                erreurs: [
                    {
                        code: 'TYPE_INCOMPATIBLE',
                        message: 'msg erreur',
                        id_element: 'rel1',
                    },
                ],
                avertissements: [
                    {
                        code: 'NOM_RESERVE',
                        message: 'msg avert',
                        id_element: 'users',
                    },
                    { code: 'NOM_A_PROTEGER', message: 'msg avert 2' },
                ],
            },
        });
        render(<CoherenceSection />);
        expect(screen.getByText('coherence_panel.errors:1')).toBeTruthy();
        expect(screen.getByText('coherence_panel.warnings:2')).toBeTruthy();
        expect(screen.getByText('msg erreur')).toBeTruthy();
        expect(screen.getByText('msg avert 2')).toBeTruthy();
        expect(screen.queryByTestId('empty-state')).toBeNull();
        const html = document.body.innerHTML;
        expect(html.indexOf('coherence-errors')).toBeLessThan(
            html.indexOf('coherence-warnings')
        );
    });

    it('cliquer sur une alerte de table centre la vue sur la table', () => {
        setCoherence({
            report: {
                erreurs: [],
                avertissements: [
                    { code: 'NOM_RESERVE', message: 'm', id_element: 'users' },
                ],
            },
        });
        render(<CoherenceSection />);
        fireEvent.click(screen.getByTestId('coherence-alert-NOM_RESERVE'));
        expect(mocks.focusOnTable).toHaveBeenCalledWith('users');
        expect(mocks.focusOnRelationship).not.toHaveBeenCalled();
    });

    it('cliquer sur une alerte de colonne centre la vue sur sa table', () => {
        setCoherence({
            report: {
                erreurs: [],
                avertissements: [
                    { code: 'NOM_RESERVE', message: 'm', id_element: 'o_user' },
                ],
            },
        });
        render(<CoherenceSection />);
        fireEvent.click(screen.getByTestId('coherence-alert-NOM_RESERVE'));
        expect(mocks.focusOnTable).toHaveBeenCalledWith('orders');
    });

    it('cliquer sur une alerte de relation centre la vue sur la relation et ses deux tables', () => {
        setCoherence({
            report: {
                erreurs: [
                    {
                        code: 'TYPE_INCOMPATIBLE',
                        message: 'm',
                        id_element: 'rel1',
                    },
                ],
                avertissements: [],
            },
        });
        render(<CoherenceSection />);
        fireEvent.click(
            screen.getByTestId('coherence-alert-TYPE_INCOMPATIBLE')
        );
        expect(mocks.focusOnRelationship).toHaveBeenCalledWith(
            'rel1',
            'orders',
            'users'
        );
        expect(mocks.focusOnTable).not.toHaveBeenCalled();
    });

    it('une alerte sans élément connu n’est pas cliquable', () => {
        setCoherence({
            report: {
                erreurs: [],
                avertissements: [
                    {
                        code: 'COLONNE_ORPHELINE',
                        message: 'm',
                        id_element: 'inconnu',
                    },
                    { code: 'AUTRE', message: 'm2' },
                ],
            },
        });
        render(<CoherenceSection />);
        const rows = screen.getAllByRole('button') as HTMLButtonElement[];
        const alertRows = rows.filter((b) =>
            b.dataset.testid?.startsWith('coherence-alert-')
        );
        expect(alertRows).toHaveLength(2);
        expect(alertRows.every((b) => b.disabled)).toBe(true);
        fireEvent.click(alertRows[0]);
        expect(mocks.focusOnTable).not.toHaveBeenCalled();
    });

    it('avant toute vérification : invite à lancer la vérification, aucune alerte, aucun « aucun problème »', () => {
        render(<CoherenceSection />);
        expect(screen.getByTestId('coherence-not-checked').textContent).toBe(
            'coherence_panel.not_checked'
        );
        expect(screen.queryByTestId('empty-state')).toBeNull();
        expect(screen.queryByTestId('coherence-source')).toBeNull();
    });

    it('le bouton de vérification apparaît en mode API et lance verify', () => {
        render(<CoherenceSection />);
        fireEvent.click(screen.getByText('coherence_panel.verify_button'));
        expect(mocks.verify).toHaveBeenCalledTimes(1);
        expect(screen.queryByTestId('coherence-local-mode')).toBeNull();
    });

    it('en mode local : pas de bouton, mais une indication', () => {
        setCoherence({ canVerifyOnServer: false });
        render(<CoherenceSection />);
        expect(screen.queryByText('coherence_panel.verify_button')).toBeNull();
        expect(screen.getByTestId('coherence-local-mode')).toBeTruthy();
        expect(screen.queryByTestId('coherence-not-checked')).toBeNull();
    });

    it('pendant la vérification : bouton désactivé et libellé « Vérification… »', () => {
        setCoherence({ loading: true });
        render(<CoherenceSection />);
        const button = screen
            .getByText('coherence_panel.verifying')
            .closest('button') as HTMLButtonElement;
        expect(button.disabled).toBe(true);
        expect(screen.queryByText('coherence_panel.verify_button')).toBeNull();
    });

    it('résultat du serveur : libellé avec le numéro d’état', () => {
        setCoherence({
            report: { erreurs: [], avertissements: [] },
            numeroSequence: 12,
        });
        render(<CoherenceSection />);
        expect(screen.getByTestId('coherence-source').textContent).toBe(
            'coherence_panel.source_server · coherence_panel.sequence:12'
        );
        expect(screen.queryByTestId('coherence-stale')).toBeNull();
    });

    it('résultat du serveur sans numéro : pas de numéro affiché', () => {
        setCoherence({
            report: { erreurs: [], avertissements: [] },
            numeroSequence: undefined,
        });
        render(<CoherenceSection />);
        expect(screen.getByTestId('coherence-source').textContent).toBe(
            'coherence_panel.source_server'
        );
    });

    it('résultat périmé : message d’avertissement, résultat conservé', () => {
        setCoherence({
            stale: true,
            report: {
                erreurs: [{ code: 'NOM_EN_DOUBLE', message: 'doublon' }],
                avertissements: [],
            },
        });
        render(<CoherenceSection />);
        expect(screen.getByTestId('coherence-stale').textContent).toBe(
            'coherence_panel.stale'
        );
        expect(screen.getByText('doublon')).toBeTruthy();
    });

    it('résultat périmé sans problème : pas de « aucun problème » trompeur', () => {
        setCoherence({
            stale: true,
            report: { erreurs: [], avertissements: [] },
        });
        render(<CoherenceSection />);
        expect(screen.getByTestId('coherence-stale')).toBeTruthy();
        expect(screen.queryByTestId('empty-state')).toBeNull();
    });
});
