import React, { Suspense } from 'react';
import { useChartDB } from '@/hooks/use-chartdb';
import { Toaster } from '@/components/toast/toaster';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { FullScreenLoaderProvider } from '@/context/full-screen-spinner-context/full-screen-spinner-provider';
import { LayoutProvider } from '@/context/layout-context/layout-provider';
import { LocalConfigProvider } from '@/context/local-config-context/local-config-provider';
import { StorageProvider } from '@/context/storage-context/storage-provider';
import { ConfigProvider } from '@/context/config-context/config-provider';
import { RedoUndoStackProvider } from '@/context/history-context/redo-undo-stack-provider';
import { ChartDBProvider } from '@/context/chartdb-context/chartdb-provider';
import { HistoryProvider } from '@/context/history-context/history-provider';
import { ThemeProvider } from '@/context/theme-context/theme-provider';
import { ReactFlowProvider } from '@xyflow/react';
import { ExportImageProvider } from '@/context/export-image-context/export-image-provider';
import { DialogProvider } from '@/context/dialog-context/dialog-provider';
import { KeyboardShortcutsProvider } from '@/context/keyboard-shortcuts-context/keyboard-shortcuts-provider';
import { EditorSkeleton } from './editor-skeleton';
import { Helmet } from 'react-helmet-async';
import { AlertProvider } from '@/context/alert-context/alert-provider';
import { CanvasProvider } from '@/context/canvas-context/canvas-provider';
import { TempsReelProvider } from '@/context/temps-reel-context/temps-reel-provider';
import { DiscussionsProvider } from '@/context/discussions-context/discussions-provider';
import { useDiagramLoader } from './use-diagram-loader';
import { DiffProvider } from '@/context/diff-context/diff-provider';
import { TopNavbarMock } from './top-navbar/top-navbar-mock';
import { DiagramFilterProvider } from '@/context/diagram-filter-context/diagram-filter-provider';
import { CoherenceProvider } from '@/context/coherence-context/coherence-provider';

export const EditorDesktopLayoutLazy = React.lazy(
    () => import('./editor-desktop-layout')
);

export const EditorMobileLayoutLazy = React.lazy(
    () => import('./editor-mobile-layout')
);

const EditorPageComponent: React.FC = () => {
    const { diagramName } = useChartDB();
    const { isMd: isDesktop } = useBreakpoint('md');
    const { initialDiagram } = useDiagramLoader();

    return (
        <>
            <Helmet>
                <title>
                    {diagramName
                        ? `DraftDB - ${diagramName}`
                        : "DraftDB, l'éditeur de schémas de bases de données"}
                </title>
            </Helmet>
            <section
                className={`bg-papier ${isDesktop ? 'h-screen w-screen' : 'h-dvh w-dvw'} flex select-none flex-col overflow-x-hidden`}
            >
                <Suspense
                    fallback={
                        <>
                            <TopNavbarMock />
                            <EditorSkeleton />
                        </>
                    }
                >
                    {isDesktop ? (
                        <EditorDesktopLayoutLazy
                            initialDiagram={initialDiagram}
                        />
                    ) : (
                        <EditorMobileLayoutLazy
                            initialDiagram={initialDiagram}
                        />
                    )}
                </Suspense>
            </section>
            <Toaster />
        </>
    );
};

export const EditorPage: React.FC = () => (
    <LocalConfigProvider>
        <ThemeProvider>
            <FullScreenLoaderProvider>
                <LayoutProvider>
                    <StorageProvider>
                        <ConfigProvider>
                            <RedoUndoStackProvider>
                                <DiffProvider>
                                    <ChartDBProvider>
                                        <CoherenceProvider>
                                            <DiagramFilterProvider>
                                                <HistoryProvider>
                                                    <ReactFlowProvider>
                                                        <CanvasProvider>
                                                            <ExportImageProvider>
                                                                <AlertProvider>
                                                                    <DiscussionsProvider>
                                                                        <TempsReelProvider>
                                                                            <DialogProvider>
                                                                                <KeyboardShortcutsProvider>
                                                                                    <EditorPageComponent />
                                                                                </KeyboardShortcutsProvider>
                                                                            </DialogProvider>
                                                                        </TempsReelProvider>
                                                                    </DiscussionsProvider>
                                                                </AlertProvider>
                                                            </ExportImageProvider>
                                                        </CanvasProvider>
                                                    </ReactFlowProvider>
                                                </HistoryProvider>
                                            </DiagramFilterProvider>
                                        </CoherenceProvider>
                                    </ChartDBProvider>
                                </DiffProvider>
                            </RedoUndoStackProvider>
                        </ConfigProvider>
                    </StorageProvider>
                </LayoutProvider>
            </FullScreenLoaderProvider>
        </ThemeProvider>
    </LocalConfigProvider>
);
