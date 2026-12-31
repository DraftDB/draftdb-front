import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/dialog/dialog';
import { useChartDB } from '@/hooks/use-chartdb';
import { useDialog } from '@/hooks/use-dialog';
import { useMyRoles } from '@/hooks/use-my-roles';
import { useScriptGeneration } from '@/hooks/use-script-generation';
import { useVersionHistory } from '@/hooks/use-version-history';
import { defaultDialect, generateCreationScript } from '@/lib/api/scripts';
import type { ScriptDialect } from '@/lib/api/scripts';
import { DialectChoice } from '../common/dialect-choice';
import { ScriptResult } from '../common/script-result';
import { VersionErrorMessage } from '../common/version-error-message';
import { VersionSelect } from '../common/version-select';

export interface ExportScriptDialogProps {
    /** Même forme que les autres boîtes : l'état d'ouverture vient du DialogProvider. */
    dialog: { open: boolean };
}

const CURRENT_STATE = 'current';

/**
 * Exporter le schéma en SQL (CU 3.7), pour un projet du serveur. Le script vient
 * toujours du serveur, qui le conserve : tout fichier livré est retrouvable.
 */
export const ExportScriptDialog: React.FC<ExportScriptDialogProps> = ({
    dialog,
}) => {
    const open = dialog.open;
    const { t } = useTranslation();
    const { closeExportScriptDialog } = useDialog();
    // En mode API, l'UUID du projet est l'identifiant du diagramme.
    const { diagramId, databaseType } = useChartDB();
    const roles = useMyRoles(open);
    const allowed =
        roles.status === 'unknown' ||
        (roles.status === 'known' && roles.isManager);
    const { list, reload } = useVersionHistory(diagramId, open && allowed);
    const { state, generate, reset } = useScriptGeneration();
    const [version, setVersion] = useState(CURRENT_STATE);
    const [dialect, setDialect] = useState<ScriptDialect | null>(() =>
        defaultDialect(databaseType)
    );

    // À chaque ouverture, choix et résultat repartent de zéro ; à la fermeture,
    // la demande en cours est annulée.
    useEffect(() => {
        reset();
        if (open) {
            setVersion(CURRENT_STATE);
            setDialect(defaultDialect(databaseType));
        }
    }, [open, databaseType, diagramId, reset]);

    const handleGenerate = useCallback(() => {
        if (dialect !== null) {
            void generate((signal) =>
                generateCreationScript(
                    diagramId,
                    {
                        dialect,
                        versionId: version === CURRENT_STATE ? null : version,
                    },
                    { signal }
                )
            );
        }
    }, [diagramId, dialect, generate, version]);

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                    closeExportScriptDialog();
                }
            }}
        >
            <DialogContent
                className="flex max-h-[92vh] max-w-2xl flex-col overflow-y-auto"
                data-testid="export-script-dialog"
            >
                <DialogHeader>
                    <DialogTitle>{t('script_sql.title')}</DialogTitle>
                    <DialogDescription>
                        {t('script_sql.description')}
                    </DialogDescription>
                </DialogHeader>

                {roles.status === 'loading' ? (
                    <p className="text-sm text-muted-foreground">
                        {t('script_sql.loading')}
                    </p>
                ) : null}
                {roles.status === 'known' && !roles.isManager ? (
                    <p
                        className="rounded-lg border bg-muted/50 p-3 text-sm"
                        data-testid="manager-only"
                    >
                        {t('script_sql.manager_only')}
                    </p>
                ) : null}

                {allowed ? (
                    <>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <VersionSelect
                                label={t('script_sql.version')}
                                testId="export-version-select"
                                versions={
                                    list.status === 'ready' ? list.versions : []
                                }
                                value={version}
                                onChange={(next) => {
                                    reset();
                                    setVersion(next);
                                }}
                                extraOption={{
                                    value: CURRENT_STATE,
                                    label: t('script_sql.current_state'),
                                }}
                            />
                            <DialectChoice
                                value={dialect}
                                onChange={(next) => {
                                    reset();
                                    setDialect(next);
                                }}
                            />
                        </div>
                        {list.status === 'loading' ? (
                            <p className="text-xs text-muted-foreground">
                                {t('consult_version_dialog.loading')}
                            </p>
                        ) : null}
                        {list.status === 'error' ? (
                            <div className="flex flex-wrap items-center gap-2">
                                <VersionErrorMessage
                                    error={list.error}
                                    forbidden={t('script_sql.no_access')}
                                />
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    onClick={reload}
                                >
                                    {t('consult_version_dialog.retry')}
                                </Button>
                            </div>
                        ) : null}
                        {version === CURRENT_STATE ? (
                            <p className="text-xs text-muted-foreground">
                                {t('script_sql.current_state_hint')}
                            </p>
                        ) : null}

                        {state.status === 'error' ? (
                            <VersionErrorMessage
                                error={state.error}
                                forbidden={t('script_sql.manager_only')}
                                codes={{
                                    SCHEMA_VIDE: t(
                                        'script_sql.codes.SCHEMA_VIDE'
                                    ),
                                    SCHEMA_INCOHERENT: t(
                                        'script_sql.codes.SCHEMA_INCOHERENT'
                                    ),
                                }}
                            />
                        ) : null}
                        {state.status === 'done' ? (
                            <ScriptResult script={state.script} />
                        ) : null}
                    </>
                ) : null}

                <DialogFooter className="gap-2">
                    <DialogClose asChild>
                        <Button type="button" variant="secondary">
                            {t('script_sql.close')}
                        </Button>
                    </DialogClose>
                    {allowed && state.status !== 'done' ? (
                        <Button
                            type="button"
                            data-testid="script-generate"
                            disabled={
                                dialect === null || state.status === 'pending'
                            }
                            onClick={handleGenerate}
                        >
                            {state.status === 'pending'
                                ? t('script_sql.generating')
                                : t('script_sql.generate')}
                        </Button>
                    ) : null}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
