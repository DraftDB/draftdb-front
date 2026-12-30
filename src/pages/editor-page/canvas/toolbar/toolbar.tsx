import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Card, CardContent } from '@/components/card/card';
import {
    ZoomIn,
    ZoomOut,
    Search,
    Redo,
    Undo,
    Scan,
    LayoutGrid,
} from 'lucide-react';
import { Separator } from '@/components/separator/separator';
import { ToolbarButton } from './toolbar-button';
import { useHistory } from '@/hooks/use-history';
import { useOnViewportChange, useStore, useReactFlow } from '@xyflow/react';
import {
    Tooltip,
    TooltipTrigger,
    TooltipContent,
} from '@/components/tooltip/tooltip';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { keyboardShortcutsForOS } from '@/context/keyboard-shortcuts-context/keyboard-shortcuts';
import { KeyboardShortcutAction } from '@/context/keyboard-shortcuts-context/keyboard-shortcuts';
import { useCanvas } from '@/hooks/use-canvas';
import { LARGEUR_BARRE, margesCadrage } from '../cadrage';
import { cn } from '@/lib/utils';
import { useDiagramFilter } from '@/context/diagram-filter-context/use-diagram-filter';
import { useAlert } from '@/context/alert-context/alert-context';

const convertToPercentage = (value: number) => `${Math.round(value * 100)}%`;

export interface ToolbarProps {
    readonly?: boolean;
}

export const Toolbar: React.FC<ToolbarProps> = ({ readonly }) => {
    const { t } = useTranslation();
    const { redo, undo, hasRedo, hasUndo } = useHistory();
    const { getZoom, zoomIn, zoomOut, fitView } = useReactFlow();
    const [zoom, setZoom] = useState<string>(convertToPercentage(getZoom()));
    const { setShowFilter, reorderTables } = useCanvas();
    const reorderRef = useRef(reorderTables);
    useEffect(() => {
        reorderRef.current = reorderTables;
    }, [reorderTables]);
    const { hasActiveFilter } = useDiagramFilter();
    const { showAlert } = useAlert();
    const serree = useStore(({ width }) => width < LARGEUR_BARRE);

    const toggleFilter = useCallback(() => {
        setShowFilter((prev) => !prev);
    }, [setShowFilter]);

    useOnViewportChange({
        onChange: ({ zoom }) => {
            setZoom(convertToPercentage(zoom));
        },
    });

    const zoomDuration = 200;
    const zoomInHandler = () => {
        zoomIn({ duration: zoomDuration });
    };

    const zoomOutHandler = () => {
        zoomOut({ duration: zoomDuration });
    };

    const resetZoom = () => {
        fitView({
            minZoom: 1,
            maxZoom: 1,
            duration: zoomDuration,
        });
    };

    const showAll = useCallback(() => {
        fitView({
            duration: 500,
            padding: margesCadrage(readonly),
            maxZoom: 0.8,
        });
    }, [fitView, readonly]);

    const showReorderConfirmation = useCallback(() => {
        showAlert({
            title: t('reorder_diagram_alert.title'),
            description: t('reorder_diagram_alert.description'),
            actionLabel: t('reorder_diagram_alert.reorder'),
            closeLabel: t('reorder_diagram_alert.cancel'),
            // Les tables ont pu bouger pendant la question.
            onAction: () => reorderRef.current(),
        });
    }, [t, showAlert]);

    return (
        <div className="px-1">
            <Card
                className={cn('verre h-[52px] rounded-[18px] border-0 p-0', {
                    '[&_[role=none]]:hidden [&_button]:px-1.5 [&_button]:w-8':
                        serree,
                })}
            >
                <CardContent className="flex h-full flex-row items-center p-1.5 sm:gap-0.5">
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span>
                                <ToolbarButton
                                    onClick={toggleFilter}
                                    className={cn(
                                        'transition-all duration-200',
                                        {
                                            'bg-marque text-marque-texte hover:bg-marque-vif hover:text-marque-texte':
                                                hasActiveFilter,
                                        }
                                    )}
                                >
                                    <Search />
                                </ToolbarButton>
                            </span>
                        </TooltipTrigger>
                        <TooltipContent>
                            {t('toolbar.filter')}
                            <span className="ml-2 text-muted-foreground">
                                {
                                    keyboardShortcutsForOS[
                                        KeyboardShortcutAction.TOGGLE_FILTER
                                    ].keyCombinationLabel
                                }
                            </span>
                        </TooltipContent>
                    </Tooltip>
                    <Separator
                        orientation="vertical"
                        className="mx-0.5 h-5 sm:mx-1"
                    />
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span>
                                <ToolbarButton onClick={showAll}>
                                    <Scan />
                                </ToolbarButton>
                            </span>
                        </TooltipTrigger>
                        <TooltipContent>
                            {t('toolbar.show_all')}
                            <span className="ml-2 text-muted-foreground">
                                {
                                    keyboardShortcutsForOS[
                                        KeyboardShortcutAction.SHOW_ALL
                                    ].keyCombinationLabel
                                }
                            </span>
                        </TooltipContent>
                    </Tooltip>
                    <Separator
                        orientation="vertical"
                        className="mx-0.5 h-5 sm:mx-1"
                    />
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span>
                                <ToolbarButton onClick={zoomOutHandler}>
                                    <ZoomOut />
                                </ToolbarButton>
                            </span>
                        </TooltipTrigger>
                        <TooltipContent>{t('toolbar.zoom_out')}</TooltipContent>
                    </Tooltip>
                    <Button
                        variant="ghost"
                        onClick={resetZoom}
                        className={cn(
                            'w-12 p-1 tabular-nums',
                            serree ? '!w-12' : 'sm:w-[60px] sm:p-2'
                        )}
                    >
                        {zoom}
                    </Button>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span>
                                <ToolbarButton onClick={zoomInHandler}>
                                    <ZoomIn />
                                </ToolbarButton>
                            </span>
                        </TooltipTrigger>
                        <TooltipContent>{t('toolbar.zoom_in')}</TooltipContent>
                    </Tooltip>
                    {!readonly ? (
                        <>
                            <Separator
                                orientation="vertical"
                                className="mx-0.5 h-5 sm:mx-1"
                            />
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <span>
                                        <ToolbarButton
                                            onClick={showReorderConfirmation}
                                        >
                                            <LayoutGrid />
                                        </ToolbarButton>
                                    </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                    {t('toolbar.reorder_diagram')}
                                </TooltipContent>
                            </Tooltip>
                            <Separator
                                orientation="vertical"
                                className="mx-0.5 h-5 sm:mx-1"
                            />
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <span>
                                        <ToolbarButton
                                            onClick={undo}
                                            disabled={!hasUndo}
                                        >
                                            <Undo />
                                        </ToolbarButton>
                                    </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                    {t('toolbar.undo')}
                                    <span className="ml-2 text-muted-foreground">
                                        {
                                            keyboardShortcutsForOS[
                                                KeyboardShortcutAction.UNDO
                                            ].keyCombinationLabel
                                        }
                                    </span>
                                </TooltipContent>
                            </Tooltip>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <span>
                                        <ToolbarButton
                                            onClick={redo}
                                            disabled={!hasRedo}
                                        >
                                            <Redo />
                                        </ToolbarButton>
                                    </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                    {t('toolbar.redo')}
                                    <span className="ml-2 text-muted-foreground">
                                        {
                                            keyboardShortcutsForOS[
                                                KeyboardShortcutAction.REDO
                                            ].keyCombinationLabel
                                        }
                                    </span>
                                </TooltipContent>
                            </Tooltip>
                        </>
                    ) : null}
                </CardContent>
            </Card>
        </div>
    );
};
