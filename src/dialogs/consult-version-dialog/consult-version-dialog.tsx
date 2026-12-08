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
import { useVersionHistory } from '@/hooks/use-version-history';
import type {
    ConsultedVersion,
    VersionSummary,
} from '@/lib/api/version-history';
import type { VersionApiError } from '@/lib/api/version-http';
import { describeVersion, formatVersionDate } from '@/lib/domain/version-label';
import { VersionViewer } from './version-viewer.tsx';

export interface ConsultVersionDialogProps {
    /** Même forme que les autres boîtes : l'état d'ouverture vient du DialogProvider. */
    dialog: { open: boolean };
}

export const ConsultVersionDialog: React.FC<ConsultVersionDialogProps> = ({
    dialog,
}) => {
    const open = dialog.open;
    const { t, i18n } = useTranslation();
    const { closeConsultVersionDialog } = useDialog();
    // En mode API, l'UUID du projet est l'identifiant du diagramme.
    const { diagramId } = useChartDB();
    const { list, consultingId, consult, cancelConsult, reload } =
        useVersionHistory(diagramId, open);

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
        }
    }, [open]);

    const closeViewer = useCallback(() => {
        setConsulted(null);
    }, []);

    const versionText = useCallback(
        (version: VersionSummary): string => {
            const label = describeVersion(version);
            switch (label.kind) {
                case 'named':
                    return label.name;
                case 'numbered':
                    return t('consult_version_dialog.numbered_version', {
                        numero: label.numero,
                    });
                case 'automatic':
                    return label.date
                        ? `${t('consult_version_dialog.automatic_version')} · ${formatVersionDate(label.date, i18n.language)}`
                        : t('consult_version_dialog.automatic_version');
            }
        },
        [i18n.language, t]
    );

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

    const handleConsult = useCallback(
        async (versionId: string) => {
            setConsultError(null);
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
                <DialogContent className="flex flex-col">
                    <DialogHeader>
                        <DialogTitle>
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
                                            className="flex items-center justify-between gap-3 rounded-md border p-2"
                                        >
                                            {/* Nom venu du serveur : affiché comme du texte, jamais comme du HTML. */}
                                            <span
                                                className="min-w-0 truncate text-sm"
                                                title={text}
                                            >
                                                {text}
                                            </span>
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                size="sm"
                                                disabled={consultingId !== null}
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
                                        </li>
                                    );
                                })}
                            </ul>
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
                <VersionViewer consulted={consulted} onClose={closeViewer} />
            ) : null}
        </>
    );
};
