import React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/tooltip/tooltip';
import {
    collaborationContext,
    collaborationNeutre,
} from '@/context/collaboration-context/collaboration-context';
import { DiffProvider } from '@/context/diff-context/diff-provider';
import { creerEphemeres } from '@/lib/temps-reel/ephemeres';
import { ReadonlyDiagram } from '../readonly-diagram';

const SCHEMA = {
    id: 'x',
    name: 'v1',
    databaseType: 'generic',
    tables: [
        {
            id: 't',
            name: 't',
            x: 0,
            y: 0,
            fields: [],
            indexes: [],
            color: '#111111',
            isView: false,
            createdAt: 1,
        },
    ],
    relationships: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
};

it('une version figée n’envoie rien aux personnes en ligne', async () => {
    const espions = {
        deplacer: vi.fn(),
        relacher: vi.fn(),
        pointer: vi.fn(),
        selectionner: vi.fn(),
    };
    const { container } = render(
        <MemoryRouter>
            <collaborationContext.Provider
                value={{
                    ...collaborationNeutre,
                    ...creerEphemeres('moi'),
                    ...espions,
                }}
            >
                <TooltipProvider>
                    <DiffProvider>
                        <ReadonlyDiagram diagram={SCHEMA} errorText="erreur" />
                    </DiffProvider>
                </TooltipProvider>
            </collaborationContext.Provider>
        </MemoryRouter>
    );
    await act(() => new Promise((fin) => setTimeout(fin, 100)));
    fireEvent.pointerMove(container.querySelector('#canvas')!, {
        clientX: 10,
        clientY: 10,
    });
    expect(espions.pointer).not.toHaveBeenCalled();
    expect(espions.selectionner).not.toHaveBeenCalled();
});
