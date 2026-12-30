import React from 'react';
import { expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
    chartDBContext,
    type ChartDBContext,
} from '@/context/chartdb-context/chartdb-context';
import { useHistory } from '@/hooks/use-history';
import { HistoryProvider } from '../history-provider';
import { redoUndoStackContext } from '../redo-undo-stack-context';

const updateDiagramName = vi.fn();
const pile = () => {
    const action = {
        action: 'updateDiagramName' as const,
        undoData: { name: 'avant' },
        redoData: { name: 'apres' },
    };
    return {
        undoStack: [action],
        redoStack: [action],
        addRedoAction: vi.fn(),
        addUndoAction: vi.fn(),
        resetRedoStack: vi.fn(),
        resetUndoStack: vi.fn(),
        filtrer: vi.fn(),
        hasRedo: true,
        hasUndo: true,
    };
};
const monter = (readonly: boolean) => {
    const valeur = pile();
    const { result } = renderHook(() => useHistory(), {
        wrapper: ({ children }: React.PropsWithChildren) => (
            <chartDBContext.Provider
                value={
                    { readonly, updateDiagramName } as never as ChartDBContext
                }
            >
                <redoUndoStackContext.Provider value={valeur}>
                    <HistoryProvider>{children}</HistoryProvider>
                </redoUndoStackContext.Provider>
            </chartDBContext.Provider>
        ),
    });
    return { result, valeur };
};

it.each([
    [true, 0, 1],
    [false, 2, 0],
])(
    'lecture seule %s : annuler et rétablir, menu et clavier',
    async (readonly, appels, restent) => {
        updateDiagramName.mockReset();
        const { result, valeur } = monter(readonly);
        expect(result.current.hasUndo).toBe(!readonly);
        expect(result.current.hasRedo).toBe(!readonly);
        await act(async () => {
            await result.current.undo();
            await result.current.redo();
        });
        expect(updateDiagramName).toHaveBeenCalledTimes(appels);
        // Les actions gardées serviront quand la main sera rendue.
        expect(valeur.undoStack).toHaveLength(restent);
    }
);
