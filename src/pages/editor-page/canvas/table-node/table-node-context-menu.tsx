import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuTrigger,
} from '@/components/context-menu/context-menu';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useChartDB } from '@/hooks/use-chartdb';
import { useLayout } from '@/hooks/use-layout';
import { cloneTable } from '@/lib/clone';
import type { DBTable } from '@/lib/domain/db-table';
import {
    Copy,
    MessageSquarePlus,
    Pencil,
    Trash2,
    Workflow,
} from 'lucide-react';
import React, { useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useCanvas } from '@/hooks/use-canvas';
import { useDeleteTable } from '@/hooks/use-delete-table';
import { useDiscussions } from '@/hooks/use-discussions';

export interface TableNodeContextMenuProps {
    table: DBTable;
}

export const TableNodeContextMenu: React.FC<
    React.PropsWithChildren<TableNodeContextMenuProps>
> = ({ children, table }) => {
    const { readonly, createTable } = useChartDB();
    const deleteTable = useDeleteTable();
    const { closeAllTablesInSidebar } = useLayout();
    const { t } = useTranslation();
    const { isMd: isDesktop } = useBreakpoint('md');
    const { setEditTableModeTable, startFloatingEdgeCreation } = useCanvas();

    const duplicateTableHandler: React.MouseEventHandler<HTMLDivElement> =
        useCallback(
            (e) => {
                e.stopPropagation();
                const clonedTable = cloneTable(table);

                clonedTable.name = `${clonedTable.name}_copy`;
                clonedTable.x += 30;
                clonedTable.y += 50;

                createTable(clonedTable);
            },
            [createTable, table]
        );

    const editTableHandler: React.MouseEventHandler<HTMLDivElement> =
        useCallback(
            (e) => {
                e.stopPropagation();
                if (readonly) {
                    return;
                }

                closeAllTablesInSidebar();
                setEditTableModeTable({ tableId: table.id });
            },
            [table.id, setEditTableModeTable, closeAllTablesInSidebar, readonly]
        );

    const removeTableHandler: React.MouseEventHandler<HTMLDivElement> =
        useCallback(
            (e) => {
                e.stopPropagation();
                void deleteTable(table.id);
            },
            [deleteTable, table.id]
        );

    const addRelationshipHandler: React.MouseEventHandler<HTMLDivElement> =
        useCallback(
            (e) => {
                e.stopPropagation();
                startFloatingEdgeCreation({
                    sourceNodeId: table.id,
                });
            },
            [startFloatingEdgeCreation, table.id]
        );

    const { actif: discussionsActives, montrer } = useDiscussions();
    const discuterRef = useRef(false);
    const openDiscussionHandler: React.MouseEventHandler<HTMLDivElement> =
        useCallback((e) => {
            e.stopPropagation();
            discuterRef.current = true;
        }, []);

    // Discuter reste possible en lecture seule : relecteur, main à un autre.
    if (!isDesktop || (readonly && !discussionsActives)) {
        return <>{children}</>;
    }
    return (
        <ContextMenu>
            <ContextMenuTrigger>{children}</ContextMenuTrigger>
            <ContextMenuContent
                onCloseAutoFocus={(e) => {
                    // Une fois le menu fermé : ouvert, il garde le focus, qui
                    // doit aller au formulaire du panneau.
                    if (discuterRef.current) {
                        discuterRef.current = false;
                        e.preventDefault();
                        montrer(table.id, table.name, { rediger: true });
                    }
                }}
            >
                {discussionsActives ? (
                    <ContextMenuItem
                        onClick={openDiscussionHandler}
                        className="flex justify-between gap-3"
                        data-testid="discussion-start-menu-item"
                    >
                        <span>{t('discussions_panel.open_on_element')}</span>
                        <MessageSquarePlus className="size-3.5" />
                    </ContextMenuItem>
                ) : null}
                {readonly ? null : (
                    <>
                        <ContextMenuItem
                            onClick={editTableHandler}
                            className="flex justify-between gap-3"
                        >
                            <span>
                                {t('table_node_context_menu.edit_table')}
                            </span>
                            <Pencil className="size-3.5" />
                        </ContextMenuItem>
                        <ContextMenuItem
                            onClick={duplicateTableHandler}
                            className="flex justify-between gap-3"
                        >
                            <span>
                                {t('table_node_context_menu.duplicate_table')}
                            </span>
                            <Copy className="size-3.5" />
                        </ContextMenuItem>
                        <ContextMenuItem
                            onClick={addRelationshipHandler}
                            className="flex justify-between gap-3"
                        >
                            <span>
                                {t('table_node_context_menu.add_relationship')}
                            </span>
                            <Workflow className="size-3.5" />
                        </ContextMenuItem>
                        <ContextMenuItem
                            onClick={removeTableHandler}
                            className="flex justify-between gap-3"
                        >
                            <span>
                                {t('table_node_context_menu.delete_table')}
                            </span>
                            <Trash2 className="size-3.5 text-red-700" />
                        </ContextMenuItem>
                    </>
                )}
            </ContextMenuContent>
        </ContextMenu>
    );
};
