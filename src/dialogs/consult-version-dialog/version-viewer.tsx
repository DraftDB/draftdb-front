import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ReactFlowProvider } from '@xyflow/react';
import { MessagesSquare, X } from 'lucide-react';
import { Button } from '@/components/button/button';
import { CanvasProvider } from '@/context/canvas-context/canvas-provider';
import { HorsCollaboration } from '@/context/collaboration-context/hors-collaboration';
import { ChartDBProvider } from '@/context/chartdb-context/chartdb-provider';
import { DiscussionsVersionProvider } from '@/context/discussions-context/discussions-version-provider';
import { HistoryProvider } from '@/context/history-context/history-provider';
import {
    storageContext,
    storageInitialValue,
} from '@/context/storage-context/storage-context';
import { Canvas } from '@/pages/editor-page/canvas/canvas';
import { DiscussionsSection } from '@/pages/editor-page/side-panel/discussions-section/discussions-section';
import type { ConsultedVersion } from '@/lib/api/version-history';
import type { Diagram } from '@/lib/domain/diagram';
import { diagramWithIdsMapFromJSONInput } from '@/lib/export-import-utils';
import { describeVersion, formatVersionDate } from '@/lib/domain/version-label';

export interface VersionViewerProps {
    consulted: ConsultedVersion;
    onClose: () => void;
    idProjet: string;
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
    idProjet,
}) => {
    const { t, i18n } = useTranslation();

    // L'instantané vient du serveur : il est validé par l'import JSON de
    // ChartDB (le même que « Importer .json ») avant d'être affiché.
    const { diagram, idsMap } = useMemo<{
        diagram: Diagram | null;
        idsMap: ReadonlyMap<string, string>;
    }>(() => {
        try {
            return diagramWithIdsMapFromJSONInput(
                JSON.stringify(consulted.diagramme)
            );
        } catch {
            return { diagram: null, idsMap: new Map() };
        }
    }, [consulted.diagramme]);

    // Discussions de l'époque (EX-13), en lecture seule elles aussi.
    const [discussionsOuvertes, setDiscussionsOuvertes] = useState(false);
    const montrerDiscussions = useCallback(
        () => setDiscussionsOuvertes(true),
        []
    );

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
            {diagram ? (
                <Button
                    type="button"
                    variant="outline"
                    className="absolute left-3 top-3 z-10 h-9 gap-1 px-3 text-xs"
                    aria-expanded={discussionsOuvertes}
                    data-testid="version-discussions-toggle"
                    onClick={() =>
                        setDiscussionsOuvertes((ouvertes) => !ouvertes)
                    }
                >
                    <MessagesSquare className="size-4" />
                    {t('discussions_panel.title')}
                </Button>
            ) : null}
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
                                <DiscussionsVersionProvider
                                    idProjet={idProjet}
                                    idVersion={consulted.version.id}
                                    idsAffiches={idsMap}
                                    reveler={montrerDiscussions}
                                >
                                    <ReactFlowProvider>
                                        <CanvasProvider>
                                            <div className="flex min-h-0 w-full flex-1">
                                                {discussionsOuvertes ? (
                                                    <aside
                                                        aria-label={t(
                                                            'discussions_panel.title'
                                                        )}
                                                        className="flex w-[350px] max-w-full shrink-0 flex-col border-r bg-card pt-14"
                                                        data-testid="version-discussions"
                                                    >
                                                        <DiscussionsSection />
                                                    </aside>
                                                ) : null}
                                                {/* React Flow exige un parent à taille définie :
                                        la zone absolue remplit tout l'écran. */}
                                                <div className="relative min-h-0 min-w-0 flex-1">
                                                    <div
                                                        className="absolute inset-0"
                                                        style={{
                                                            position:
                                                                'absolute',
                                                            top: 0,
                                                            right: 0,
                                                            bottom: 0,
                                                            left: 0,
                                                        }}
                                                    >
                                                        <Canvas
                                                            initialTables={
                                                                diagram.tables ??
                                                                []
                                                            }
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </CanvasProvider>
                                    </ReactFlowProvider>
                                </DiscussionsVersionProvider>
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
