import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { DBTable } from '@/lib/domain/db-table';

const mocks = vi.hoisted(() => ({ updateTablesState: vi.fn() }));
vi.mock('@/hooks/use-chartdb', () => ({
    useChartDB: () => ({ updateTablesState: mocks.updateTablesState }),
}));

import { useHistory } from '@/hooks/use-history';
import { useRedoUndoStack } from '@/hooks/use-redo-undo-stack';
import { HistoryProvider } from '../history-provider';
import { actionModifierTables, survitAuServeur } from '../modifications-tables';
import { RedoUndoStackProvider } from '../redo-undo-stack-provider';

const table = (id: string, autres: Partial<DBTable> = {}): DBTable => ({
    id,
    name: id,
    x: 0,
    y: 0,
    fields: [],
    indexes: [],
    color: '#111111',
    isView: false,
    createdAt: 1,
    ...autres,
});

it('contenu d’une table touché : pas d’annulation partielle', () => {
    expect(
        actionModifierTables([table('t')], [table('t', { name: 'x', x: 1 })])
    ).toBeUndefined();
    expect(actionModifierTables([table('t')], [table('t')])).toBeNull();
});

it('annuler puis rétablir : ces propriétés seulement, sur les tables restantes', async () => {
    const { result } = renderHook(
        () => ({ histoire: useHistory(), pile: useRedoUndoStack() }),
        {
            wrapper: ({ children }) => (
                <RedoUndoStackProvider>
                    <HistoryProvider>{children}</HistoryProvider>
                </RedoUndoStackProvider>
            ),
        }
    );
    const action = actionModifierTables(
        [table('t'), table('partie')],
        [table('t', { x: 9, width: 300 }), table('partie', { x: 9 })]
    );
    act(() => {
        result.current.pile.addUndoAction({
            action: 'updateDiagramName',
            undoData: { name: 'a' },
            redoData: { name: 'b' },
        });
        result.current.pile.addUndoAction(action!);
    });
    act(() => result.current.pile.filtrer(survitAuServeur));
    expect(result.current.pile.undoStack).toEqual([action]);

    const actuelles = [
        table('t', { name: 'client', x: 9, width: 300 }),
        table('c'),
    ];
    await act(async () => result.current.histoire.undo());
    const [annuler, options] = mocks.updateTablesState.mock.calls[0];
    expect(annuler(actuelles)).toEqual([
        { id: 't', x: 0, y: 0, width: undefined },
        { id: 'c' },
    ]);
    expect(options).toEqual({ updateHistory: false });
    await act(async () => result.current.histoire.redo());
    const [retablir] = mocks.updateTablesState.mock.calls[1];
    expect(retablir([table('t')])[0]).toEqual({
        id: 't',
        x: 9,
        y: 0,
        width: 300,
    });
    // Un autre l'a déplacée depuis : sa place reste, ma largeur est annulée.
    expect(annuler([table('t', { x: 9, y: 50, width: 300 })])[0]).toEqual({
        id: 't',
        width: undefined,
    });
    // Arrondi du serveur : c'est encore mon déplacement.
    expect(annuler([table('t', { x: 9.004, width: 300 })])[0]).toHaveProperty(
        'x',
        0
    );
});
