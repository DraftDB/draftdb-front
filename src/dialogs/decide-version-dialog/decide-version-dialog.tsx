import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Scale, X } from 'lucide-react';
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
import { Label } from '@/components/label/label';
import { Textarea } from '@/components/textarea/textarea';
import { toast } from '@/components/toast/use-toast';
import { useChartDB } from '@/hooks/use-chartdb';
import { useDialog } from '@/hooks/use-dialog';
import { useMyRoles } from '@/hooks/use-my-roles';
import { useTempsReel } from '@/hooks/use-temps-reel';
import { useVersionHistory } from '@/hooks/use-version-history';
import { useVersionText } from '@/hooks/use-version-text';
import { useVersionWrite } from '@/hooks/use-version-write';
import type { VersionVerdict } from '@/lib/api/version-history';
import type { VersionApiError } from '@/lib/api/version-http';
import {
    decideVersion,
    findPreviousApproved,
} from '@/lib/api/version-workflow';
import {
    countCharacters,
    DECISION_REASON_MAX_LENGTH,
    validateDecisionReason,
} from '@/lib/domain/version-rules';
import type { VersionFieldError } from '@/lib/domain/version-rules';
import { VersionErrorMessage } from '../common/version-error-message';
import { VersionProgress } from '../common/version-progress';
import { VersionStatusBadge } from '../common/version-status-badge';

export interface DecideVersionDialogProps {
    /** Même forme que les autres boîtes : l'état d'ouverture vient du DialogProvider. */
    dialog: { open: boolean };
    versionId: string;
}

/** Approuver ou refuser une version en attente (CU 3.5). */
export const DecideVersionDialog: React.FC<DecideVersionDialogProps> = ({
    dialog,
    versionId,
}) => {
    const open = dialog.open;
    const { t } = useTranslation();
    const {
        closeDecideVersionDialog,
        openCompareVersionsDialog,
        openConsultVersionDialog,
    } = useDialog();
    const { diagramId } = useChartDB();
    const { revisionVersions } = useTempsReel();
    const { list, reload, refresh } = useVersionHistory(
        diagramId,
        open,
        revisionVersions
    );
    const roles = useMyRoles(open);
    const versionText = useVersionText();
    const { isPending, write } = useVersionWrite();
    const reasonId = useId();
    const reasonRef = useRef<HTMLTextAreaElement>(null);
    const [reason, setReason] = useState('');
    const [reasonError, setReasonError] = useState<VersionFieldError | null>(
        null
    );
    const [error, setError] = useState<VersionApiError | null>(null);

    useEffect(() => {
        if (open) {
            setReason('');
            setReasonError(null);
            setError(null);
        }
    }, [open, versionId]);

    const versions = list.status === 'ready' ? list.versions : [];
    const version = versions.find(({ id }) => id === versionId);
    const previous = version ? findPreviousApproved(versions, version) : null;
    const isReviewer = roles.status === 'known' && roles.isReviewer;
    const canDecide = isReviewer && version?.statut === 'EN_ATTENTE';

    const decide = useCallback(
        async (verdict: VersionVerdict) => {
            const checked = validateDecisionReason(reason, {
                required: verdict === 'REFUSEE',
            });
            setError(null);
            setReasonError(checked.error ?? null);
            if (checked.error) {
                reasonRef.current?.focus();
                return;
            }
            const outcome = await write(() =>
                decideVersion(diagramId, versionId, {
                    verdict,
                    motif: checked.value === '' ? null : checked.value,
                })
            );
            if (outcome.status === 'done') {
                toast({
                    title: t(`version_workflow.decided_toast.${verdict}`),
                    description: versionText(outcome.version),
                });
                closeDecideVersionDialog();
            } else if (outcome.status === 'failed') {
                setError(outcome.error);
                // Un autre relecteur a peut-être décidé avant.
                refresh();
            }
        },
        [
            closeDecideVersionDialog,
            diagramId,
            reason,
            refresh,
            t,
            versionId,
            versionText,
            write,
        ]
    );

    return (
        <Dialog
            open={open}
            // Pas de fermeture pendant l'envoi : on ne perd pas la réponse.
            onOpenChange={(nextOpen) => {
                if (!nextOpen && !isPending) {
                    closeDecideVersionDialog();
                }
            }}
        >
            <DialogContent
                className="flex max-h-[92vh] max-w-xl flex-col overflow-y-auto"
                data-testid="decide-version-dialog"
            >
                <DialogHeader>
                    <DialogTitle>
                        {t('version_workflow.decide_title')}
                    </DialogTitle>
                    <DialogDescription>
                        {t('version_workflow.decide_description')}
                    </DialogDescription>
                </DialogHeader>

                {list.status === 'loading' || roles.status === 'loading' ? (
                    <p className="text-sm text-muted-foreground">
                        {t('consult_version_dialog.loading')}
                    </p>
                ) : null}
                {list.status === 'error' ? (
                    <div className="grid justify-items-start gap-2">
                        <VersionErrorMessage
                            error={list.error}
                            forbidden={t('version_workflow.no_access')}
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
                {list.status === 'ready' && !version ? (
                    <p role="alert" className="text-sm text-destructive">
                        {t('consult_version_dialog.errors.unavailable')}
                    </p>
                ) : null}

                {version ? (
                    <>
                        <section className="grid gap-1 rounded-lg border p-3">
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                                <h3 className="min-w-0 break-words text-sm font-medium">
                                    {versionText(version)}
                                </h3>
                                <VersionStatusBadge status={version.statut} />
                            </div>
                            {version.description !== '' ? (
                                <p className="max-h-32 overflow-y-auto break-words text-sm">
                                    {version.description}
                                </p>
                            ) : null}
                            <VersionProgress version={version} />
                        </section>

                        <div className="grid justify-items-start gap-2">
                            <p className="text-sm text-muted-foreground">
                                {previous
                                    ? t('version_workflow.compare_hint')
                                    : t('version_workflow.no_previous')}
                            </p>
                            <Button
                                type="button"
                                variant="outline"
                                className="h-auto min-h-9 max-w-full whitespace-normal text-left"
                                data-testid="review-changes"
                                disabled={isPending}
                                onClick={() => {
                                    if (previous) {
                                        // Par-dessus : le motif saisi est gardé.
                                        openCompareVersionsDialog({
                                            initial: {
                                                first: previous.id,
                                                second: version.id,
                                            },
                                        });
                                    } else {
                                        closeDecideVersionDialog();
                                        openConsultVersionDialog();
                                    }
                                }}
                            >
                                <Scale className="mr-2 size-4 shrink-0" />
                                {previous
                                    ? t('version_workflow.compare_with', {
                                          name: versionText(previous),
                                      })
                                    : t('version_workflow.browse')}
                            </Button>
                        </div>
                    </>
                ) : null}

                {canDecide ? (
                    <div className="grid gap-2">
                        <Label htmlFor={reasonId}>
                            {t('version_workflow.reason')}
                        </Label>
                        <Textarea
                            id={reasonId}
                            ref={reasonRef}
                            value={reason}
                            onChange={(event) => {
                                setReason(event.target.value);
                                setReasonError(null);
                            }}
                            maxLength={DECISION_REASON_MAX_LENGTH}
                            rows={3}
                            disabled={isPending}
                            aria-invalid={reasonError !== null}
                            aria-describedby={`${reasonId}-help`}
                        />
                        <div
                            id={`${reasonId}-help`}
                            className="flex justify-between gap-2 text-xs text-muted-foreground"
                        >
                            {reasonError ? (
                                <span className="text-destructive">
                                    {t(
                                        `version_workflow.reason_errors.${reasonError}`
                                    )}
                                </span>
                            ) : (
                                <span>{t('version_workflow.reason_hint')}</span>
                            )}
                            <span className="shrink-0">
                                {countCharacters(reason)}/
                                {DECISION_REASON_MAX_LENGTH}
                            </span>
                        </div>
                    </div>
                ) : version && roles.status !== 'loading' ? (
                    <p
                        className="rounded-lg border bg-muted/50 p-3 text-sm"
                        data-testid="decision-unavailable"
                    >
                        {isReviewer
                            ? t('version_workflow.not_pending')
                            : t('version_workflow.reviewer_only')}
                    </p>
                ) : null}

                {error ? (
                    <VersionErrorMessage
                        error={error}
                        forbidden={t('version_workflow.reviewer_only')}
                        codes={{
                            STATUT_INVALIDE: t(
                                'version_workflow.codes.STATUT_INVALIDE'
                            ),
                        }}
                        uncertain={t('version_workflow.uncertain')}
                    />
                ) : null}

                <DialogFooter className="gap-2">
                    <DialogClose asChild>
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={isPending}
                        >
                            {t('consult_version_dialog.close')}
                        </Button>
                    </DialogClose>
                    {canDecide ? (
                        <>
                            <Button
                                type="button"
                                variant="destructive"
                                data-testid="reject-version"
                                disabled={isPending}
                                onClick={() => void decide('REFUSEE')}
                            >
                                <X className="mr-1 size-4" />
                                {t('version_workflow.reject')}
                            </Button>
                            <Button
                                type="button"
                                data-testid="approve-version"
                                disabled={isPending}
                                onClick={() => void decide('APPROUVEE')}
                            >
                                <Check className="mr-1 size-4" />
                                {t('version_workflow.approve')}
                            </Button>
                        </>
                    ) : null}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
