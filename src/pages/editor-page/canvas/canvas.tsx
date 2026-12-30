import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import type {
    addEdge,
    NodePositionChange,
    NodeRemoveChange,
    NodeDimensionChange,
    OnBeforeDelete,
    OnEdgesChange,
    OnNodesChange,
    NodeTypes,
    EdgeTypes,
    NodeChange,
} from '@xyflow/react';
import {
    ReactFlow,
    useEdgesState,
    useNodesState,
    Background,
    BackgroundVariant,
    MiniMap,
    Controls,
    useReactFlow,
    useStore,
    useKeyPress,
    SelectionMode,
    useUpdateNodeInternals,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import equal from 'fast-deep-equal';
import { LARGEUR_MINI_MAP, margesCadrage } from './cadrage';
import type { TableNodeType } from './table-node/table-node';
import {
    TABLE_RELATIONSHIP_SOURCE_HANDLE_ID_PREFIX,
    TABLE_RELATIONSHIP_TARGET_HANDLE_ID_PREFIX,
    TableNode,
} from './table-node/table-node';
import type { RelationshipEdgeType } from './relationship-edge/relationship-edge';
import { RelationshipEdge } from './relationship-edge/relationship-edge';
import { useChartDB } from '@/hooks/use-chartdb';
import {
    LEFT_HANDLE_ID_PREFIX,
    TARGET_ID_PREFIX,
} from './table-node/table-node-field';
import { Toolbar } from './toolbar/toolbar';
import { useToast } from '@/components/toast/use-toast';
import {
    Pencil,
    Magnet,
    AlertTriangle,
    Highlighter,
    EyeOff,
} from 'lucide-react';
import { Button } from '@/components/button/button';
import { useLayout } from '@/hooks/use-layout';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { Badge } from '@/components/badge/badge';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from 'react-i18next';
import type { DBTable } from '@/lib/domain/db-table';
import { MIN_TABLE_SIZE } from '@/lib/domain/db-table';
import { useLocalConfig } from '@/hooks/use-local-config';
import {
    Tooltip,
    TooltipTrigger,
    TooltipContent,
} from '@/components/tooltip/tooltip';
import { MarkerDefinitions } from './marker-definitions';
import { CanvasContextMenu } from './canvas-context-menu';
import { areFieldTypesLinkable } from '@/lib/api/relations-api';
import {
    calcTableHeight,
    findOverlappingTables,
    findTableOverlapping,
} from './canvas-utils';
import type { Graph } from '@/lib/graph';
import { removeVertex } from '@/lib/graph';
import type { ChartDBEvent } from '@/context/chartdb-context/chartdb-context';
import { cn, debounce, getOperatingSystem } from '@/lib/utils';
import type { DependencyEdgeType } from './dependency-edge/dependency-edge';
import { DependencyEdge } from './dependency-edge/dependency-edge';
import {
    BOTTOM_SOURCE_HANDLE_ID_PREFIX,
    TARGET_DEP_PREFIX,
    TOP_SOURCE_HANDLE_ID_PREFIX,
} from './table-node/table-node-dependency-indicator';
import type { DatabaseType } from '@/lib/domain/database-type';
import { useCanvas } from '@/hooks/use-canvas';
import { useCollaboration } from '@/hooks/use-collaboration';
import { CurseursDistants } from './curseurs-distants';
import type { AreaNodeType } from './area-node/area-node';
import { AreaNode } from './area-node/area-node';
import type { Area } from '@/lib/domain/area';
import type { NoteNodeType } from './note-node/note-node';
import { NoteNode } from './note-node/note-node';
import type { Note } from '@/lib/domain/note';
import type { TempCursorNodeType } from './temp-cursor-node/temp-cursor-node';
import {
    TEMP_CURSOR_HANDLE_ID,
    TEMP_CURSOR_NODE_ID,
    TempCursorNode,
} from './temp-cursor-node/temp-cursor-node';
import type { TempFloatingEdgeType } from './temp-floating-edge/temp-floating-edge';
import {
    TEMP_FLOATING_EDGE_ID,
    TempFloatingEdge,
} from './temp-floating-edge/temp-floating-edge';
import type { CreateRelationshipNodeType } from './create-relationship-node/create-relationship-node';
import { CreateRelationshipNode } from './create-relationship-node/create-relationship-node';
import { ConnectionLine } from './connection-line/connection-line';
import {
    updateTablesParentAreas,
    getTablesInArea,
} from '@/lib/utils/area-utils';
import { CanvasFilter } from './canvas-filter/canvas-filter';
import { useHotkeys } from 'react-hotkeys-hook';
import { ShowAllButton } from './show-all-button';
import { useIsLostInCanvas } from './hooks/use-is-lost-in-canvas';
import type { DiagramFilter } from '@/lib/domain/diagram-filter/diagram-filter';
import { useDiagramFilter } from '@/context/diagram-filter-context/use-diagram-filter';
import { filterTable } from '@/lib/domain/diagram-filter/filter';
import { defaultSchemas } from '@/lib/data/default-schemas';
import { useDiff } from '@/context/diff-context/use-diff';
import { useClickAway } from 'react-use';
import { isApiConfigured } from '@/lib/api/http-client';
import { useDeleteTable } from '@/hooks/use-delete-table';

const HIGHLIGHTED_EDGE_Z_INDEX = 1;
const DEFAULT_EDGE_Z_INDEX = 0;

export type EdgeType =
    | RelationshipEdgeType
    | DependencyEdgeType
    | TempFloatingEdgeType;

export type NodeType =
    | TableNodeType
    | AreaNodeType
    | NoteNodeType
    | TempCursorNodeType
    | CreateRelationshipNodeType;

type AddEdgeParams = Parameters<typeof addEdge<EdgeType>>[0];

const edgeTypes: EdgeTypes = {
    'relationship-edge': RelationshipEdge,
    'dependency-edge': DependencyEdge,
    'temp-floating-edge': TempFloatingEdge,
};

const nodeTypes: NodeTypes = {
    table: TableNode,
    area: AreaNode,
    note: NoteNode,
    'temp-cursor': TempCursorNode,
    'create-relationship': CreateRelationshipNode,
};

const initialEdges: EdgeType[] = [];

const tableToTableNode = (
    table: DBTable,
    {
        filter,
        databaseType,
        filterLoading,
        showDBViews,
        forceShow,
        isRelationshipCreatingTarget = false,
        targetEdgeCounts,
    }: {
        filter?: DiagramFilter;
        databaseType: DatabaseType;
        filterLoading: boolean;
        showDBViews?: boolean;
        forceShow?: boolean;
        isRelationshipCreatingTarget?: boolean;
        targetEdgeCounts?: Record<string, number>;
    }
): TableNodeType => {
    // Always use absolute position for now
    const position = { x: table.x, y: table.y };

    let hidden = false;

    if (forceShow) {
        hidden = false;
    } else {
        hidden =
            !filterTable({
                table: { id: table.id, schema: table.schema },
                filter,
                options: { defaultSchema: defaultSchemas[databaseType] },
            }) ||
            filterLoading ||
            (!showDBViews && table.isView);
    }

    return {
        id: table.id,
        type: 'table',
        position,
        data: {
            table,
            isOverlapping: false,
            isRelationshipCreatingTarget,
            targetEdgeCounts,
        },
        width: table.width ?? MIN_TABLE_SIZE,
        hidden,
    };
};

const areaToAreaNode = (
    area: Area,
    {
        tables,
        filter,
        databaseType,
        filterLoading,
    }: {
        tables: DBTable[];
        filter?: DiagramFilter;
        databaseType: DatabaseType;
        filterLoading: boolean;
    }
): AreaNodeType => {
    // Get all tables in this area
    const tablesInArea = tables.filter((t) => t.parentAreaId === area.id);

    // Check if at least one table in the area is visible
    const hasVisibleTable =
        tablesInArea.length === 0 ||
        tablesInArea.some((table) =>
            filterTable({
                table: { id: table.id, schema: table.schema },
                filter,
                options: {
                    defaultSchema: defaultSchemas[databaseType],
                },
            })
        );

    return {
        id: area.id,
        type: 'area',
        position: { x: area.x, y: area.y },
        data: { area },
        width: area.width,
        height: area.height,
        zIndex: -10,
        style: {
            zIndex: -10,
        },
        hidden: !hasVisibleTable || filterLoading,
    };
};

const noteToNoteNode = (note: Note): NoteNodeType => {
    return {
        id: note.id,
        type: 'note',
        position: { x: note.x, y: note.y },
        data: { note },
        width: note.width,
        height: note.height,
        zIndex: 50,
        style: {
            zIndex: 50,
        },
    };
};

export interface CanvasProps {
    initialTables: DBTable[];
    /** Faux dans les petits aperçus, où elle couvrirait les tables. */
    miniMap?: boolean;
}

export const Canvas: React.FC<CanvasProps> = ({
    initialTables,
    miniMap = true,
}) => {
    const { getEdge, getInternalNode, getNode, getNodes } = useReactFlow();
    const updateNodeInternals = useUpdateNodeInternals();
    const [selectedTableIds, setSelectedTableIds] = useState<string[]>([]);
    const [selectedRelationshipIds, setSelectedRelationshipIds] = useState<
        string[]
    >([]);
    const { toast } = useToast();
    const { t } = useTranslation();
    const { isLostInCanvas } = useIsLostInCanvas();
    const {
        tables,
        areas,
        notes,
        relationships,
        createRelationship,
        createDependency,
        updateTablesState,
        removeRelationships,
        removeDependencies,
        getField,
        databaseType,
        events,
        dependencies,
        readonly,
        removeArea,
        updateArea,
        removeNote,
        updateNote,
        highlightedCustomType,
        highlightCustomTypeId,
        numeroSchema,
        numeroDisposition,
    } = useChartDB();
    const {
        gestes,
        deplacer,
        relacher,
        pointer,
        selectionner,
        deplacementInterdit,
    } = useCollaboration();
    const { showSidePanel } = useLayout();
    const { effectiveTheme } = useTheme();
    const { scrollAction, showDBViews, showMiniMapOnCanvas } = useLocalConfig();
    const { isMd: isDesktop } = useBreakpoint('md');
    // Sur ordinateur, elle partage le bas du canevas avec la barre d'outils.
    const miniMapTient = useStore(({ width }) => width >= LARGEUR_MINI_MAP);
    const [highlightOverlappingTables, setHighlightOverlappingTables] =
        useState(false);
    const {
        fitView,
        setOverlapGraph,
        overlapGraph,
        showFilter,
        setShowFilter,
        setEditTableModeTable,
        tempFloatingEdge,
        endFloatingEdgeCreation,
        hoveringTableId,
        hideCreateRelationshipNode,
        closeRelationshipPopover,
        events: canvasEvents,
    } = useCanvas();
    const {
        filter,
        loading: filterLoading,
        hasActiveFilter,
        resetFilter,
    } = useDiagramFilter();
    const { checkIfNewTable } = useDiff();

    const shouldForceShowTable = useCallback(
        (tableId: string) => {
            return checkIfNewTable({ tableId });
        },
        [checkIfNewTable]
    );

    const [isInitialLoadingNodes, setIsInitialLoadingNodes] = useState(true);

    const [nodes, setNodes, onNodesChange] = useNodesState<NodeType>(
        initialTables.map((table) =>
            tableToTableNode(table, {
                filter,
                databaseType,
                filterLoading,
                showDBViews,
                forceShow: shouldForceShowTable(table.id),
                isRelationshipCreatingTarget: false,
            })
        )
    );
    const [edges, setEdges, onEdgesChange] =
        useEdgesState<EdgeType>(initialEdges);

    // Table qu'un autre est en train de déplacer : sa place du moment. Un
    // message plus vieux que la disposition affichée ne compte plus.
    const placeDuGeste = useCallback(
        (idTable: string) => {
            const geste = gestes.lire().get(idTable);
            return geste &&
                numeroSchema() !== undefined &&
                geste.numero >= numeroDisposition(idTable)
                ? { x: geste.x, y: geste.y }
                : undefined;
        },
        [gestes, numeroSchema, numeroDisposition]
    );
    useEffect(
        () =>
            gestes.abonner(() =>
                setNodes((precedents) => {
                    let change = false;
                    const suivants = precedents.map((node) => {
                        if (node.type !== 'table' || node.dragging) {
                            return node;
                        }
                        const { x, y } =
                            placeDuGeste(node.id) ?? node.data.table;
                        if (node.position.x === x && node.position.y === y) {
                            return node;
                        }
                        change = true;
                        return { ...node, position: { x, y } };
                    });
                    return change ? suivants : precedents;
                })
            ),
        [gestes, placeDuGeste, setNodes]
    );

    const [snapToGridEnabled, setSnapToGridEnabled] = useState(false);

    const [cursorPosition, setCursorPosition] = useState<{
        x: number;
        y: number;
    } | null>(null);

    useEffect(() => {
        setIsInitialLoadingNodes(true);
    }, [initialTables]);

    useEffect(() => {
        const initialNodes = initialTables.map((table) =>
            tableToTableNode(table, {
                filter,
                databaseType,
                filterLoading,
                showDBViews,
                forceShow: shouldForceShowTable(table.id),
                isRelationshipCreatingTarget: false,
            })
        );
        if (equal(initialNodes, nodes)) {
            setIsInitialLoadingNodes(false);
        }
    }, [
        initialTables,
        nodes,
        filter,
        databaseType,
        filterLoading,
        showDBViews,
        shouldForceShowTable,
    ]);

    // Par une ref : prendre ou rendre la main ne doit pas recadrer la vue.
    const readonlyRef = useRef(readonly);
    readonlyRef.current = readonly;
    useEffect(() => {
        if (!isInitialLoadingNodes) {
            debounce(() => {
                fitView({
                    duration: 200,
                    padding: margesCadrage(readonlyRef.current),
                    maxZoom: 0.8,
                });
            }, 500)();
        }
    }, [isInitialLoadingNodes, fitView]);

    useEffect(() => {
        // Force React Flow to re-register handles for all table nodes
        // This ensures handles exist before edges reference them
        const tableNodeIds = tables.map((t) => t.id);
        if (tableNodeIds.length > 0) {
            updateNodeInternals(tableNodeIds);
        }

        // Delay edge creation to ensure handles are registered
        const timeoutId = setTimeout(() => {
            const targetIndexes: Record<string, number> = relationships.reduce(
                (acc, relationship) => {
                    acc[
                        `${relationship.targetTableId}${relationship.targetFieldId}`
                    ] = 0;
                    return acc;
                },
                {} as Record<string, number>
            );

            const targetDepIndexes: Record<string, number> =
                dependencies.reduce(
                    (acc, dep) => {
                        acc[dep.tableId] = 0;
                        return acc;
                    },
                    {} as Record<string, number>
                );

            setEdges((prevEdges) => {
                // Create a map of previous edge states to preserve selection
                const prevEdgeStates = new Map(
                    prevEdges.map((edge) => [
                        edge.id,
                        { selected: edge.selected, animated: edge.animated },
                    ])
                );

                return [
                    ...relationships.map(
                        (relationship): RelationshipEdgeType => {
                            const prevState = prevEdgeStates.get(
                                relationship.id
                            );
                            return {
                                id: relationship.id,
                                source: relationship.sourceTableId,
                                target: relationship.targetTableId,
                                sourceHandle: `${LEFT_HANDLE_ID_PREFIX}${relationship.sourceFieldId}`,
                                targetHandle: `${TARGET_ID_PREFIX}${targetIndexes[`${relationship.targetTableId}${relationship.targetFieldId}`]++}_${relationship.targetFieldId}`,
                                type: 'relationship-edge',
                                data: { relationship },
                                selected: prevState?.selected ?? false,
                                animated: prevState?.animated ?? false,
                            };
                        }
                    ),
                    ...dependencies.map((dep): DependencyEdgeType => {
                        const prevState = prevEdgeStates.get(dep.id);
                        return {
                            id: dep.id,
                            source: dep.dependentTableId,
                            target: dep.tableId,
                            sourceHandle: `${TOP_SOURCE_HANDLE_ID_PREFIX}${dep.dependentTableId}`,
                            targetHandle: `${TARGET_DEP_PREFIX}${targetDepIndexes[dep.tableId]++}_${dep.tableId}`,
                            type: 'dependency-edge',
                            data: { dependency: dep },
                            hidden: !showDBViews,
                            selected: prevState?.selected ?? false,
                            animated: prevState?.animated ?? false,
                        };
                    }),
                ];
            });
        }, 100); // Delay to let handles register after updateNodeInternals

        return () => clearTimeout(timeoutId);
    }, [
        relationships,
        dependencies,
        setEdges,
        showDBViews,
        tables,
        updateNodeInternals,
    ]);

    useEffect(() => {
        const selectedNodesIds = nodes
            .filter((node) => node.selected)
            .map((node) => node.id);

        if (equal(selectedNodesIds, selectedTableIds)) {
            return;
        }

        setSelectedTableIds(selectedNodesIds);
    }, [nodes, setSelectedTableIds, selectedTableIds]);

    useEffect(() => {
        selectionner(
            selectedTableIds.find((id) =>
                tables.some((table) => table.id === id)
            ) ?? null
        );
    }, [selectedTableIds, tables, selectionner]);

    useEffect(() => {
        const selectedEdgesIds = edges
            .filter((edge) => edge.selected)
            .map((edge) => edge.id);

        if (equal(selectedEdgesIds, selectedRelationshipIds)) {
            return;
        }

        setSelectedRelationshipIds(selectedEdgesIds);
    }, [edges, setSelectedRelationshipIds, selectedRelationshipIds]);

    useEffect(() => {
        const selectedTableIdsSet = new Set(selectedTableIds);
        const selectedRelationshipIdsSet = new Set(selectedRelationshipIds);

        setEdges((prevEdges) => {
            // Check if any edge needs updating
            let hasChanges = false;

            const newEdges = prevEdges
                .filter((e) => e.type !== 'temp-floating-edge')
                .map((edge): EdgeType => {
                    const shouldBeHighlighted =
                        selectedRelationshipIdsSet.has(edge.id) ||
                        selectedTableIdsSet.has(edge.source) ||
                        selectedTableIdsSet.has(edge.target);

                    const currentHighlighted =
                        (edge as Exclude<EdgeType, TempFloatingEdgeType>).data
                            ?.highlighted ?? false;
                    const currentAnimated = edge.animated ?? false;
                    const currentZIndex = edge.zIndex ?? 0;

                    // Skip if no changes needed
                    if (
                        currentHighlighted === shouldBeHighlighted &&
                        currentAnimated === shouldBeHighlighted &&
                        currentZIndex ===
                            (shouldBeHighlighted
                                ? HIGHLIGHTED_EDGE_Z_INDEX
                                : DEFAULT_EDGE_Z_INDEX)
                    ) {
                        return edge;
                    }

                    hasChanges = true;

                    if (edge.type === 'dependency-edge') {
                        const dependencyEdge = edge as DependencyEdgeType;
                        return {
                            ...dependencyEdge,
                            data: {
                                ...dependencyEdge.data!,
                                highlighted: shouldBeHighlighted,
                            },
                            animated: shouldBeHighlighted,
                            zIndex: shouldBeHighlighted
                                ? HIGHLIGHTED_EDGE_Z_INDEX
                                : DEFAULT_EDGE_Z_INDEX,
                        };
                    } else {
                        const relationshipEdge = edge as RelationshipEdgeType;
                        return {
                            ...relationshipEdge,
                            data: {
                                ...relationshipEdge.data!,
                                highlighted: shouldBeHighlighted,
                            },
                            animated: shouldBeHighlighted,
                            zIndex: shouldBeHighlighted
                                ? HIGHLIGHTED_EDGE_Z_INDEX
                                : DEFAULT_EDGE_Z_INDEX,
                        };
                    }
                });

            return hasChanges ? newEdges : prevEdges;
        });
    }, [selectedRelationshipIds, selectedTableIds, setEdges]);

    useEffect(() => {
        // Compute target edge counts per field (same logic as edge creation)
        // This ensures handle creation is synchronized with edge indices
        const targetEdgeCountsByField: Record<string, number> = {};
        relationships.forEach((rel) => {
            const fieldId = rel.targetFieldId;
            targetEdgeCountsByField[fieldId] =
                (targetEdgeCountsByField[fieldId] || 0) + 1;
        });

        setNodes((prevNodes) => {
            const prevNodesById = new Map(
                prevNodes.map((node) => [node.id, node])
            );
            // Le schéma peut changer à tout moment (temps réel) : ne pas lâcher
            // ce que l'utilisateur a sélectionné ou déplace.
            const enMain = (id: string) => {
                const prevNode = prevNodesById.get(id);
                return {
                    ...(prevNode?.selected ? { selected: true } : {}),
                    ...(prevNode?.dragging
                        ? { dragging: true, position: prevNode.position }
                        : {}),
                };
            };
            const newNodes = [
                ...tables.map((table) => {
                    const isOverlapping =
                        (overlapGraph.graph.get(table.id) ?? []).length > 0;

                    // Get target edge counts for this table's fields
                    const tableTargetEdgeCounts: Record<string, number> = {};
                    table.fields.forEach((field) => {
                        if (targetEdgeCountsByField[field.id]) {
                            tableTargetEdgeCounts[field.id] =
                                targetEdgeCountsByField[field.id];
                        }
                    });

                    const node = tableToTableNode(table, {
                        filter,
                        databaseType,
                        filterLoading,
                        showDBViews,
                        forceShow: shouldForceShowTable(table.id),
                        isRelationshipCreatingTarget: false,
                        targetEdgeCounts: tableTargetEdgeCounts,
                    });

                    // Check if table uses the highlighted custom type
                    let hasHighlightedCustomType = false;
                    if (highlightedCustomType) {
                        hasHighlightedCustomType = table.fields.some(
                            (field) =>
                                field.type.name === highlightedCustomType.name
                        );
                    }

                    const geste = placeDuGeste(table.id);
                    return {
                        ...node,
                        ...(geste ? { position: geste } : {}),
                        ...enMain(table.id),
                        ...(deplacementInterdit ? { draggable: false } : {}),
                        data: {
                            ...node.data,
                            isOverlapping,
                            highlightOverlappingTables,
                            hasHighlightedCustomType,
                        },
                    };
                }),
                ...areas.map((area) => ({
                    ...areaToAreaNode(area, {
                        tables,
                        filter,
                        databaseType,
                        filterLoading,
                    }),
                    ...enMain(area.id),
                    // Elle emporterait ses tables.
                    ...(deplacementInterdit &&
                    tables.some(({ parentAreaId }) => parentAreaId === area.id)
                        ? { draggable: false }
                        : {}),
                })),
                ...notes.map((note) => ({
                    ...noteToNoteNode(note),
                    ...enMain(note.id),
                })),
                ...prevNodes.filter(
                    (n) =>
                        n.type === 'temp-cursor' ||
                        n.type === 'create-relationship'
                ),
            ];

            // Check if nodes actually changed
            if (equal(prevNodes, newNodes)) {
                return prevNodes;
            }

            return newNodes;
        });
    }, [
        tables,
        areas,
        notes,
        setNodes,
        filter,
        databaseType,
        overlapGraph.lastUpdated,
        overlapGraph.graph,
        highlightOverlappingTables,
        highlightedCustomType,
        filterLoading,
        showDBViews,
        shouldForceShowTable,
        relationships,
        placeDuGeste,
        deplacementInterdit,
    ]);

    // Surgical update for relationship creation target highlighting
    // This avoids expensive full node recalculation when only the visual state changes
    useEffect(() => {
        setNodes((nds) => {
            let hasChanges = false;
            const updatedNodes = nds.map((node) => {
                if (node.type !== 'table') return node;

                const shouldBeTarget =
                    !!tempFloatingEdge?.sourceNodeId &&
                    node.id !== tempFloatingEdge.sourceNodeId;
                const isCurrentlyTarget =
                    node.data.isRelationshipCreatingTarget ?? false;

                if (shouldBeTarget !== isCurrentlyTarget) {
                    hasChanges = true;
                    return {
                        ...node,
                        data: {
                            ...node.data,
                            isRelationshipCreatingTarget: shouldBeTarget,
                        },
                    };
                }
                return node;
            });

            return hasChanges ? updatedNodes : nds;
        });
    }, [tempFloatingEdge?.sourceNodeId, setNodes]);

    const prevFilter = useRef<DiagramFilter | undefined>(undefined);
    const prevShowDBViews = useRef<boolean>(showDBViews);
    useEffect(() => {
        if (
            !equal(filter, prevFilter.current) ||
            showDBViews !== prevShowDBViews.current
        ) {
            debounce(() => {
                const overlappingTablesInDiagram = findOverlappingTables({
                    tables: tables.filter(
                        (table) =>
                            filterTable({
                                table: {
                                    id: table.id,
                                    schema: table.schema,
                                },
                                filter,
                                options: {
                                    defaultSchema: defaultSchemas[databaseType],
                                },
                            }) && (showDBViews ? true : !table.isView)
                    ),
                });
                setOverlapGraph(overlappingTablesInDiagram);
                fitView({
                    duration: 500,
                    padding: margesCadrage(readonly),
                    maxZoom: 0.8,
                });
            }, 500)();
            prevFilter.current = filter;
            prevShowDBViews.current = showDBViews;
        }
    }, [
        filter,
        fitView,
        tables,
        setOverlapGraph,
        databaseType,
        showDBViews,
        readonly,
    ]);

    useEffect(() => {
        const checkParentAreas = () => {
            const visibleTables = nodes
                .filter((node) => node.type === 'table' && !node.hidden)
                .map((node) => (node as TableNodeType).data.table);
            const visibleAreas = nodes
                .filter((node) => node.type === 'area' && !node.hidden)
                .map((node) => (node as AreaNodeType).data.area);

            const updatedTables = updateTablesParentAreas(
                visibleTables,
                visibleAreas
            );
            const needsUpdate: Array<{
                id: string;
                parentAreaId: string | null;
            }> = [];

            updatedTables.forEach((newTable, index) => {
                const oldTable = visibleTables[index];
                if (
                    oldTable &&
                    (!!newTable.parentAreaId || !!oldTable.parentAreaId) &&
                    newTable.parentAreaId !== oldTable.parentAreaId
                ) {
                    needsUpdate.push({
                        id: newTable.id,
                        parentAreaId: newTable.parentAreaId || null,
                    });
                }
            });

            if (needsUpdate.length > 0) {
                updateTablesState(
                    (currentTables) =>
                        currentTables.map((table) => {
                            const update = needsUpdate.find(
                                (u) => u.id === table.id
                            );
                            if (update) {
                                return {
                                    id: table.id,
                                    parentAreaId: update.parentAreaId,
                                };
                            }
                            return table;
                        }),
                    { updateHistory: false }
                );
            }
        };

        const timeout = setTimeout(checkParentAreas, 300);
        // Sinon un ancien appel réécrirait des tables périmées.
        return () => clearTimeout(timeout);
    }, [nodes, updateTablesState]);

    const onConnectHandler = useCallback(
        async (params: AddEdgeParams) => {
            if (
                params.sourceHandle?.startsWith?.(
                    TOP_SOURCE_HANDLE_ID_PREFIX
                ) ||
                params.sourceHandle?.startsWith?.(
                    BOTTOM_SOURCE_HANDLE_ID_PREFIX
                )
            ) {
                const tableId = params.target;
                const dependentTableId = params.source;

                createDependency({
                    tableId,
                    dependentTableId,
                });

                return;
            }

            const sourceTableId = params.source;
            const targetTableId = params.target;
            const sourceFieldId = params.sourceHandle?.split('_')?.pop() ?? '';
            const targetFieldId = params.targetHandle?.split('_')?.pop() ?? '';
            const sourceField = getField(sourceTableId, sourceFieldId);
            const targetField = getField(targetTableId, targetFieldId);

            if (!sourceField || !targetField) {
                return;
            }

            if (
                !areFieldTypesLinkable(
                    sourceField.type,
                    targetField.type,
                    databaseType
                )
            ) {
                toast({
                    title: 'Field types are not compatible',
                    variant: 'destructive',
                    description:
                        'Relationships can only be created between compatible field types',
                });
                return;
            }

            createRelationship({
                sourceTableId,
                targetTableId,
                sourceFieldId,
                targetFieldId,
            });
        },
        [createRelationship, createDependency, getField, toast, databaseType]
    );

    const onEdgesChangeHandler: OnEdgesChange<EdgeType> = useCallback(
        (changes) => {
            let changesToApply = changes;

            if (readonly) {
                changesToApply = changesToApply.filter(
                    (change) => change.type !== 'remove'
                );
            }

            const removeChanges: NodeRemoveChange[] = changesToApply.filter(
                (change) => change.type === 'remove'
            ) as NodeRemoveChange[];

            const edgesToRemove = removeChanges
                .map((change) => getEdge(change.id) as EdgeType | undefined)
                .filter((edge) => !!edge);

            const relationshipsToRemove: string[] = (
                edgesToRemove.filter(
                    (edge) => edge?.type === 'relationship-edge'
                ) as RelationshipEdgeType[]
            ).map((edge) => edge?.data?.relationship?.id as string);

            const dependenciesToRemove: string[] = (
                edgesToRemove.filter(
                    (edge) => edge?.type === 'dependency-edge'
                ) as DependencyEdgeType[]
            ).map((edge) => edge?.data?.dependency?.id as string);

            if (relationshipsToRemove.length > 0) {
                removeRelationships(relationshipsToRemove);
                if (isApiConfigured()) {
                    // Mode API : l'arête ne disparaît qu'avec la relation, une
                    // fois la suppression acceptée par le serveur (les arêtes
                    // suivent la liste des relations). Refusée, elle reste.
                    changesToApply = changesToApply.filter(
                        (change) =>
                            change.type !== 'remove' ||
                            !relationshipsToRemove.includes(change.id)
                    );
                }
            }

            if (dependenciesToRemove.length > 0) {
                removeDependencies(dependenciesToRemove);
            }

            return onEdgesChange(changesToApply);
        },
        [
            getEdge,
            onEdgesChange,
            removeRelationships,
            removeDependencies,
            readonly,
        ]
    );

    const updateOverlappingGraphOnChanges = useCallback(
        ({
            positionChanges,
            sizeChanges,
        }: {
            positionChanges: NodePositionChange[];
            sizeChanges: NodeDimensionChange[];
        }) => {
            if (positionChanges.length > 0 || sizeChanges.length > 0) {
                let newOverlappingGraph: Graph<string> = overlapGraph;

                for (const change of positionChanges) {
                    const node = getNode(change.id) as NodeType;
                    if (!node) {
                        continue;
                    }

                    if (node.type !== 'table') {
                        continue;
                    }

                    newOverlappingGraph = findTableOverlapping(
                        { node: node as TableNodeType },
                        {
                            nodes: nodes.filter(
                                (node) => !node.hidden && node.type === 'table'
                            ) as TableNodeType[],
                        },
                        newOverlappingGraph
                    );
                }

                for (const change of sizeChanges) {
                    const node = getNode(change.id) as NodeType;
                    if (!node) {
                        continue;
                    }

                    if (node.type !== 'table') {
                        continue;
                    }

                    newOverlappingGraph = findTableOverlapping(
                        { node: node as TableNodeType },
                        {
                            nodes: nodes.filter(
                                (node) => !node.hidden && node.type === 'table'
                            ) as TableNodeType[],
                        },
                        newOverlappingGraph
                    );
                }

                setOverlapGraph(newOverlappingGraph);
            }
        },
        [nodes, overlapGraph, setOverlapGraph, getNode]
    );

    const updateOverlappingGraphOnChangesDebounced = debounce(
        updateOverlappingGraphOnChanges,
        200
    );

    const findRelevantNodesChanges = useCallback(
        (changes: NodeChange<NodeType>[], type: NodeType['type']) => {
            const relevantChanges = changes.filter((change) => {
                if (
                    (change.type === 'position' &&
                        !change.dragging &&
                        change.position?.x !== undefined &&
                        change.position?.y !== undefined &&
                        !isNaN(change.position.x) &&
                        !isNaN(change.position.y)) ||
                    (change.type === 'dimensions' && change.resizing) ||
                    change.type === 'remove'
                ) {
                    const node = getNode(change.id);
                    if (!node) {
                        return false;
                    }

                    if (node.type !== type) {
                        return false;
                    }

                    return true;
                }

                return false;
            });

            const positionChanges: NodePositionChange[] =
                relevantChanges.filter(
                    (change) =>
                        change.type === 'position' &&
                        !change.dragging &&
                        change.position?.x !== undefined &&
                        change.position?.y !== undefined &&
                        !isNaN(change.position.x) &&
                        !isNaN(change.position.y)
                ) as NodePositionChange[];

            const removeChanges: NodeRemoveChange[] = relevantChanges.filter(
                (change) => change.type === 'remove'
            ) as NodeRemoveChange[];

            const sizeChanges: NodeDimensionChange[] = relevantChanges.filter(
                (change) => change.type === 'dimensions' && change.resizing
            ) as NodeDimensionChange[];

            return {
                positionChanges,
                removeChanges,
                sizeChanges,
            };
        },
        [getNode]
    );

    const deleteTable = useDeleteTable();

    // Touche Suppr / Retour arrière. En mode API, les tables ne passent pas par
    // les changements `remove` de React Flow (updateTablesState, sans accord du
    // serveur) : elles sont retirées de la sélection et supprimées via
    // useDeleteTable, l'une après l'autre. Les relations qui touchent ces tables
    // sont retirées de la sélection aussi : elles partent avec la table, après
    // l'accord du serveur (RG-13, CU 2.4 et CU 2.5).
    const onBeforeDeleteHandler: OnBeforeDelete<NodeType, EdgeType> =
        useCallback(
            async ({ nodes: nodesToDelete, edges: edgesToDelete }) => {
                if (readonly) {
                    return false;
                }
                if (!isApiConfigured()) {
                    return true;
                }

                const tableIds = nodesToDelete
                    .filter((node) => node.type === 'table')
                    .map((node) => node.id);
                if (tableIds.length === 0) {
                    return true;
                }

                // Sans attendre : la boîte de confirmation ne doit pas bloquer
                // la suppression du reste de la sélection.
                void (async () => {
                    for (const tableId of tableIds) {
                        await deleteTable(tableId);
                    }
                })();

                return {
                    nodes: nodesToDelete.filter(
                        (node) => !tableIds.includes(node.id)
                    ),
                    edges: edgesToDelete.filter(
                        (edge) =>
                            !tableIds.includes(edge.source) &&
                            !tableIds.includes(edge.target)
                    ),
                };
            },
            [readonly, deleteTable]
        );

    const onNodesChangeHandler: OnNodesChange<NodeType> = useCallback(
        (changes) => {
            let changesToApply = changes;

            if (readonly) {
                changesToApply = changesToApply.filter(
                    (change) => change.type !== 'remove'
                );
            }

            // Handle area drag changes - add child table movements for visual feedback only
            const areaDragChanges = changesToApply.filter((change) => {
                if (change.type === 'position') {
                    const node = getNode(change.id);
                    return node?.type === 'area' && change.dragging;
                }
                return false;
            }) as NodePositionChange[];

            // Add visual position changes for child tables during area dragging
            if (areaDragChanges.length > 0) {
                const additionalChanges: NodePositionChange[] = [];

                areaDragChanges.forEach((areaChange) => {
                    const currentArea = areas.find(
                        (a) => a.id === areaChange.id
                    );
                    if (currentArea && areaChange.position) {
                        const deltaX = areaChange.position.x - currentArea.x;
                        const deltaY = areaChange.position.y - currentArea.y;

                        // Find child tables and create visual position changes
                        const childTables = tables.filter(
                            (table) => table.parentAreaId === areaChange.id
                        );

                        childTables.forEach((table) => {
                            additionalChanges.push({
                                id: table.id,
                                type: 'position',
                                position: {
                                    x: table.x + deltaX,
                                    y: table.y + deltaY,
                                },
                                dragging: true,
                            });
                        });
                    }
                });

                // Add visual changes to React Flow
                changesToApply = [...changesToApply, ...additionalChanges];
            }

            // Temps réel : les autres voient le geste.
            const tablesEnMain = changesToApply.flatMap((change) =>
                change.type === 'position' &&
                change.dragging &&
                change.position &&
                getNode(change.id)?.type === 'table'
                    ? [{ id: change.id, ...change.position }]
                    : []
            );
            if (tablesEnMain.length > 0) {
                deplacer(tablesEnMain);
            }
            const lachees = changesToApply.filter(
                (change) =>
                    change.type === 'position' && change.dragging === false
            ) as NodePositionChange[];
            if (lachees.length > 0) {
                relacher();
            }

            // First, detect area changes
            const {
                positionChanges: areaPositionChanges,
                removeChanges: areaRemoveChanges,
                sizeChanges: areaSizeChanges,
            } = findRelevantNodesChanges(changesToApply, 'area');

            // Then, detect note changes
            const {
                positionChanges: notePositionChanges,
                removeChanges: noteRemoveChanges,
                sizeChanges: noteSizeChanges,
            } = findRelevantNodesChanges(changesToApply, 'note');

            // Then, detect table changes
            const { positionChanges, removeChanges, sizeChanges } =
                findRelevantNodesChanges(changesToApply, 'table');

            // Calculate child table movements from area position changes
            const childTableMovements: Map<
                string,
                { deltaX: number; deltaY: number }
            > = new Map();
            if (
                areaPositionChanges.length > 0 &&
                areaSizeChanges.length === 0
            ) {
                areaPositionChanges.forEach((change) => {
                    if (change.type === 'position' && change.position) {
                        const currentArea = areas.find(
                            (a) => a.id === change.id
                        );
                        if (currentArea) {
                            const deltaX = change.position.x - currentArea.x;
                            const deltaY = change.position.y - currentArea.y;

                            const childTables = getTablesInArea(
                                change.id,
                                tables
                            );
                            childTables.forEach((table) => {
                                childTableMovements.set(table.id, {
                                    deltaX,
                                    deltaY,
                                });
                            });
                        }
                    }
                });
            }

            // Apply all table updates in a single call
            if (
                positionChanges.length > 0 ||
                removeChanges.length > 0 ||
                sizeChanges.length > 0 ||
                childTableMovements.size > 0 ||
                areaRemoveChanges.length > 0
            ) {
                updateTablesState(
                    (currentTables) => {
                        const updatedTables = currentTables
                            .map((currentTable) => {
                                // Handle area removal - clear parentAreaId
                                const removedArea = areaRemoveChanges.find(
                                    (change) =>
                                        change.id === currentTable.parentAreaId
                                );
                                if (removedArea) {
                                    return {
                                        ...currentTable,
                                        parentAreaId: null,
                                    };
                                }

                                // Handle direct table changes
                                const positionChange = positionChanges.find(
                                    (change) => change.id === currentTable.id
                                );
                                const sizeChange = sizeChanges.find(
                                    (change) => change.id === currentTable.id
                                );

                                // Handle child table movement from area drag
                                const areaMovement = childTableMovements.get(
                                    currentTable.id
                                );

                                if (
                                    positionChange ||
                                    sizeChange ||
                                    areaMovement
                                ) {
                                    const x = positionChange?.position?.x;
                                    const y = positionChange?.position?.y;

                                    return {
                                        ...currentTable,
                                        ...(positionChange &&
                                        x !== undefined &&
                                        y !== undefined &&
                                        !isNaN(x) &&
                                        !isNaN(y)
                                            ? {
                                                  x,
                                                  y,
                                              }
                                            : {}),
                                        ...(areaMovement && !positionChange
                                            ? {
                                                  x:
                                                      currentTable.x +
                                                      areaMovement.deltaX,
                                                  y:
                                                      currentTable.y +
                                                      areaMovement.deltaY,
                                              }
                                            : {}),
                                        ...(sizeChange
                                            ? {
                                                  width:
                                                      sizeChange.dimensions
                                                          ?.width ??
                                                      currentTable.width,
                                              }
                                            : {}),
                                    };
                                }
                                return currentTable;
                            })
                            .filter(
                                (table) =>
                                    !removeChanges.some(
                                        (change) => change.id === table.id
                                    )
                            );

                        return updatedTables;
                    },
                    {
                        updateHistory:
                            positionChanges.length > 0 ||
                            removeChanges.length > 0 ||
                            sizeChanges.length > 0,
                    }
                );
            }

            updateOverlappingGraphOnChangesDebounced({
                positionChanges,
                sizeChanges,
            });

            if (
                areaPositionChanges.length > 0 ||
                areaRemoveChanges.length > 0 ||
                areaSizeChanges.length > 0
            ) {
                const areasUpdates: Record<string, Partial<Area>> = {};
                // Handle area position changes (child tables already moved above)
                areaPositionChanges.forEach((change) => {
                    if (change.type === 'position' && change.position) {
                        areasUpdates[change.id] = {
                            ...areasUpdates[change.id],
                            x: change.position.x,
                            y: change.position.y,
                        };
                    }
                });

                // Handle area size changes
                areaSizeChanges.forEach((change) => {
                    if (change.type === 'dimensions' && change.dimensions) {
                        areasUpdates[change.id] = {
                            ...areasUpdates[change.id],
                            width: change.dimensions.width,
                            height: change.dimensions.height,
                        };
                    }
                });

                // Handle area removal (child tables parentAreaId already cleared above)
                areaRemoveChanges.forEach((change) => {
                    removeArea(change.id);
                    delete areasUpdates[change.id];
                });

                // Apply area updates to storage
                if (Object.keys(areasUpdates).length > 0) {
                    for (const [id, updates] of Object.entries(areasUpdates)) {
                        updateArea(id, updates);
                    }
                }
            }

            // Handle note changes
            if (
                notePositionChanges.length > 0 ||
                noteRemoveChanges.length > 0 ||
                noteSizeChanges.length > 0
            ) {
                const notesUpdates: Record<string, Partial<Note>> = {};
                // Handle note position changes
                notePositionChanges.forEach((change) => {
                    if (change.type === 'position' && change.position) {
                        notesUpdates[change.id] = {
                            ...notesUpdates[change.id],
                            x: change.position.x,
                            y: change.position.y,
                        };
                    }
                });

                // Handle note size changes
                noteSizeChanges.forEach((change) => {
                    if (change.type === 'dimensions' && change.dimensions) {
                        notesUpdates[change.id] = {
                            ...notesUpdates[change.id],
                            width: change.dimensions.width,
                            height: change.dimensions.height,
                        };
                    }
                });

                // Handle note removal
                noteRemoveChanges.forEach((change) => {
                    removeNote(change.id);
                    delete notesUpdates[change.id];
                });

                // Apply note updates to storage
                if (Object.keys(notesUpdates).length > 0) {
                    for (const [id, updates] of Object.entries(notesUpdates)) {
                        updateNote(id, updates);
                    }
                }
            }

            // Les tables d'une zone lâchée ne sont plus en main non plus.
            const idsLaches = new Set(lachees.map(({ id }) => id));
            return onNodesChange([
                ...changesToApply,
                ...tables
                    .filter(
                        ({ id, parentAreaId }) =>
                            parentAreaId &&
                            idsLaches.has(parentAreaId) &&
                            !idsLaches.has(id)
                    )
                    .map(
                        ({ id }): NodePositionChange => ({
                            id,
                            type: 'position',
                            dragging: false,
                        })
                    ),
            ]);
        },
        [
            deplacer,
            relacher,
            onNodesChange,
            updateTablesState,
            updateOverlappingGraphOnChangesDebounced,
            findRelevantNodesChanges,
            updateArea,
            removeArea,
            updateNote,
            removeNote,
            readonly,
            tables,
            areas,
            getNode,
        ]
    );

    // React Flow ne signale pas la fin d'un geste interrompu : table tenue
    // supprimée par un autre, deuxième doigt posé. Les tables resteraient en
    // main, sans être enregistrées ni suivre les autres.
    const surChangementRef = useRef(onNodesChangeHandler);
    useEffect(() => {
        surChangementRef.current = onNodesChangeHandler;
    }, [onNodesChangeHandler]);
    useEffect(() => {
        let minuteur: ReturnType<typeof setTimeout> | undefined;
        const surAppui = () => clearTimeout(minuteur);
        const surFin = () => {
            clearTimeout(minuteur);
            minuteur = setTimeout(() => {
                const enMain = getNodes().filter(({ dragging }) => dragging);
                if (enMain.length > 0) {
                    surChangementRef.current(
                        enMain.map(({ id, position }) => ({
                            id,
                            type: 'position',
                            position,
                            dragging: false,
                        }))
                    );
                }
            }, 100);
        };
        window.addEventListener('pointerdown', surAppui, true);
        window.addEventListener('pointerup', surFin, true);
        window.addEventListener('pointercancel', surFin, true);
        return () => {
            clearTimeout(minuteur);
            window.removeEventListener('pointerdown', surAppui, true);
            window.removeEventListener('pointerup', surFin, true);
            window.removeEventListener('pointercancel', surFin, true);
        };
    }, [getNodes]);

    const eventConsumer = useCallback(
        (event: ChartDBEvent) => {
            let newOverlappingGraph: Graph<string> = overlapGraph;
            if (event.action === 'add_tables') {
                for (const table of event.data.tables) {
                    const node = getNode(table.id) as TableNodeType | undefined;
                    if (!node) {
                        // Pas encore sur le canevas.
                        continue;
                    }
                    newOverlappingGraph = findTableOverlapping(
                        { node },
                        {
                            nodes: nodes.filter(
                                (node) => !node.hidden && node.type === 'table'
                            ) as TableNodeType[],
                        },
                        overlapGraph
                    );
                }

                setOverlapGraph(newOverlappingGraph);
            } else if (event.action === 'remove_tables') {
                for (const tableId of event.data.tableIds) {
                    newOverlappingGraph = removeVertex(
                        newOverlappingGraph,
                        tableId
                    );
                }

                setOverlapGraph(newOverlappingGraph);
            } else if (
                event.action === 'update_table' &&
                event.data.table.width
            ) {
                const node = getNode(event.data.id) as TableNodeType;

                const measured = {
                    ...node.measured,
                    width: event.data.table.width,
                };

                newOverlappingGraph = findTableOverlapping(
                    {
                        node: {
                            ...node,
                            measured,
                        },
                    },
                    {
                        nodes: nodes.filter(
                            (node) => !node.hidden && node.type === 'table'
                        ) as TableNodeType[],
                    },
                    overlapGraph
                );
                setOverlapGraph(newOverlappingGraph);

                setTimeout(() => {
                    setNodes((prevNodes) =>
                        prevNodes.map((n) => {
                            if (n.id === event.data.id) {
                                return {
                                    ...n,
                                    measured,
                                };
                            }

                            return n;
                        })
                    );
                }, 0);
            } else if (
                event.action === 'add_field' ||
                event.action === 'remove_field'
            ) {
                const node = getNode(event.data.tableId) as TableNodeType;

                const measured = {
                    ...(node.measured ?? {}),
                    height: calcTableHeight({
                        ...node.data.table,
                        fields: event.data.fields,
                    }),
                };

                newOverlappingGraph = findTableOverlapping(
                    {
                        node: {
                            ...node,
                            measured,
                        },
                    },
                    {
                        nodes: nodes.filter(
                            (node) => !node.hidden && node.type === 'table'
                        ) as TableNodeType[],
                    },
                    overlapGraph
                );
                setOverlapGraph(newOverlappingGraph);
            } else if (event.action === 'load_diagram') {
                const diagramTables = event.data.diagram.tables ?? [];
                const overlappingTablesInDiagram = findOverlappingTables({
                    tables: diagramTables.filter(
                        (table) =>
                            filterTable({
                                table: {
                                    id: table.id,
                                    schema: table.schema,
                                },
                                filter,
                                options: {
                                    defaultSchema: defaultSchemas[databaseType],
                                },
                            }) && (showDBViews ? true : !table.isView)
                    ),
                });
                setOverlapGraph(overlappingTablesInDiagram);
            }
        },
        [
            overlapGraph,
            setOverlapGraph,
            getNode,
            nodes,
            filter,
            setNodes,
            databaseType,
            showDBViews,
        ]
    );

    events.useSubscription(eventConsumer);

    const isLoadingDOM =
        tables.length > 0 ? !getInternalNode(tables[0].id) : false;

    const hasOverlappingTables = useMemo(
        () =>
            Array.from(overlapGraph.graph).some(
                ([, value]) => value.length > 0
            ),
        [overlapGraph]
    );

    // Check if all tables are hidden due to filtering
    // Derived from filter state directly (not nodes) for better performance
    const allTablesHiddenByFilter = useMemo(() => {
        if (!hasActiveFilter || tables.length === 0 || filterLoading) {
            return false;
        }
        // Check if any table passes the filter
        const visibleTableCount = tables.filter((table) =>
            filterTable({
                table: { id: table.id, schema: table.schema },
                filter,
                options: { defaultSchema: defaultSchemas[databaseType] },
            })
        ).length;
        return visibleTableCount === 0;
    }, [hasActiveFilter, tables, filter, databaseType, filterLoading]);

    const pulseOverlappingTables = useCallback(() => {
        setHighlightOverlappingTables(true);
        setTimeout(() => setHighlightOverlappingTables(false), 600);
    }, []);

    const containerRef = useRef<HTMLDivElement>(null);
    const exitEditTableMode = useCallback(
        () => setEditTableModeTable(null),
        [setEditTableModeTable]
    );
    useClickAway(containerRef, exitEditTableMode);
    useClickAway(containerRef, hideCreateRelationshipNode);

    const shiftPressed = useKeyPress('Shift');
    const operatingSystem = getOperatingSystem();

    useHotkeys(
        operatingSystem === 'mac' ? 'meta+f' : 'ctrl+f',
        () => {
            setShowFilter((prev) => !prev);
        },
        {
            preventDefault: true,
            enableOnFormTags: true,
        },
        []
    );

    // Handle mouse move to update cursor position for floating edge
    const { screenToFlowPosition } = useReactFlow();
    const rafIdRef = useRef<number>();
    const handleMouseMove = useCallback(
        (event: React.MouseEvent) => {
            if (tempFloatingEdge) {
                // Throttle using requestAnimationFrame
                if (rafIdRef.current) {
                    return;
                }

                rafIdRef.current = requestAnimationFrame(() => {
                    const position = screenToFlowPosition({
                        x: event.clientX,
                        y: event.clientY,
                    });
                    setCursorPosition(position);
                    rafIdRef.current = undefined;
                });
            }
        },
        [tempFloatingEdge, screenToFlowPosition]
    );

    // Cleanup RAF on unmount
    useEffect(() => {
        return () => {
            if (rafIdRef.current) {
                cancelAnimationFrame(rafIdRef.current);
            }
        };
    }, []);

    // Handle escape key to cancel floating edge creation, close relationship node, and close relationship popover
    useEffect(() => {
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                if (tempFloatingEdge) {
                    endFloatingEdgeCreation();
                    setCursorPosition(null);
                }
                // Also close CreateRelationshipNode if present
                hideCreateRelationshipNode();
                // Exit edit table mode
                exitEditTableMode();
                // Close relationship edit popover
                closeRelationshipPopover();
            }
        };
        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [
        tempFloatingEdge,
        endFloatingEdgeCreation,
        hideCreateRelationshipNode,
        closeRelationshipPopover,
        exitEditTableMode,
    ]);

    // Add temporary invisible node at cursor position and edge
    const nodesWithCursor = useMemo(() => {
        if (!tempFloatingEdge || !cursorPosition) {
            return nodes;
        }

        const tempNode: TempCursorNodeType = {
            id: TEMP_CURSOR_NODE_ID,
            type: 'temp-cursor',
            position: cursorPosition,
            data: {},
            draggable: false,
            selectable: false,
        };

        return [...nodes, tempNode];
    }, [nodes, tempFloatingEdge, cursorPosition]);

    const edgesWithFloating = useMemo(() => {
        if (!tempFloatingEdge || !cursorPosition) return edges;

        let target = TEMP_CURSOR_NODE_ID;
        let targetHandle: string | undefined = TEMP_CURSOR_HANDLE_ID;

        if (tempFloatingEdge.targetNodeId) {
            target = tempFloatingEdge.targetNodeId;
            targetHandle = `${TABLE_RELATIONSHIP_TARGET_HANDLE_ID_PREFIX}${tempFloatingEdge.targetNodeId}`;
        } else if (
            hoveringTableId &&
            hoveringTableId !== tempFloatingEdge.sourceNodeId
        ) {
            target = hoveringTableId;
            targetHandle = `${TABLE_RELATIONSHIP_TARGET_HANDLE_ID_PREFIX}${hoveringTableId}`;
        }

        const tempEdge: TempFloatingEdgeType = {
            id: TEMP_FLOATING_EDGE_ID,
            source: tempFloatingEdge.sourceNodeId,
            sourceHandle: `${TABLE_RELATIONSHIP_SOURCE_HANDLE_ID_PREFIX}${tempFloatingEdge.sourceNodeId}`,
            target,
            targetHandle,
            type: 'temp-floating-edge',
        };

        return [...edges, tempEdge];
    }, [edges, tempFloatingEdge, cursorPosition, hoveringTableId]);

    const onPaneClickHandler = useCallback(
        (event: React.MouseEvent<Element, MouseEvent>) => {
            if (tempFloatingEdge) {
                endFloatingEdgeCreation();
                setCursorPosition(null);
            }

            // Close CreateRelationshipNode if it exists
            hideCreateRelationshipNode();

            // Exit edit table mode
            exitEditTableMode();

            // Close relationship edit popover
            closeRelationshipPopover();

            canvasEvents.emit({
                action: 'pan_click',
                data: {
                    x: event.clientX,
                    y: event.clientY,
                },
            });
        },
        [
            canvasEvents,
            tempFloatingEdge,
            exitEditTableMode,
            endFloatingEdgeCreation,
            hideCreateRelationshipNode,
            closeRelationshipPopover,
        ]
    );

    return (
        <CanvasContextMenu>
            <div
                className="relative flex h-full"
                id="canvas"
                ref={containerRef}
                onMouseMove={handleMouseMove}
                // React Flow arrête `mousemove` pendant un glisser.
                onPointerMove={(event) =>
                    pointer(
                        screenToFlowPosition(
                            { x: event.clientX, y: event.clientY },
                            { snapToGrid: false }
                        )
                    )
                }
            >
                <ReactFlow
                    onlyRenderVisibleElements
                    colorMode={effectiveTheme}
                    className={cn('nodes-animated', {
                        'canvas-cursor-multi-select': shiftPressed,
                        'canvas-cursor-default': !shiftPressed,
                    })}
                    nodes={nodesWithCursor}
                    edges={edgesWithFloating}
                    onNodesChange={onNodesChangeHandler}
                    onEdgesChange={onEdgesChangeHandler}
                    onBeforeDelete={onBeforeDeleteHandler}
                    maxZoom={5}
                    minZoom={0.1}
                    onConnect={onConnectHandler}
                    proOptions={{
                        hideAttribution: true,
                    }}
                    fitView={false}
                    nodeTypes={nodeTypes}
                    edgeTypes={edgeTypes}
                    defaultEdgeOptions={{
                        animated: false,
                        type: 'relationship-edge',
                    }}
                    panOnScroll={scrollAction === 'pan'}
                    snapToGrid={shiftPressed || snapToGridEnabled}
                    snapGrid={[20, 20]}
                    selectionMode={SelectionMode.Full}
                    onPaneClick={onPaneClickHandler}
                    connectionLineComponent={ConnectionLine}
                    deleteKeyCode={['Backspace', 'Delete']}
                    multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
                >
                    <CurseursDistants />
                    <Controls
                        position="top-left"
                        showZoom={false}
                        showFitView={false}
                        showInteractive={false}
                        className="!shadow-none max-sm:!mt-[76px]"
                    >
                        <div className="flex flex-col items-center gap-2 md:flex-row">
                            {!readonly ? (
                                <>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <span>
                                                <Button
                                                    variant="secondary"
                                                    className={cn(
                                                        'verre size-9 p-1',
                                                        snapToGridEnabled ||
                                                            shiftPressed
                                                            ? 'bg-marque text-marque-texte hover:bg-marque-vif hover:text-marque-texte'
                                                            : ''
                                                    )}
                                                    onClick={() =>
                                                        setSnapToGridEnabled(
                                                            (prev) => !prev
                                                        )
                                                    }
                                                >
                                                    <Magnet className="size-4" />
                                                </Button>
                                            </span>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            {t('snap_to_grid_tooltip', {
                                                key:
                                                    operatingSystem === 'mac'
                                                        ? '⇧'
                                                        : 'Shift',
                                            })}
                                        </TooltipContent>
                                    </Tooltip>
                                    {highlightedCustomType ? (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <span>
                                                    <Button
                                                        variant="secondary"
                                                        className="size-8 border border-yellow-400 bg-yellow-200 p-1 shadow-none hover:bg-yellow-300 dark:border-yellow-700 dark:bg-yellow-800 dark:hover:bg-yellow-700"
                                                        onClick={() =>
                                                            highlightCustomTypeId(
                                                                undefined
                                                            )
                                                        }
                                                    >
                                                        <Highlighter className="size-4" />
                                                    </Button>
                                                </span>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                {t(
                                                    'toolbar.custom_type_highlight_tooltip',
                                                    {
                                                        typeName:
                                                            highlightedCustomType.name,
                                                    }
                                                )}
                                            </TooltipContent>
                                        </Tooltip>
                                    ) : null}
                                </>
                            ) : null}

                            <div
                                className={`transition-opacity duration-300 ease-in-out ${
                                    hasOverlappingTables
                                        ? 'opacity-100'
                                        : 'opacity-0'
                                }`}
                            >
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <span>
                                            <Button
                                                variant="default"
                                                className="size-8 p-1 shadow-none"
                                                onClick={pulseOverlappingTables}
                                            >
                                                <AlertTriangle className="size-4 text-white" />
                                            </Button>
                                        </span>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        {t(
                                            'toolbar.highlight_overlapping_tables'
                                        )}
                                    </TooltipContent>
                                </Tooltip>
                            </div>
                        </div>
                    </Controls>
                    {isLoadingDOM ? (
                        <Controls
                            position="top-center"
                            orientation="horizontal"
                            showZoom={false}
                            showFitView={false}
                            showInteractive={false}
                            className="!shadow-none"
                        >
                            <Badge
                                variant="default"
                                className="bg-marque text-marque-texte"
                            >
                                {t('loading_diagram')}
                            </Badge>
                        </Controls>
                    ) : null}

                    {!isDesktop && !readonly ? (
                        <Controls
                            position="bottom-left"
                            orientation="horizontal"
                            showZoom={false}
                            showFitView={false}
                            showInteractive={false}
                            className="!shadow-none"
                        >
                            <Button
                                className="size-11 bg-marque p-2 hover:bg-marque-vif"
                                onClick={showSidePanel}
                            >
                                <Pencil />
                            </Button>
                        </Controls>
                    ) : null}
                    {isLostInCanvas ? (
                        <Controls
                            position={
                                isDesktop ? 'bottom-center' : 'top-center'
                            }
                            orientation="horizontal"
                            showZoom={false}
                            showFitView={false}
                            showInteractive={false}
                            className="!shadow-none"
                            style={{
                                [isDesktop ? 'bottom' : 'top']: isDesktop
                                    ? '70px'
                                    : '70px',
                            }}
                        >
                            <ShowAllButton />
                        </Controls>
                    ) : null}
                    <Controls
                        position={isDesktop ? 'bottom-center' : 'top-center'}
                        orientation="horizontal"
                        showZoom={false}
                        showFitView={false}
                        showInteractive={false}
                        className="!shadow-none"
                    >
                        <Toolbar readonly={readonly} />
                    </Controls>
                    {miniMap &&
                        showMiniMapOnCanvas &&
                        (!isDesktop || miniMapTient) && (
                            <MiniMap
                                style={{
                                    width: isDesktop ? 100 : 60,
                                    height: isDesktop ? 100 : 60,
                                }}
                                className="overflow-hidden rounded-xl shadow-table"
                                bgColor="hsl(var(--card))"
                                maskColor="hsl(var(--papier) / 0.7)"
                                nodeColor="hsl(var(--marque) / 0.45)"
                                nodeBorderRadius={12}
                            />
                        )}
                    <Background
                        variant={BackgroundVariant.Dots}
                        gap={16}
                        size={1.6}
                        color="var(--points)"
                        bgColor="hsl(var(--papier))"
                    />
                    {/* Empty state when all tables are hidden by filter */}
                    {allTablesHiddenByFilter && (
                        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                            <div className="verre pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-3">
                                <EyeOff className="size-5 text-muted-foreground" />
                                <span className="text-sm text-muted-foreground">
                                    {t('canvas.all_tables_hidden')}
                                </span>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => resetFilter()}
                                >
                                    {t('canvas.show_all_tables')}
                                </Button>
                            </div>
                        </div>
                    )}
                    {showFilter ? (
                        <CanvasFilter onClose={() => setShowFilter(false)} />
                    ) : null}
                </ReactFlow>
                <MarkerDefinitions />
            </div>
        </CanvasContextMenu>
    );
};
