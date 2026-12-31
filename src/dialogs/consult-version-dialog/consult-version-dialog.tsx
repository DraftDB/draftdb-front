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
import { toast } from '@/components/toast/use-toast';
import { useChartDB } from '@/hooks/use-chartdb';
import { useDialog } from '@/hooks/use-dialog';
import { useMyRoles } from '@/hooks/use-my-roles';
import { useTempsReel } from '@/hooks/use-temps-reel';
import { useVersionHistory } from '@/hooks/use-version-history';
import { useVersionText } from '@/hooks/use-version-text';
import { useVersionWrite } from '@/hooks/use-version-write';
import type {
    ConsultedVersion,
    VersionSummary,
} from '@/lib/api/version-history';
import type { VersionApiError } from '@/lib/api/version-http';
import { submitVersion } from '@/lib/api/version-workflow';
import { VersionErrorMessage } from '../common/version-error-message';
import { VersionProgress } from '../common/version-progress';
import { VersionStatusBadge } from '../common/version-status-badge';
import { VersionViewer } from './version-viewer.tsx';

export interface ConsultVersionDialogProps {
    /** Même forme que les autres boîtes : l'état d'ouverture vient du DialogProvider. */
    dialog: { open: boolean };
}

export const ConsultVersionDialog: React.FC<ConsultVersionDialogProps> = ({
    dialog,
}) => {
    const open = dialog.open;
    const { t } = useTranslation();
    const { closeConsultVersionDialog, openDecideVersionDialog } = useDialog();
    // En mode API, l'UUID du projet est l'identifiant du diagramme.
    const { diagramId } = useChartDB();
    const { revisionVersions } = useTempsReel();
    const {
        list,
        consultingId,
        consult,
        cancelConsult,
        reload,
        refresh,
        applyVersion,
    } = useVersionHistory(diagramId, open, revisionVersions);
    const versionText = useVersionText();
    const roles = useMyRoles(open);
    const canSubmit = roles.status === 'known' && roles.isDesigner;
    const canDecide = roles.status === 'known' && roles.isReviewer;
    const { isPending: isSubmitting, write } = useVersionWrite();
    const [submitError, setSubmitError] = useState<VersionApiError | null>(
        null
    );
    const titleRef = useRef<HTMLHeadingElement>(null);

    // La version consultée vit ici, en mémoire seulement : la boîte reste
    // montée par le DialogProvider même fermée, et le visualiseur est
    // affiché tant que cet état est rempli.
    const [consulted, setConsulted] = useState<ConsultedVersion | null>(null);
    const [consultError, setConsultError] = useState<VersionApiError | null>(
        null
    );

    useEffect(() => {
        if (open) {
            setConsultError(null);
            setSubmitError(null);
        }
    }, [open]);

    const closeViewer = useCallback(() => {
        setConsulted(null);
    }, []);

    const errorText = useCallback(
        (error: VersionApiError): string => {
            switch (error.kind) {
                case 'unauthorized':
                    return t('consult_version_dialog.errors.unauthorized');
                case 'forbidden':
                    return t('consult_version_dialog.errors.forbidden');
                case 'unavailable':
                    return t('consult_version_dialog.errors.unavailable');
                case 'invalid':
                    return t('consult_version_dialog.errors.invalid');
                case 'server':
                    return t('consult_version_dialog.errors.server');
                case 'network':
                    return t('consult_version_dialog.errors.network');
                case 'timeout':
                    return t('consult_version_dialog.errors.timeout');
                case 'aborted':
                    return t('consult_version_dialog.errors.aborted');
                case 'bad_response':
                    return t('consult_version_dialog.errors.bad_response');
                case 'config':
                    return t('consult_version_dialog.errors.config');
            }
        },
        [t]
    );

    const handleSubmit = useCallback(
        async (version: VersionSummary) => {
            setConsultError(null);
            setSubmitError(null);
            const outcome = await write(() =>
                submitVersion(diagramId, version.id)
            );
            if (outcome.status === 'busy') {
                return;
            }
            if (outcome.status === 'done') {
                applyVersion(outcome.version);
                toast({
                    title: t('version_workflow.submitted_toast.title'),
                    description: t(
                        'version_workflow.submitted_toast.description'
                    ),
                });
                // Le bouton qui avait le focus a disparu.
                titleRef.current?.focus();
            } else {
                setSubmitError(outcome.error);
            }
            // Un refus vient souvent d'une liste périmée.
            refresh();
        },
        [applyVersion, diagramId, refresh, t, write]
    );

    const handleConsult = useCallback(
        async (versionId: string) => {
            setConsultError(null);
            setSubmitError(null);
            const outcome = await consult(versionId);
            if (outcome.status === 'consulted') {
                setConsulted(outcome.consulted);
                closeConsultVersionDialog();
                return;
            }
            // Annulée parce que la boîte a été fermée : rien à signaler.
            if (
                outcome.status === 'failed' &&
                outcome.error.kind !== 'aborted'
            ) {
                setConsultError(outcome.error);
            }
        },
        [closeConsultVersionDialog, consult]
    );

    const handleOpenChange = useCallback(
        (nextOpen: boolean) => {
            if (!nextOpen) {
                cancelConsult();
                closeConsultVersionDialog();
            }
        },
        [cancelConsult, closeConsultVersionDialog]
    );

    return (
        <>
            <Dialog open={open} onOpenChange={handleOpenChange}>
                <DialogContent className="flex max-w-2xl flex-col">
                    <DialogHeader>
                        <DialogTitle
                            ref={titleRef}
                            tabIndex={-1}
                            className="outline-none"
                        >
                            {t('consult_version_dialog.title')}
                        </DialogTitle>
                        <DialogDescription>
                            {t('consult_version_dialog.description')}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2 py-2">
                        {list.status === 'loading' ? (
                            <p className="text-sm text-muted-foreground">
                                {t('consult_version_dialog.loading')}
                            </p>
                        ) : null}

                        {list.status === 'error' ? (
                            <div
                                role="alert"
                                className="grid justify-items-start gap-2 text-sm text-destructive"
                            >
                                <p>{errorText(list.error)}</p>
                                {list.error.kind === 'invalid' &&
                                list.error.detail ? (
                                    <p>{list.error.detail}</p>
                                ) : null}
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

                        {list.status === 'ready' &&
                        list.versions.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                {t('consult_version_dialog.empty')}
                            </p>
                        ) : null}

                        {list.status === 'ready' && list.versions.length > 0 ? (
                            <ul className="grid max-h-[50vh] gap-2 overflow-y-auto">
                                {list.versions.map((version) => {
                                    const text = versionText(version);
                                    return (
                                        <li
                                            key={version.id}
                                            className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-2"
                                        >
                                            <VersionRow
                                                version={version}
                                                text={text}
                                            />
                                            <div className="flex shrink-0 flex-wrap justify-end gap-2">
                                                {canDecide &&
                                                version.statut ===
                                                    'EN_ATTENTE' ? (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        data-testid="decide-version"
                                                        aria-label={t(
                                                            'version_workflow.decide_named',
                                                            { name: text }
                                                        )}
                                                        onClick={() =>
                                                            openDecideVersionDialog(
                                                                {
                                                                    versionId:
                                                                        version.id,
                                                                }
                                                            )
                                                        }
                                                    >
                                                        {t(
                                                            'version_workflow.decide'
                                                        )}
                                                    </Button>
                                                ) : null}
                                                {canSubmit &&
                                                version.nature === 'NOMMEE' &&
                                                version.statut ===
                                                    'BROUILLON' ? (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        data-testid="submit-version"
                                                        aria-label={t(
                                                            'version_workflow.submit_named',
                                                            { name: text }
                                                        )}
                                                        disabled={isSubmitting}
                                                        onClick={() =>
                                                            void handleSubmit(
                                                                version
                                                            )
                                                        }
                                                    >
                                                        {t(
                                                            'version_workflow.submit'
                                                        )}
                                                    </Button>
                                                ) : null}
                                                <Button
                                                    type="button"
                                                    variant="secondary"
                                                    size="sm"
                                                    disabled={
                                                        consultingId !== null
                                                    }
                                                    onClick={() =>
                                                        void handleConsult(
                                                            version.id
                                                        )
                                                    }
                                                >
                                                    {consultingId === version.id
                                                        ? t(
                                                              'consult_version_dialog.consulting'
                                                          )
                                                        : t(
                                                              'consult_version_dialog.consult'
                                                          )}
                                                </Button>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : null}

                        {submitError ? (
                            <VersionErrorMessage
                                error={submitError}
                                forbidden={t(
                                    'version_workflow.submit_forbidden'
                                )}
                                codes={{
                                    STATUT_INVALIDE: t(
                                        'version_workflow.codes.STATUT_INVALIDE'
                                    ),
                                    AUCUN_RELECTEUR: t(
                                        'version_workflow.codes.AUCUN_RELECTEUR'
                                    ),
                                }}
                                uncertain={t('version_workflow.uncertain')}
                            />
                        ) : null}

                        {consultError ? (
                            <div
                                role="alert"
                                className="grid gap-1 text-sm text-destructive"
                            >
                                <p>{errorText(consultError)}</p>
                                {consultError.kind === 'invalid' &&
                                consultError.detail ? (
                                    <p>{consultError.detail}</p>
                                ) : null}
                            </div>
                        ) : null}
                    </div>

                    <DialogFooter className="flex gap-1 md:justify-end">
                        <DialogClose asChild>
                            <Button type="button" variant="secondary">
                                {t('consult_version_dialog.close')}
                            </Button>
                        </DialogClose>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {consulted ? (
                <VersionViewer
                    consulted={consulted}
                    onClose={closeViewer}
                    idProjet={diagramId}
                />
            ) : null}
        </>
    );
};

/** Nom, statut, demande d'approbation et décision d'une version. */
const VersionRow: React.FC<{ version: VersionSummary; text: string }> = ({
    version,
    text,
}) => (
    <div className="grid min-w-0 flex-1 basis-48 gap-1">
        <div className="flex min-w-0 items-center gap-2">
            {/* Nom venu du serveur : affiché comme du texte, jamais comme du HTML. */}
            <span className="min-w-0 truncate text-sm" title={text}>
                {text}
            </span>
            <VersionStatusBadge status={version.statut} />
        </div>
        <VersionProgress version={version} />
    </div>
);
