import { createContext } from 'react';
import { emptyFn } from '@/lib/utils';
import type { TableSchemaDialogProps } from '@/dialogs/table-schema-dialog/table-schema-dialog';
import type { TableNameDialogProps } from '@/dialogs/table-name-dialog/table-name-dialog';
import type { ProjetConflictDialogProps } from '@/dialogs/projet-conflict-dialog/projet-conflict-dialog';
import type { ImportDatabaseDialogProps } from '@/dialogs/import-database-dialog/import-database-dialog';
import type { ExportSQLDialogProps } from '@/dialogs/export-sql-dialog/export-sql-dialog';
import type { ExportImageDialogProps } from '@/dialogs/export-image-dialog/export-image-dialog';
import type { ExportDiagramDialogProps } from '@/dialogs/export-diagram-dialog/export-diagram-dialog';
import type { ImportDiagramDialogProps } from '@/dialogs/import-diagram-dialog/import-diagram-dialog';
import type { CreateRelationshipDialogProps } from '@/dialogs/create-relationship-dialog/create-relationship-dialog';
import type { OpenDiagramDialogProps } from '@/dialogs/open-diagram-dialog/open-diagram-dialog';
import type { CreateDiagramDialogProps } from '@/dialogs/create-diagram-dialog/create-diagram-dialog';
import type { CompareVersionsDialogProps } from '@/dialogs/compare-versions-dialog/compare-versions-dialog';
import type { DecideVersionDialogProps } from '@/dialogs/decide-version-dialog/decide-version-dialog';

export interface DialogContext {
    // Create diagram dialog
    openCreateDiagramDialog: (
        params?: Omit<CreateDiagramDialogProps, 'dialog'>
    ) => void;
    closeCreateDiagramDialog: () => void;

    // Open diagram dialog
    openOpenDiagramDialog: (
        params?: Omit<OpenDiagramDialogProps, 'dialog'>
    ) => void;
    closeOpenDiagramDialog: () => void;

    openCreateVersionDialog: () => void;
    closeCreateVersionDialog: () => void;

    openConsultVersionDialog: () => void;
    closeConsultVersionDialog: () => void;

    openCompareVersionsDialog: (
        params?: Omit<CompareVersionsDialogProps, 'dialog'>
    ) => void;
    closeCompareVersionsDialog: () => void;

    // Decide version dialog (API mode)
    openDecideVersionDialog: (
        params: Omit<DecideVersionDialogProps, 'dialog'>
    ) => void;
    closeDecideVersionDialog: () => void;

    // Participants dialog (API mode)
    openParticipantsDialog: () => void;
    closeParticipantsDialog: () => void;

    // Export SQL dialog
    openExportSQLDialog: (params: Omit<ExportSQLDialogProps, 'dialog'>) => void;
    closeExportSQLDialog: () => void;

    // Export script dialog (API mode)
    openExportScriptDialog: () => void;
    closeExportScriptDialog: () => void;

    // Migration script dialog (API mode)
    openMigrationScriptDialog: () => void;
    closeMigrationScriptDialog: () => void;

    // Create relationship dialog
    openCreateRelationshipDialog: (
        params?: Omit<CreateRelationshipDialogProps, 'dialog'>
    ) => void;
    closeCreateRelationshipDialog: () => void;

    // Import database dialog
    openImportDatabaseDialog: (
        params: Omit<ImportDatabaseDialogProps, 'dialog'>
    ) => void;
    closeImportDatabaseDialog: () => void;

    // Change table schema dialog
    openTableSchemaDialog: (
        params: Omit<TableSchemaDialogProps, 'dialog'>
    ) => void;
    closeTableSchemaDialog: () => void;

    // Table name dialog (API mode)
    openTableNameDialog: (params: Omit<TableNameDialogProps, 'dialog'>) => void;
    closeTableNameDialog: () => void;

    // Projet conflict dialog (API mode)
    openProjetConflictDialog: (
        params: Omit<ProjetConflictDialogProps, 'dialog'>
    ) => void;
    closeProjetConflictDialog: () => void;

    // Star us dialog
    openStarUsDialog: () => void;
    closeStarUsDialog: () => void;

    // Export image dialog
    openExportImageDialog: (
        params: Omit<ExportImageDialogProps, 'dialog'>
    ) => void;
    closeExportImageDialog: () => void;

    // Export diagram dialog
    openExportDiagramDialog: (
        params: Omit<ExportDiagramDialogProps, 'dialog'>
    ) => void;
    closeExportDiagramDialog: () => void;

    // Import diagram dialog
    openImportDiagramDialog: (
        params: Omit<ImportDiagramDialogProps, 'dialog'>
    ) => void;
    closeImportDiagramDialog: () => void;

    // Import dump dialog (API mode)
    openImportDumpDialog: () => void;
    closeImportDumpDialog: () => void;
}

export const dialogContext = createContext<DialogContext>({
    openCreateDiagramDialog: emptyFn,
    closeCreateDiagramDialog: emptyFn,
    openOpenDiagramDialog: emptyFn,
    closeOpenDiagramDialog: emptyFn,
    openCreateVersionDialog: emptyFn,
    closeCreateVersionDialog: emptyFn,
    openConsultVersionDialog: emptyFn,
    closeConsultVersionDialog: emptyFn,
    openCompareVersionsDialog: emptyFn,
    closeCompareVersionsDialog: emptyFn,
    openDecideVersionDialog: emptyFn,
    closeDecideVersionDialog: emptyFn,
    openParticipantsDialog: emptyFn,
    closeParticipantsDialog: emptyFn,
    openExportSQLDialog: emptyFn,
    closeExportSQLDialog: emptyFn,
    openExportScriptDialog: emptyFn,
    closeExportScriptDialog: emptyFn,
    openMigrationScriptDialog: emptyFn,
    closeMigrationScriptDialog: emptyFn,
    closeCreateRelationshipDialog: emptyFn,
    openCreateRelationshipDialog: emptyFn,
    openImportDatabaseDialog: emptyFn,
    closeImportDatabaseDialog: emptyFn,
    openTableSchemaDialog: emptyFn,
    closeTableSchemaDialog: emptyFn,
    openTableNameDialog: emptyFn,
    closeTableNameDialog: emptyFn,
    openProjetConflictDialog: emptyFn,
    closeProjetConflictDialog: emptyFn,
    openStarUsDialog: emptyFn,
    closeStarUsDialog: emptyFn,
    openExportImageDialog: emptyFn,
    closeExportImageDialog: emptyFn,
    openExportDiagramDialog: emptyFn,
    closeExportDiagramDialog: emptyFn,
    openImportDiagramDialog: emptyFn,
    closeImportDiagramDialog: emptyFn,
    openImportDumpDialog: emptyFn,
    closeImportDumpDialog: emptyFn,
});
