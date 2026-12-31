import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VersionSummary } from '@/lib/api/version-history';
import { formatVersionDate } from '@/lib/domain/version-label';

/** Demande d'approbation et décision : qui, quand et pourquoi (RG-20). */
export const VersionProgress: React.FC<{ version: VersionSummary }> = ({
    version: { soumetteur, dateSoumission, decision },
}) => {
    const { t, i18n } = useTranslation();
    const date = (value: string) =>
        formatVersionDate(new Date(value), i18n.language);
    return (
        <>
            {soumetteur && dateSoumission ? (
                <p className="break-words text-xs text-muted-foreground">
                    {t('version_workflow.submitted_by', {
                        login: soumetteur,
                        date: date(dateSoumission),
                    })}
                </p>
            ) : null}
            {decision ? (
                <div
                    className="grid gap-0.5 text-xs text-muted-foreground"
                    data-testid="version-decision"
                >
                    <p className="break-words">
                        {t(`version_workflow.decided_by.${decision.verdict}`, {
                            login: decision.relecteur ?? '?',
                            date: decision.date ? date(decision.date) : '?',
                        })}
                    </p>
                    {decision.motif ? (
                        <p className="break-words text-foreground">
                            {t('version_workflow.reason_shown')}{' '}
                            {decision.motif}
                        </p>
                    ) : null}
                </div>
            ) : null}
        </>
    );
};
