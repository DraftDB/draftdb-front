import React, { useMemo } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { CanvasProvider } from '@/context/canvas-context/canvas-provider';
import { HorsCollaboration } from '@/context/collaboration-context/hors-collaboration';
import { ChartDBProvider } from '@/context/chartdb-context/chartdb-provider';
import { HistoryProvider } from '@/context/history-context/history-provider';
import {
    storageContext,
    storageInitialValue,
} from '@/context/storage-context/storage-context';
import { Canvas } from '@/pages/editor-page/canvas/canvas';
import type { Diagram } from '@/lib/domain/diagram';
import { diagramFromJSONInput } from '@/lib/export-import-utils';

export interface ReadonlyDiagramProps {
    /** Schéma figé venu du serveur, avec les couleurs de différence. */
    diagram: Record<string, unknown>;
    /** Texte affiché si le schéma n'est pas lisible. */
    errorText: string;
}

/**
 * Un schéma en lecture seule, isolé du schéma courant : mêmes garanties que
 * le visualiseur du CU 3.2 (`version-viewer.tsx`).
 * - le schéma reste en mémoire ;
 * - fournisseurs propres, `readonly` ;
 * - stockage remplacé par le stockage « vide » de ChartDB : rien n'est écrit
 *   dans IndexedDB.
 *
 * Mêmes hypothèses non vérifiées sur ChartDB 1.20.1 que `version-viewer.tsx`
 * (voir le LISEZ-MOI).
 */
export const ReadonlyDiagram: React.FC<ReadonlyDiagramProps> = ({
    diagram: raw,
    errorText,
}) => {
    const diagram = useMemo<Diagram | null>(() => {
        try {
            return diagramFromJSONInput(JSON.stringify(raw));
        } catch {
            return null;
        }
    }, [raw]);

    if (!diagram) {
        return (
            <div
                role="alert"
                className="flex h-full items-center justify-center p-4 text-sm text-destructive"
            >
                {errorText}
            </div>
        );
    }

    return (
        <storageContext.Provider value={storageInitialValue}>
            <ChartDBProvider diagram={diagram} readonly>
                <HistoryProvider>
                    <HorsCollaboration>
                        <ReactFlowProvider>
                            <CanvasProvider>
                                {/* React Flow exige un parent à taille définie :
                                la zone absolue remplit le cadre du parent
                                (qui doit être `relative` avec une hauteur). */}
                                <div className="absolute inset-0">
                                    <Canvas
                                        initialTables={diagram.tables ?? []}
                                        miniMap={false}
                                    />
                                </div>
                            </CanvasProvider>
                        </ReactFlowProvider>
                    </HorsCollaboration>
                </HistoryProvider>
            </ChartDBProvider>
        </storageContext.Provider>
    );
};
