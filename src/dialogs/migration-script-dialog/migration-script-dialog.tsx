import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { useTempsReel } from '@/hooks/use-temps-reel';
import { useVersionHistory } from '@/hooks/use-version-history';
import { defaultDialect, generateMigrationScript } from '@/lib/api/scripts';
import type { ScriptDialect } from '@/lib/api/scripts';
import { findPreviousApproved } from '@/lib/api/version-workflow';
import { DialectChoice } from '../common/dialect-choice';
import { LossesBox } from '../common/losses-box';
import { ScriptResult } from '../common/script-result';
import { VersionErrorMessage } from '../common/version-error-message';
import { VersionSelect } from '../common/version-select';

export interface MigrationScriptDialogProps {
    /** Même forme que les autres boîtes : l'état d'ouverture vient du DialogProvider. */
    dialog: { open: boolean };
}

/**
 * Générer le script de migration entre deux versions (CU 3.6). L'arrivée est
 * approuvée (EX-15) ; ce qui serait perdu est montré et confirmé avant (EX-04).
 */
export const MigrationScriptDialog: React.FC<MigrationScriptDialogProps> = ({
    dialog,
}) => {
    const open = dialog.open;
    const { t } = useTranslation();
    const { closeMigrationScriptDialog } = useDialog();
    // En mode API, l'UUID du projet est l'identifiant du diagramme.
    const { diagramId, databaseType } = useChartDB();
    const { revisionVersions } = useTempsReel();
    const roles = useMyRoles(open);
    const allowed =
        roles.status === 'unknown' ||
        (roles.status === 'known' && roles.isManager);
    const { list, reload } = useVersionHistory(
        diagramId,
        open && allowed,
        revisionVersions
    );
    const { state, generate, reset } = useScriptGeneration();
    // null : pas encore choisi, la proposition par défaut s'applique.
    const [chosenSource, setChosenSource] = useState<string | null>(null);
    const [chosenTarget, setChosenTarget] = useState<string | null>(null);
    const [dialect, setDialect] = useState<ScriptDialect | null>(() =>
        defaultDialect(databaseType)
    );
    const lossesRef = useRef<HTMLDivElement>(null);

    // À chaque ouverture, choix et résultat repartent de zéro ; à la fermeture,
    // la demande en cours est annulée.
    useEffect(() => {
        reset();
        if (open) {
            setChosenSource(null);
            setChosenTarget(null);
            setDialect(defaultDialect(databaseType));
        }
    }, [open, databaseType, diagramId, reset]);

    const versions = list.status === 'ready' ? list.versions : [];
    const approved = versions.filter(({ statut }) => statut === 'APPROUVEE');
    // Par défaut : de l'avant-dernière version approuvée à la dernière.
    const latest = approved.reduce<(typeof approved)[number] | null>(
        (best, item) =>
            (item.numero ?? 0) > (best?.numero ?? -1) ? item : best,
        null
    );
    const target = chosenTarget ?? latest?.id ?? '';
    const source =
        chosenSource ??
        (latest ? findPreviousApproved(versions, latest)?.id : undefined) ??
        '';
    const isSame = source !== '' && source === target;
    const canGenerate =
        source !== '' && target !== '' && !isSame && dialect !== null;

    const error = state.status === 'error' ? state.error : null;
    // Sans liste, il n'y a rien à confirmer : c'est une erreur comme une autre.
    const losses =
        error?.code === 'PERTES_A_CONFIRMER' && error.alerts.length > 0
            ? error.alerts
            : null;

    useEffect(() => {
        if (losses) {
            lossesRef.current?.focus();
        }
    }, [losses]);

    const handleGenerate = useCallback(
        (lossesConfirmed: boolean) => {
            if (canGenerate) {
                void generate((signal) =>
                    generateMigrationScript(
                        diagramId,
                        {
                            dialect,
                            sourceVersionId: source,
                            targetVersionId: target,
                            lossesConfirmed,
                        },
                        { signal }
                    )
                );
            }
        },
        [canGenerate, diagramId, dialect, generate, source, target]
    );

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                    closeMigrationScriptDialog();
                }
            }}
        >
            <DialogContent
                className="flex max-h-[92vh] max-w-2xl flex-col overflow-y-auto"
                data-testid="migration-script-dialog"
            >
                <DialogHeader>
                    <DialogTitle>{t('migration_script.title')}</DialogTitle>
                    <DialogDescription>
                        {t('migration_script.description')}
                    </DialogDescription>
                </DialogHeader>

                {roles.status === 'loading' ||
                (allowed && list.status === 'loading') ? (
                    <p className="text-sm text-muted-foreground">
                        {t('script_sql.loading')}
                    </p>
                ) : null}
                {roles.status === 'known' && !roles.isManager ? (
                    <p
                        className="rounded-lg border bg-muted/50 p-3 text-sm"
                        data-testid="manager-only"
                    >
                        {t('migration_script.manager_only')}
                    </p>
                ) : null}
                {allowed && list.status === 'error' ? (
                    <div className="grid justify-items-start gap-2">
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
                {allowed && list.status === 'ready' && !latest ? (
                    <p
                        className="rounded-lg border bg-muted/50 p-3 text-sm"
                        data-testid="no-approved-version"
                    >
                        {t('migration_script.no_approved')}
                    </p>
                ) : null}

                {allowed && latest ? (
                    <>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <VersionSelect
                                label={t('migration_script.source')}
                                testId="migration-source-select"
                                versions={versions}
                                value={source}
                                onChange={(next) => {
                                    reset();
                                    setChosenSource(next);
                                }}
                            />
                            <VersionSelect
                                label={t('migration_script.target')}
                                testId="migration-target-select"
                                versions={approved}
                                value={target}
                                onChange={(next) => {
                                    reset();
                                    setChosenTarget(next);
                                }}
                            />
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {t('migration_script.target_hint')}
                        </p>
                        {isSame ? (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {t(
                                    'migration_script.codes.VERSIONS_IDENTIQUES'
                                )}
                            </p>
                        ) : null}
                        <DialectChoice
                            value={dialect}
                            onChange={(next) => {
                                reset();
                                setDialect(next);
                            }}
                        />

                        {losses ? (
                            <LossesBox
                                ref={lossesRef}
                                role="alert"
                                tabIndex={-1}
                                data-testid="losses-to-confirm"
                                title={t('migration_script.losses_title')}
                                losses={losses}
                            >
                                <p className="text-sm">
                                    {t('migration_script.losses_hint')}
                                </p>
                            </LossesBox>
                        ) : null}
                        {error && !losses ? (
                            <VersionErrorMessage
                                error={error}
                                forbidden={t('migration_script.manager_only')}
                                codes={{
                                    VERSION_NON_APPROUVEE: t(
                                        'migration_script.codes.VERSION_NON_APPROUVEE'
                                    ),
                                    VERSIONS_IDENTIQUES: t(
                                        'migration_script.codes.VERSIONS_IDENTIQUES'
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
                    {allowed && latest && state.status !== 'done' ? (
                        <Button
                            type="button"
                            variant={losses ? 'destructive' : 'default'}
                            data-testid={
                                losses ? 'confirm-losses' : 'script-generate'
                            }
                            disabled={
                                !canGenerate || state.status === 'pending'
                            }
                            onClick={() => handleGenerate(losses !== null)}
                        >
                            {state.status === 'pending'
                                ? t('script_sql.generating')
                                : losses
                                  ? t('migration_script.confirm_losses')
                                  : t('script_sql.generate')}
                        </Button>
                    ) : null}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
