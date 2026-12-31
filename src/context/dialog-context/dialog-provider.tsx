import React, { useCallback, useState } from 'react';
import type { DialogContext } from './dialog-context';
import { dialogContext } from './dialog-context';
import type { CreateDiagramDialogProps } from '@/dialogs/create-diagram-dialog/create-diagram-dialog';
import { CreateDiagramDialog } from '@/dialogs/create-diagram-dialog/create-diagram-dialog';
import type { OpenDiagramDialogProps } from '@/dialogs/open-diagram-dialog/open-diagram-dialog';
import { OpenDiagramDialog } from '@/dialogs/open-diagram-dialog/open-diagram-dialog';
import { CreateVersionDialog } from '@/dialogs/create-version-dialog/create-version-dialog';
import { ConsultVersionDialog } from '@/dialogs/consult-version-dialog/consult-version-dialog';
import { CompareVersionsDialog } from '@/dialogs/compare-versions-dialog/compare-versions-dialog';
import type { CompareVersionsDialogProps } from '@/dialogs/compare-versions-dialog/compare-versions-dialog';
import { DecideVersionDialog } from '@/dialogs/decide-version-dialog/decide-version-dialog';
import { ParticipantsDialog } from '@/dialogs/participants-dialog/participants-dialog';
import type { ExportSQLDialogProps } from '@/dialogs/export-sql-dialog/export-sql-dialog';
import { ExportSQLDialog } from '@/dialogs/export-sql-dialog/export-sql-dialog';
import { ExportScriptDialog } from '@/dialogs/export-script-dialog/export-script-dialog';
import { MigrationScriptDialog } from '@/dialogs/migration-script-dialog/migration-script-dialog';
import { DatabaseType } from '@/lib/domain/database-type';
import type { CreateRelationshipDialogProps } from '@/dialogs/create-relationship-dialog/create-relationship-dialog';
import { CreateRelationshipDialog } from '@/dialogs/create-relationship-dialog/create-relationship-dialog';
import type { ImportDatabaseDialogProps } from '@/dialogs/import-database-dialog/import-database-dialog';
import { ImportDatabaseDialog } from '@/dialogs/import-database-dialog/import-database-dialog';
import type { TableSchemaDialogProps } from '@/dialogs/table-schema-dialog/table-schema-dialog';
import { TableSchemaDialog } from '@/dialogs/table-schema-dialog/table-schema-dialog';
import type { TableNameDialogProps } from '@/dialogs/table-name-dialog/table-name-dialog';
import { TableNameDialog } from '@/dialogs/table-name-dialog/table-name-dialog';
import type { ProjetConflictDialogProps } from '@/dialogs/projet-conflict-dialog/projet-conflict-dialog';
import { ProjetConflictDialog } from '@/dialogs/projet-conflict-dialog/projet-conflict-dialog';
import { emptyFn } from '@/lib/utils';
import { StarUsDialog } from '@/dialogs/star-us-dialog/star-us-dialog';
import type { ExportImageDialogProps } from '@/dialogs/export-image-dialog/export-image-dialog';
import { ExportImageDialog } from '@/dialogs/export-image-dialog/export-image-dialog';
import { ExportDiagramDialog } from '@/dialogs/export-diagram-dialog/export-diagram-dialog';
import { ImportDiagramDialog } from '@/dialogs/import-diagram-dialog/import-diagram-dialog';
import { ImportDumpDialog } from '@/dialogs/import-dump-dialog/import-dump-dialog';

export const DialogProvider: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    const [openNewDiagramDialog, setOpenNewDiagramDialog] = useState(false);
    const [newDiagramDialogParams, setNewDiagramDialogParams] =
        useState<Omit<CreateDiagramDialogProps, 'dialog'>>();
    const openNewDiagramDialogHandler: DialogContext['openCreateDiagramDialog'] =
        useCallback(
            (props) => {
                setNewDiagramDialogParams(props);
                setOpenNewDiagramDialog(true);
            },
            [setOpenNewDiagramDialog]
        );

    const [openOpenDiagramDialog, setOpenOpenDiagramDialog] = useState(false);
    const [openDiagramDialogParams, setOpenDiagramDialogParams] =
        useState<Omit<OpenDiagramDialogProps, 'dialog'>>();

    const openOpenDiagramDialogHandler: DialogContext['openOpenDiagramDialog'] =
        useCallback(
            (props) => {
                setOpenDiagramDialogParams(props);
                setOpenOpenDiagramDialog(true);
            },
            [setOpenOpenDiagramDialog]
        );

    const [openCreateVersionDialog, setOpenCreateVersionDialog] =
        useState(false);

    const [openConsultVersionDialog, setOpenConsultVersionDialog] =
        useState(false);

    const [openCompareVersionsDialog, setOpenCompareVersionsDialog] =
        useState(false);

    const [compareVersionsDialogParams, setCompareVersionsDialogParams] =
        useState<Omit<CompareVersionsDialogProps, 'dialog'>>();
    const openCompareVersionsDialogHandler: DialogContext['openCompareVersionsDialog'] =
        useCallback((params) => {
            setCompareVersionsDialogParams(params);
            setOpenCompareVersionsDialog(true);
        }, []);

    // Decide version dialog (API mode)
    const [openDecideVersionDialog, setOpenDecideVersionDialog] =
        useState(false);
    const [decideVersionId, setDecideVersionId] = useState('');
    const openDecideVersionDialogHandler: DialogContext['openDecideVersionDialog'] =
        useCallback(({ versionId }) => {
            setDecideVersionId(versionId);
            setOpenDecideVersionDialog(true);
        }, []);

    const [openParticipantsDialog, setOpenParticipantsDialog] = useState(false);

    const [openCreateRelationshipDialog, setOpenCreateRelationshipDialog] =
        useState(false);
    const [createRelationshipDialogParams, setCreateRelationshipDialogParams] =
        useState<Omit<CreateRelationshipDialogProps, 'dialog'>>();
    const openCreateRelationshipDialogHandler: DialogContext['openCreateRelationshipDialog'] =
        useCallback(
            (params) => {
                setCreateRelationshipDialogParams(params);
                setOpenCreateRelationshipDialog(true);
            },
            [setOpenCreateRelationshipDialog]
        );

    const [openStarUsDialog, setOpenStarUsDialog] = useState(false);

    // Export image dialog
    const [openExportImageDialog, setOpenExportImageDialog] = useState(false);
    const [exportImageDialogParams, setExportImageDialogParams] = useState<
        Omit<ExportImageDialogProps, 'dialog'>
    >({ format: 'png' });
    const openExportImageDialogHandler: DialogContext['openExportImageDialog'] =
        useCallback(
            (params) => {
                setExportImageDialogParams(params);
                setOpenExportImageDialog(true);
            },
            [setOpenExportImageDialog]
        );

    // Export SQL dialog
    const [openExportSQLDialog, setOpenExportSQLDialog] = useState(false);
    const [exportSQLDialogParams, setExportSQLDialogParams] = useState<
        Omit<ExportSQLDialogProps, 'dialog'>
    >({ targetDatabaseType: DatabaseType.GENERIC });
    const openExportSQLDialogHandler: DialogContext['openExportSQLDialog'] =
        useCallback(
            ({ targetDatabaseType }) => {
                setExportSQLDialogParams({ targetDatabaseType });
                setOpenExportSQLDialog(true);
            },
            [setOpenExportSQLDialog]
        );

    // Export script dialog (API mode)
    const [openExportScriptDialog, setOpenExportScriptDialog] = useState(false);

    // Migration script dialog (API mode)
    const [openMigrationScriptDialog, setOpenMigrationScriptDialog] =
        useState(false);

    // Import database dialog
    const [openImportDatabaseDialog, setOpenImportDatabaseDialog] =
        useState(false);
    const [importDatabaseDialogParams, setImportDatabaseDialogParams] =
        useState<Omit<ImportDatabaseDialogProps, 'dialog'>>({
            databaseType: DatabaseType.GENERIC,
        });
    const openImportDatabaseDialogHandler: DialogContext['openImportDatabaseDialog'] =
        useCallback(
            ({ databaseType, importMethods, initialImportMethod }) => {
                setImportDatabaseDialogParams({
                    databaseType,
                    importMethods,
                    initialImportMethod,
                });
                setOpenImportDatabaseDialog(true);
            },
            [setOpenImportDatabaseDialog]
        );

    // Table schema dialog
    const [openTableSchemaDialog, setOpenTableSchemaDialog] = useState(false);
    const [tableSchemaDialogParams, setTableSchemaDialogParams] = useState<
        Omit<TableSchemaDialogProps, 'dialog'>
    >({ schemas: [], onConfirm: emptyFn });
    const openTableSchemaDialogHandler: DialogContext['openTableSchemaDialog'] =
        useCallback(
            (params) => {
                setTableSchemaDialogParams(params);
                setOpenTableSchemaDialog(true);
            },
            [setOpenTableSchemaDialog]
        );

    // Table name dialog
    const [openTableNameDialog, setOpenTableNameDialog] = useState(false);
    const [tableNameDialogParams, setTableNameDialogParams] = useState<
        Omit<TableNameDialogProps, 'dialog'>
    >({
        isView: false,
        defaultName: '',
        tables: [],
        onConfirm: emptyFn,
        onCancel: emptyFn,
    });
    const openTableNameDialogHandler: DialogContext['openTableNameDialog'] =
        useCallback(
            (params) => {
                setTableNameDialogParams(params);
                setOpenTableNameDialog(true);
            },
            [setOpenTableNameDialog]
        );

    // Projet conflict dialog
    const [openProjetConflictDialog, setOpenProjetConflictDialog] =
        useState(false);
    const [projetConflictDialogParams, setProjetConflictDialogParams] =
        useState<Omit<ProjetConflictDialogProps, 'dialog'>>({
            projetName: '',
            onChoose: emptyFn,
        });
    const openProjetConflictDialogHandler: DialogContext['openProjetConflictDialog'] =
        useCallback((params) => {
            setProjetConflictDialogParams(params);
            setOpenProjetConflictDialog(true);
        }, []);

    // Export diagram dialog
    const [openExportDiagramDialog, setOpenExportDiagramDialog] =
        useState(false);

    // Import diagram dialog
    const [openImportDiagramDialog, setOpenImportDiagramDialog] =
        useState(false);

    // Import dump dialog
    const [openImportDumpDialog, setOpenImportDumpDialog] = useState(false);

    return (
        <dialogContext.Provider
            value={{
                openCreateDiagramDialog: openNewDiagramDialogHandler,
                closeCreateDiagramDialog: () => setOpenNewDiagramDialog(false),
                openOpenDiagramDialog: openOpenDiagramDialogHandler,
                closeOpenDiagramDialog: () => setOpenOpenDiagramDialog(false),
                openCreateVersionDialog: () => setOpenCreateVersionDialog(true),
                closeCreateVersionDialog: () =>
                    setOpenCreateVersionDialog(false),
                openConsultVersionDialog: () =>
                    setOpenConsultVersionDialog(true),
                closeConsultVersionDialog: () =>
                    setOpenConsultVersionDialog(false),
                openCompareVersionsDialog: openCompareVersionsDialogHandler,
                closeCompareVersionsDialog: () =>
                    setOpenCompareVersionsDialog(false),
                openDecideVersionDialog: openDecideVersionDialogHandler,
                closeDecideVersionDialog: () =>
                    setOpenDecideVersionDialog(false),
                openParticipantsDialog: () => setOpenParticipantsDialog(true),
                closeParticipantsDialog: () => setOpenParticipantsDialog(false),
                openExportSQLDialog: openExportSQLDialogHandler,
                closeExportSQLDialog: () => setOpenExportSQLDialog(false),
                openExportScriptDialog: () => setOpenExportScriptDialog(true),
                closeExportScriptDialog: () => setOpenExportScriptDialog(false),
                openMigrationScriptDialog: () =>
                    setOpenMigrationScriptDialog(true),
                closeMigrationScriptDialog: () =>
                    setOpenMigrationScriptDialog(false),
                openCreateRelationshipDialog:
                    openCreateRelationshipDialogHandler,
                closeCreateRelationshipDialog: () =>
                    setOpenCreateRelationshipDialog(false),
                openImportDatabaseDialog: openImportDatabaseDialogHandler,
                closeImportDatabaseDialog: () => {
                    setOpenImportDatabaseDialog(false);
                },
                openTableSchemaDialog: openTableSchemaDialogHandler,
                closeTableSchemaDialog: () => setOpenTableSchemaDialog(false),
                openTableNameDialog: openTableNameDialogHandler,
                closeTableNameDialog: () => setOpenTableNameDialog(false),
                openProjetConflictDialog: openProjetConflictDialogHandler,
                closeProjetConflictDialog: () =>
                    setOpenProjetConflictDialog(false),
                openStarUsDialog: () => setOpenStarUsDialog(true),
                closeStarUsDialog: () => setOpenStarUsDialog(false),
                closeExportImageDialog: () => setOpenExportImageDialog(false),
                openExportImageDialog: openExportImageDialogHandler,
                openExportDiagramDialog: () => setOpenExportDiagramDialog(true),
                closeExportDiagramDialog: () =>
                    setOpenExportDiagramDialog(false),
                openImportDiagramDialog: () => setOpenImportDiagramDialog(true),
                closeImportDiagramDialog: () =>
                    setOpenImportDiagramDialog(false),
                openImportDumpDialog: () => setOpenImportDumpDialog(true),
                closeImportDumpDialog: () => setOpenImportDumpDialog(false),
            }}
        >
            {children}
            <CreateDiagramDialog
                dialog={{ open: openNewDiagramDialog }}
                {...newDiagramDialogParams}
            />
            <OpenDiagramDialog
                dialog={{ open: openOpenDiagramDialog }}
                {...openDiagramDialogParams}
            />
            <CreateVersionDialog dialog={{ open: openCreateVersionDialog }} />
            <ConsultVersionDialog dialog={{ open: openConsultVersionDialog }} />
            <DecideVersionDialog
                dialog={{ open: openDecideVersionDialog }}
                versionId={decideVersionId}
            />
            <CompareVersionsDialog
                dialog={{ open: openCompareVersionsDialog }}
                {...compareVersionsDialogParams}
            />
            <ParticipantsDialog dialog={{ open: openParticipantsDialog }} />
            <ExportSQLDialog
                dialog={{ open: openExportSQLDialog }}
                {...exportSQLDialogParams}
            />
            <ExportScriptDialog dialog={{ open: openExportScriptDialog }} />
            <MigrationScriptDialog
                dialog={{ open: openMigrationScriptDialog }}
            />
            <CreateRelationshipDialog
                dialog={{ open: openCreateRelationshipDialog }}
                {...createRelationshipDialogParams}
            />
            <ImportDatabaseDialog
                dialog={{ open: openImportDatabaseDialog }}
                {...importDatabaseDialogParams}
            />
            <TableSchemaDialog
                dialog={{ open: openTableSchemaDialog }}
                {...tableSchemaDialogParams}
            />
            <TableNameDialog
                dialog={{ open: openTableNameDialog }}
                {...tableNameDialogParams}
            />
            <ProjetConflictDialog
                dialog={{ open: openProjetConflictDialog }}
                {...projetConflictDialogParams}
            />
            <StarUsDialog dialog={{ open: openStarUsDialog }} />
            <ExportImageDialog
                dialog={{ open: openExportImageDialog }}
                {...exportImageDialogParams}
            />
            <ExportDiagramDialog dialog={{ open: openExportDiagramDialog }} />
            <ImportDiagramDialog dialog={{ open: openImportDiagramDialog }} />
            <ImportDumpDialog dialog={{ open: openImportDumpDialog }} />
        </dialogContext.Provider>
    );
};
