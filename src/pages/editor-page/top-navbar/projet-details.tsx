import React from 'react';
import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/popover/popover';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/tooltip/tooltip';
import { useChartDB } from '@/hooks/use-chartdb';
import { databaseTypeToLabelMap } from '@/lib/databases';
import { isApiConfigured } from '@/lib/api/http-client';

export interface ProjetDetailsProps {
    /** Description du projet (mode API), undefined s'il n'en a pas. */
    description?: string;
}

const DetailRow: React.FC<{ label: string; children: React.ReactNode }> = ({
    label,
    children,
}) => (
    <div className="grid grid-cols-[8.5rem_1fr] gap-2 py-1 text-sm">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="min-w-0 break-words">{children}</dd>
    </div>
);

/**
 * Bouton « Détails du projet » de la barre du haut : nom, description
 * complète, type de base, dates, nombre de tables et de relations.
 */
export const ProjetDetails: React.FC<ProjetDetailsProps> = ({
    description,
}) => {
    const { t } = useTranslation();
    const { currentDiagram } = useChartDB();
    const tables = (currentDiagram.tables ?? []).filter(
        (table) => !table.isView
    );

    return (
        <Popover>
            <Tooltip>
                <TooltipTrigger asChild>
                    <PopoverTrigger asChild>
                        <Button
                            variant="ghost"
                            className="ml-1 flex size-6 p-0 text-slate-500 hover:bg-background/50 dark:text-slate-400"
                            aria-label={t('projet_details.button')}
                            data-testid="projet-details-button"
                            onClick={(event) => event.stopPropagation()}
                        >
                            <Info strokeWidth="1.5" className="!size-4" />
                        </Button>
                    </PopoverTrigger>
                </TooltipTrigger>
                <TooltipContent>{t('projet_details.button')}</TooltipContent>
            </Tooltip>
            <PopoverContent
                className="w-96"
                align="center"
                data-testid="projet-details-popover"
            >
                <h2 className="mb-2 text-sm font-semibold">
                    {t('projet_details.title')}
                </h2>
                <dl className="divide-y">
                    <DetailRow label={t('projet_details.name')}>
                        {currentDiagram.name}
                    </DetailRow>
                    <DetailRow label={t('projet_details.description')}>
                        {description ? (
                            <span
                                className="block max-h-48 overflow-y-auto whitespace-pre-wrap"
                                data-testid="projet-details-description"
                            >
                                {description}
                            </span>
                        ) : (
                            <span className="italic text-muted-foreground">
                                {t('projet_details.no_description')}
                            </span>
                        )}
                    </DetailRow>
                    <DetailRow label={t('projet_details.database_type')}>
                        {databaseTypeToLabelMap[currentDiagram.databaseType]}
                    </DetailRow>
                    <DetailRow label={t('projet_details.created_at')}>
                        {currentDiagram.createdAt.toLocaleString()}
                    </DetailRow>
                    <DetailRow label={t('projet_details.updated_at')}>
                        {currentDiagram.updatedAt.toLocaleString()}
                    </DetailRow>
                    <DetailRow label={t('projet_details.tables')}>
                        {tables.length}
                    </DetailRow>
                    <DetailRow label={t('projet_details.relationships')}>
                        {currentDiagram.relationships?.length ?? 0}
                    </DetailRow>
                    {isApiConfigured() ? (
                        <DetailRow label={t('projet_details.identifier')}>
                            <code className="text-xs">{currentDiagram.id}</code>
                        </DetailRow>
                    ) : null}
                </dl>
            </PopoverContent>
        </Popover>
    );
};
