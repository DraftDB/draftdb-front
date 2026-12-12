import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    act,
    fireEvent,
    render,
    renderHook,
    screen,
} from '@testing-library/react';
import { TooltipProvider } from '@/components/tooltip/tooltip';
import { DatabaseType } from '@/lib/domain/database-type';
import type { Diagram } from '@/lib/domain/diagram';
import type * as HttpClient from '@/lib/api/http-client';
import { setProjetDescription } from '@/lib/api/projet-description';
import { useProjetDescription } from '@/hooks/use-projet-description';
import { ProjetDetails } from '../projet-details';

const ID = '3f2b8c1e-9a4d-4e7b-8c2a-1d5e6f7a8b9c';

const mocks = vi.hoisted(() => ({
    isApiConfigured: vi.fn(() => true),
    diagram: {} as Diagram,
}));

vi.mock('@/lib/api/http-client', async (importOriginal) => ({
    ...(await importOriginal<typeof HttpClient>()),
    isApiConfigured: mocks.isApiConfigured,
}));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({ currentDiagram: mocks.diagram }),
}));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

const table = (id: string, isView = false) => ({
    id,
    name: id,
    x: 0,
    y: 0,
    color: '#fff',
    isView,
    createdAt: 0,
    fields: [],
    indexes: [],
});

const openPopover = () => {
    render(
        <TooltipProvider>
            <ProjetDetails description={undefined} />
        </TooltipProvider>
    );
};

describe('ProjetDetails', () => {
    beforeEach(() => {
        mocks.isApiConfigured.mockReturnValue(true);
        mocks.diagram = {
            id: ID,
            name: 'Boutique',
            databaseType: DatabaseType.POSTGRESQL,
            tables: [table('t1'), table('t2'), table('v1', true)],
            relationships: [
                {
                    id: 'r1',
                    name: 'r1',
                    sourceTableId: 't1',
                    targetTableId: 't2',
                    sourceFieldId: 'f1',
                    targetFieldId: 'f2',
                    sourceCardinality: 'many',
                    targetCardinality: 'one',
                    createdAt: 0,
                },
            ],
            createdAt: new Date('2026-01-01T10:00:00Z'),
            updatedAt: new Date('2026-01-02T10:00:00Z'),
        };
    });

    it('affiche la description complète et les informations du projet', () => {
        render(
            <TooltipProvider>
                <ProjetDetails description={'Ventes en ligne\nB2C'} />
            </TooltipProvider>
        );
        fireEvent.click(screen.getByTestId('projet-details-button'));

        const popover = screen.getByTestId('projet-details-popover');
        expect(popover.textContent).toContain('Boutique');
        expect(
            screen.getByTestId('projet-details-description').textContent
        ).toBe('Ventes en ligne\nB2C');
        expect(popover.textContent).toContain('PostgreSQL');
        // Deux tables : la vue ne compte pas.
        expect(popover.textContent).toMatch(/projet_details\.tables\s*2/);
        expect(popover.textContent).toMatch(
            /projet_details\.relationships\s*1/
        );
        expect(popover.textContent).toContain(ID);
    });

    it('sans description : le dit au lieu d’un champ vide', () => {
        openPopover();
        fireEvent.click(screen.getByTestId('projet-details-button'));
        expect(
            screen.getByTestId('projet-details-popover').textContent
        ).toContain('projet_details.no_description');
    });

    it('mode local : pas d’identifiant de projet serveur', () => {
        mocks.isApiConfigured.mockReturnValue(false);
        openPopover();
        fireEvent.click(screen.getByTestId('projet-details-button'));
        expect(
            screen.getByTestId('projet-details-popover').textContent
        ).not.toContain('projet_details.identifier');
    });
});

describe('useProjetDescription', () => {
    beforeEach(() => localStorage.clear());

    it('se met à jour quand l’ouverture du projet reçoit la description', () => {
        const { result } = renderHook(() => useProjetDescription(ID));
        expect(result.current).toBeUndefined();

        act(() => setProjetDescription(ID, 'Ventes en ligne'));
        expect(result.current).toBe('Ventes en ligne');

        act(() => setProjetDescription(ID, null));
        expect(result.current).toBeUndefined();
    });
});
