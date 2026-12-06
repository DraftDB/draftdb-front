import React, { useCallback } from 'react';
import { AlertTriangle, CircleAlert, Loader2, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { ScrollArea } from '@/components/scroll-area/scroll-area';
import { EmptyState } from '@/components/empty-state/empty-state';
import { useChartDB } from '@/hooks/use-chartdb';
import { useCoherence } from '@/hooks/use-coherence';
import { useFocusOn } from '@/hooks/use-focus-on';
import type { CoherenceAlert } from '@/lib/api/coherence-api';
import { locateElement } from '@/lib/coherence/locate-element';

export interface CoherenceSectionProps {}

interface AlertRowProps {
    alert: CoherenceAlert;
    severity: 'error' | 'warning';
    onSelect: (alert: CoherenceAlert) => void;
    canSelect: boolean;
    goToLabel: string;
}

const AlertRow: React.FC<AlertRowProps> = ({
    alert,
    severity,
    onSelect,
    canSelect,
    goToLabel,
}) => {
    const Icon = severity === 'error' ? CircleAlert : AlertTriangle;
    return (
        <li>
            <button
                type="button"
                data-testid={`coherence-alert-${alert.code}`}
                disabled={!canSelect}
                title={canSelect ? goToLabel : undefined}
                onClick={() => onSelect(alert)}
                className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent disabled:cursor-default disabled:hover:bg-transparent"
            >
                <Icon
                    className={
                        severity === 'error'
                            ? 'mt-0.5 size-4 shrink-0 text-destructive'
                            : 'mt-0.5 size-4 shrink-0 text-amber-500'
                    }
                />
                <span className="flex flex-col">
                    <span className="text-[11px] font-semibold uppercase text-muted-foreground">
                        {alert.code}
                    </span>
                    <span>{alert.message}</span>
                </span>
            </button>
        </li>
    );
};

export const CoherenceSection: React.FC<CoherenceSectionProps> = () => {
    const { t } = useTranslation();
    const { tables, relationships, getRelationship } = useChartDB();
    const { focusOnTable, focusOnRelationship } = useFocusOn();
    const {
        report,
        stale,
        loading,
        canVerifyOnServer,
        verify,
        numeroSequence,
    } = useCoherence();

    const handleSelect = useCallback(
        (alert: CoherenceAlert) => {
            const located = locateElement(
                alert.id_element,
                tables,
                relationships
            );
            if (!located) {
                return;
            }
            if (located.kind === 'relationship') {
                const relationship = getRelationship(located.relationshipId);
                if (relationship) {
                    focusOnRelationship(
                        relationship.id,
                        relationship.sourceTableId,
                        relationship.targetTableId
                    );
                }
                return;
            }
            focusOnTable(located.tableId);
        },
        [
            tables,
            relationships,
            getRelationship,
            focusOnTable,
            focusOnRelationship,
        ]
    );

    const isLocatable = useCallback(
        (alert: CoherenceAlert) =>
            locateElement(alert.id_element, tables, relationships) !== null,
        [tables, relationships]
    );

    const goToLabel = t('coherence_panel.go_to_element');

    const sourceLabel =
        report === null
            ? null
            : numeroSequence !== undefined
              ? `${t('coherence_panel.source_server')} · ${t('coherence_panel.sequence', { n: numeroSequence })}`
              : t('coherence_panel.source_server');

    const renderGroup = (
        alerts: CoherenceAlert[],
        severity: 'error' | 'warning'
    ) =>
        alerts.length === 0 ? null : (
            <div className="mb-3" data-testid={`coherence-${severity}s`}>
                <h3 className="px-2 py-1 text-xs font-semibold text-muted-foreground">
                    {t(
                        severity === 'error'
                            ? 'coherence_panel.errors'
                            : 'coherence_panel.warnings',
                        { n: alerts.length }
                    )}
                </h3>
                <ul>
                    {alerts.map((alert, index) => (
                        <AlertRow
                            key={`${alert.code}-${alert.id_element ?? ''}-${index}`}
                            alert={alert}
                            severity={severity}
                            onSelect={handleSelect}
                            canSelect={isLocatable(alert)}
                            goToLabel={goToLabel}
                        />
                    ))}
                </ul>
            </div>
        );

    return (
        <section
            className="flex flex-1 flex-col overflow-hidden px-2"
            data-testid="coherence-section"
        >
            <div className="flex flex-col gap-2 py-2">
                <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold">
                        {t('coherence_panel.title')}
                    </h2>
                    {canVerifyOnServer ? (
                        <Button
                            variant="secondary"
                            className="h-8 gap-1 p-2 text-xs"
                            disabled={loading}
                            onClick={() => void verify()}
                        >
                            {loading ? (
                                <Loader2 className="size-4 animate-spin" />
                            ) : (
                                <ShieldCheck className="size-4" />
                            )}
                            {loading
                                ? t('coherence_panel.verifying')
                                : t('coherence_panel.verify_button')}
                        </Button>
                    ) : null}
                </div>
                {sourceLabel !== null ? (
                    <p
                        className="text-xs text-muted-foreground"
                        data-testid="coherence-source"
                    >
                        {sourceLabel}
                    </p>
                ) : null}
                {stale ? (
                    <p
                        className="text-xs text-amber-600"
                        data-testid="coherence-stale"
                    >
                        {t('coherence_panel.stale')}
                    </p>
                ) : null}
                {!canVerifyOnServer ? (
                    <p
                        className="text-xs text-muted-foreground"
                        data-testid="coherence-local-mode"
                    >
                        {t('coherence_panel.local_mode')}
                    </p>
                ) : null}
            </div>
            <ScrollArea className="h-full">
                {report === null ? (
                    canVerifyOnServer ? (
                        <p
                            className="px-2 py-4 text-sm text-muted-foreground"
                            data-testid="coherence-not-checked"
                        >
                            {t('coherence_panel.not_checked')}
                        </p>
                    ) : null
                ) : report.erreurs.length + report.avertissements.length ===
                  0 ? (
                    // Périmé : « aucun problème » ne vaut plus pour le schéma actuel.
                    stale ? null : (
                        <EmptyState
                            title={t('coherence_panel.no_issues')}
                            description={t(
                                'coherence_panel.no_issues_description'
                            )}
                            className="mt-10"
                        />
                    )
                ) : (
                    <>
                        {renderGroup(report.erreurs, 'error')}
                        {renderGroup(report.avertissements, 'warning')}
                    </>
                )}
            </ScrollArea>
        </section>
    );
};
