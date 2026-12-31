import React, { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ReactFlowProvider } from '@xyflow/react';
import { X } from 'lucide-react';
import { Button } from '@/components/button/button';
import { CanvasProvider } from '@/context/canvas-context/canvas-provider';
import { HorsCollaboration } from '@/context/collaboration-context/hors-collaboration';
import { ChartDBProvider } from '@/context/chartdb-context/chartdb-provider';
import { HistoryProvider } from '@/context/history-context/history-provider';
import {
    storageContext,
    storageInitialValue,
} from '@/context/storage-context/storage-context';
import { Canvas } from '@/pages/editor-page/canvas/canvas';
import type { ConsultedVersion } from '@/lib/api/version-history';
import type { Diagram } from '@/lib/domain/diagram';
import { diagramFromJSONInput } from '@/lib/export-import-utils';
import { describeVersion, formatVersionDate } from '@/lib/domain/version-label';

export interface VersionViewerProps {
    consulted: ConsultedVersion;
    onClose: () => void;
}

/**
 * Affiche une version antérieure (CU 3.2), en lecture seule, à la place de
 * l'éditeur : le canevas ChartDB seul, sans le panneau des tables, et une
 * croix en haut à droite pour revenir à l'affichage normal.
 *
 * Isolation (dossier, § 4.6.10) : la version ne doit jamais toucher au
 * schéma courant que l'éditeur garde en local (IndexedDB).
 * - l'instantané reste en mémoire, dans cet état React ;
 * - le canevas est monté dans ses propres fournisseurs (diagramme, historique,
 *   React Flow, canevas), en mode `readonly` ;
 * - le stockage est remplacé par le stockage « vide » de ChartDB : même si un
 *   composant tentait d'écrire, rien n'irait dans IndexedDB.
 *
 * Ce fichier suppose des chemins et des propriétés de ChartDB 1.20.1 que je
 * n'ai pas pu vérifier dans le dépôt : voir le LISEZ-MOI (section 3).
 */
export const VersionViewer: React.FC<VersionViewerProps> = ({
    consulted,
    onClose,
}) => {
    const { t, i18n } = useTranslation();

    // L'instantané vient du serveur : il est validé par l'import JSON de
    // ChartDB (le même que « Importer .json ») avant d'être affiché.
    const diagram = useMemo<Diagram | null>(() => {
        try {
            return diagramFromJSONInput(JSON.stringify(consulted.diagramme));
        } catch {
            return null;
        }
    }, [consulted.diagramme]);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [onClose]);

    const label = describeVersion(consulted.version);
    let title: string;
    switch (label.kind) {
        case 'named':
            title = label.name;
            break;
        case 'numbered':
            title = t('consult_version_dialog.numbered_version', {
                numero: label.numero,
            });
            break;
        case 'automatic':
            title = label.date
                ? `${t('consult_version_dialog.automatic_version')} · ${formatVersionDate(label.date, i18n.language)}`
                : t('consult_version_dialog.automatic_version');
            break;
    }

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="fixed inset-0 z-40 flex flex-col bg-background"
        >
            <div className="pointer-events-none absolute left-1/2 top-3 z-10 flex max-w-[60%] -translate-x-1/2 items-center gap-2 rounded-md border bg-background/90 px-3 py-1 text-sm shadow-sm">
                <span className="truncate font-medium">{title}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                    {t('consult_version_dialog.read_only')}
                </span>
            </div>
            <Button
                type="button"
                variant="outline"
                size="icon"
                className="absolute right-3 top-3 z-10"
                aria-label={t('consult_version_dialog.close_viewer')}
                onClick={onClose}
            >
                <X className="size-4" />
            </Button>

            {diagram ? (
                <storageContext.Provider value={storageInitialValue}>
                    <ChartDBProvider diagram={diagram} readonly>
                        <HistoryProvider>
                            <HorsCollaboration>
                                <ReactFlowProvider>
                                    <CanvasProvider>
                                        {/* React Flow exige un parent à taille définie :
                                        la zone absolue remplit tout l'écran. */}
                                        <div
                                            className="relative min-h-0 w-full flex-1"
                                            style={{ width: '100vw' }}
                                        >
                                            <div
                                                className="absolute inset-0"
                                                style={{
                                                    position: 'absolute',
                                                    top: 0,
                                                    right: 0,
                                                    bottom: 0,
                                                    left: 0,
                                                }}
                                            >
                                                <Canvas
                                                    initialTables={
                                                        diagram.tables ?? []
                                                    }
                                                />
                                            </div>
                                        </div>
                                    </CanvasProvider>
                                </ReactFlowProvider>
                            </HorsCollaboration>
                        </HistoryProvider>
                    </ChartDBProvider>
                </storageContext.Provider>
            ) : (
                <div
                    role="alert"
                    className="flex flex-1 items-center justify-center p-6 text-sm text-destructive"
                >
                    {t('consult_version_dialog.viewer_error')}
                </div>
            )}
        </div>,
        document.body
    );
};
