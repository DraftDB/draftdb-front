import React, { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useChartDB } from '@/hooks/use-chartdb';
import { useAlert } from '@/context/alert-context/alert-context';
import { isApiConfigured } from '@/lib/api/http-client';
import type {
    ConfirmFieldDeletion,
    RemoveFieldOutcome,
} from '@/context/chartdb-context/chartdb-context';
import { TableLinksList } from '@/dialogs/base-alert-dialog/table-links-list';

/**
 * Point d'entrée unique de la suppression d'une colonne dans l'UI (CU 2.2).
 * Suppose AlertProvider monté (c'est le cas dans l'éditeur).
 *  - mode local : removeField d'origine, avec undo ;
 *  - mode API : removeFieldWithApi, avec la boîte de confirmation quand la
 *    colonne est liée à une clé étrangère ou à un index (409).
 */
export const useRemoveField = () => {
    const { t } = useTranslation();
    const { removeField, removeFieldWithApi, getTable } = useChartDB();
    const { showAlert } = useAlert();

    const confirmDeletion: ConfirmFieldDeletion = useCallback(
        (table, field, links) =>
            new Promise<boolean>((resolve) => {
                // La première réponse l'emporte.
                let settled = false;
                const settle = (answer: boolean) => {
                    if (settled) {
                        return;
                    }
                    settled = true;
                    resolve(answer);
                };

                showAlert({
                    title: t('api_errors.table_update.confirm_title', {
                        name: field.name,
                    }),
                    description: t(
                        'api_errors.table_update.confirm_description',
                        { table: table.name }
                    ),
                    content: (
                        <TableLinksList
                            links={links}
                            getTableName={(id) => getTable(id)?.name}
                        />
                    ),
                    actionLabel: t('api_errors.table_update.confirm_action'),
                    closeLabel: t('api_errors.table_update.cancel'),
                    onAction: () => settle(true),
                    onClose: () => settle(false),
                });
            }),
        [showAlert, t, getTable]
    );

    return useCallback(
        async (
            tableId: string,
            fieldId: string
        ): Promise<RemoveFieldOutcome> => {
            if (!isApiConfigured()) {
                await removeField(tableId, fieldId);
                return 'deleted';
            }
            return removeFieldWithApi(tableId, fieldId, confirmDeletion);
        },
        [removeField, removeFieldWithApi, confirmDeletion]
    );
};
