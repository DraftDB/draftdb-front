import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ClipboardCheck } from 'lucide-react';
import { Button } from '@/components/button/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/popover/popover';
import { useAuth } from '@/hooks/use-auth';
import { useChartDB } from '@/hooks/use-chartdb';
import { useDialog } from '@/hooks/use-dialog';
import { useTempsReel } from '@/hooks/use-temps-reel';
import { useVersionHistory } from '@/hooks/use-version-history';
import { useVersionText } from '@/hooks/use-version-text';
import { formatVersionDate } from '@/lib/domain/version-label';

/** Versions en attente d'une décision, pour les relecteurs (CU 3.4 et 3.5). */
export const PendingVersions: React.FC = () => {
    const { t, i18n } = useTranslation();
    const { compte } = useAuth();
    const { diagramId } = useChartDB();
    const { personnes, revisionVersions } = useTempsReel();
    const { openDecideVersionDialog } = useDialog();
    const versionText = useVersionText();
    const [open, setOpen] = useState(false);
    const isReviewer = personnes.some(
        ({ id, estRelecteur }) => id === compte?.id && estRelecteur
    );
    const { list } = useVersionHistory(diagramId, isReviewer, revisionVersions);
    const pending =
        isReviewer && list.status === 'ready'
            ? list.versions.filter(({ statut }) => statut === 'EN_ATTENTE')
            : [];
    if (pending.length === 0) {
        return null;
    }

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                className="flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-xs text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={t('version_workflow.pending_count', {
                    count: pending.length,
                })}
                data-testid="pending-versions"
            >
                <ClipboardCheck className="size-3.5 shrink-0" />
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-medium text-black">
                    {pending.length}
                </span>
            </PopoverTrigger>
            <PopoverContent
                align="end"
                className="grid gap-3"
                aria-label={t('version_workflow.pending_title')}
            >
                <p className="text-sm font-medium">
                    {t('version_workflow.pending_title')}
                </p>
                <ul className="grid max-h-60 gap-3 overflow-y-auto">
                    {pending.map((version) => (
                        <li
                            key={version.id}
                            className="flex items-center justify-between gap-2"
                        >
                            <span className="grid min-w-0 gap-0.5">
                                <span className="break-words text-sm">
                                    {versionText(version)}
                                </span>
                                {version.soumetteur &&
                                version.dateSoumission ? (
                                    <span className="break-words text-xs text-muted-foreground">
                                        {t('version_workflow.submitted_by', {
                                            login: version.soumetteur,
                                            date: formatVersionDate(
                                                new Date(
                                                    version.dateSoumission
                                                ),
                                                i18n.language
                                            ),
                                        })}
                                    </span>
                                ) : null}
                            </span>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                aria-label={t('version_workflow.review_named', {
                                    name: versionText(version),
                                })}
                                onClick={() => {
                                    setOpen(false);
                                    openDecideVersionDialog({
                                        versionId: version.id,
                                    });
                                }}
                            >
                                {t('version_workflow.review')}
                            </Button>
                        </li>
                    ))}
                </ul>
            </PopoverContent>
        </Popover>
    );
};
