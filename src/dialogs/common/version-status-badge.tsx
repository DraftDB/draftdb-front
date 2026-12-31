import React from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/badge/badge';
import { cn } from '@/lib/utils';

const STATUSES: Record<string, string> = {
    BROUILLON: '',
    EN_ATTENTE:
        'border-amber-500/60 bg-amber-500/15 text-amber-800 hover:bg-amber-500/15 dark:text-amber-300',
    APPROUVEE:
        'border-green-600/50 bg-green-600/15 text-green-800 hover:bg-green-600/15 dark:text-green-300',
    REFUSEE:
        'border-red-600/50 bg-red-600/15 text-red-800 hover:bg-red-600/15 dark:text-red-300',
};

/** Statut d'une version nommée (RG-19). Une version automatique n'en a pas. */
export const VersionStatusBadge: React.FC<{ status: string | null }> = ({
    status,
}) => {
    const { t } = useTranslation();
    if (status === null || !(status in STATUSES)) {
        return null;
    }
    return (
        <Badge
            variant="secondary"
            className={cn('shrink-0 font-medium', STATUSES[status])}
            data-testid="version-status"
        >
            {t(`version_workflow.statuses.${status}`)}
        </Badge>
    );
};
