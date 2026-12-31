import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRight, Database, Play, Scale } from 'lucide-react';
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/select/select';
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from '@/components/tabs/tabs';
import { useChartDB } from '@/hooks/use-chartdb';
import { useDialog } from '@/hooks/use-dialog';
import {
    CURRENT_STATE,
    useCompareVersions,
} from '@/hooks/use-compare-versions';
import type { ComparedSide, CompareError } from '@/hooks/use-compare-versions';
import { useVersionHistory } from '@/hooks/use-version-history';
import type { VersionSummary } from '@/lib/api/version-history';
import { DIFF_COLORS } from '@/lib/domain/diagram-diff';
import type {
    DiffCounts,
    DiffEntry,
    DiffKind,
} from '@/lib/domain/diagram-diff';
import { describeVersion, formatVersionDate } from '@/lib/domain/version-label';
import { ReadonlyDiagram } from './readonly-diagram';

export interface CompareVersionsDialogProps {
    /** Même forme que les autres boîtes : l'état d'ouverture vient du DialogProvider. */
    dialog: { open: boolean };
    /** Versions à comparer dès l'ouverture (relecture, CU 3.5). */
    initial?: { first: string; second: string };
}

const KINDS: DiffKind[] = ['added', 'removed', 'changed'];

export const CompareVersionsDialog: React.FC<CompareVersionsDialogProps> = ({
    dialog,
    initial,
}) => {
    const open = dialog.open;
    const { t, i18n } = useTranslation();
    const { closeCompareVersionsDialog } = useDialog();
    // En mode API, l'UUID du projet est l'identifiant du diagramme.
    const { diagramId } = useChartDB();
    const { list, reload } = useVersionHistory(diagramId, open);
    const { state, compare, reset } = useCompareVersions(diagramId);

    const [first, setFirst] = useState('');
    const [second, setSecond] = useState('');

    // À chaque ouverture : choix et résultat repartent de zéro, ou des versions
    // demandées.
    useEffect(() => {
        if (open) {
            setFirst(initial?.first ?? '');
            setSecond(initial?.second ?? '');
            reset();
            if (initial) {
                void compare(initial.first, initial.second);
            }
        }
    }, [open, initial, compare, reset]);

    const versionText = useCallback(
        (version: VersionSummary): string => {
            const label = describeVersion(version);
            switch (label.kind) {
                case 'named':
                    return label.name;
                case 'numbered':
                    return t('compare_versions_dialog.numbered_version', {
                        numero: label.numero,
                    });
                case 'automatic':
                    return label.date
                        ? `${t('compare_versions_dialog.automatic_version')} · ${formatVersionDate(label.date, i18n.language)}`
                        : t('compare_versions_dialog.automatic_version');
            }
        },
        [i18n.language, t]
    );

    const sideText = useCallback(
        (side: ComparedSide): string =>
            side.version === null
                ? t('compare_versions_dialog.current_state')
                : versionText(side.version),
        [t, versionText]
    );

    const errorText = useCallback(
        (error: CompareError): string => {
            if (error.kind === 'same') {
                return t('compare_versions_dialog.errors.same');
            }
            if (error.kind === 'diff') {
                return t('compare_versions_dialog.errors.compare_failed');
            }
            return t(`compare_versions_dialog.errors.${error.error.kind}`);
        },
        [t]
    );

    const versions = list.status === 'ready' ? list.versions : [];
    const canCompare =
        list.status === 'ready' &&
        first !== '' &&
        second !== '' &&
        first !== second &&
        state.status !== 'loading';

    const handleCompare = useCallback(() => {
        if (canCompare) {
            void compare(first, second);
        }
    }, [canCompare, compare, first, second]);

    const handleSwap = useCallback(() => {
        setFirst(second);
        setSecond(first);
    }, [first, second]);

    const handleOpenChange = useCallback(
        (nextOpen: boolean) => {
            if (!nextOpen) {
                reset();
                closeCompareVersionsDialog();
            }
        },
        [closeCompareVersionsDialog, reset]
    );

    const options = (other: string) => (
        <SelectContent>
            <SelectItem
                value={CURRENT_STATE}
                disabled={other === CURRENT_STATE}
            >
                {t('compare_versions_dialog.current_state')}
            </SelectItem>
            {versions.map((version) => (
                <SelectItem
                    key={version.id}
                    value={version.id}
                    disabled={other === version.id}
                >
                    {/* Nom venu du serveur : du texte, jamais du HTML. */}
                    {versionText(version)}
                </SelectItem>
            ))}
        </SelectContent>
    );

    const result = state.status === 'done' ? state.result : null;

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="flex max-h-[92vh] max-w-[min(1100px,95vw)] flex-col overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Scale className="size-5" />
                        {t('compare_versions_dialog.title')}
                    </DialogTitle>
                    <DialogDescription>
                        {t('compare_versions_dialog.description')}
                    </DialogDescription>
                </DialogHeader>

                {list.status === 'loading' ? (
                    <p className="text-sm text-muted-foreground">
                        {t('compare_versions_dialog.loading')}
                    </p>
                ) : null}
                {list.status === 'error' ? (
                    <div
                        role="alert"
                        className="grid justify-items-start gap-2 text-sm text-destructive"
                    >
                        <p>
                            {t(
                                `compare_versions_dialog.errors.${list.error.kind}`
                            )}
                        </p>
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={reload}
                        >
                            {t('compare_versions_dialog.retry')}
                        </Button>
                    </div>
                ) : null}

                {list.status === 'ready' ? (
                    <div className="grid items-end gap-3 rounded-md border p-3 md:grid-cols-[1fr_auto_1fr_auto]">
                        <div className="grid gap-1">
                            <span className="text-sm font-medium">
                                {t('compare_versions_dialog.first_version')}
                            </span>
                            <Select value={first} onValueChange={setFirst}>
                                <SelectTrigger>
                                    <SelectValue
                                        placeholder={t(
                                            'compare_versions_dialog.choose_version'
                                        )}
                                    />
                                </SelectTrigger>
                                {options(second)}
                            </Select>
                        </div>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t('compare_versions_dialog.swap')}
                            disabled={first === '' && second === ''}
                            onClick={handleSwap}
                        >
                            <ArrowLeftRight className="size-4" />
                        </Button>
                        <div className="grid gap-1">
                            <span className="text-sm font-medium">
                                {t('compare_versions_dialog.second_version')}
                            </span>
                            <Select value={second} onValueChange={setSecond}>
                                <SelectTrigger>
                                    <SelectValue
                                        placeholder={t(
                                            'compare_versions_dialog.choose_version'
                                        )}
                                    />
                                </SelectTrigger>
                                {options(first)}
                            </Select>
                        </div>
                        <Button
                            type="button"
                            disabled={!canCompare}
                            onClick={handleCompare}
                        >
                            <Play className="mr-1 size-4" />
                            {state.status === 'loading'
                                ? t('compare_versions_dialog.comparing')
                                : t('compare_versions_dialog.compare')}
                        </Button>
                    </div>
                ) : null}

                {state.status === 'error' ? (
                    <div role="alert" className="text-sm text-destructive">
                        <p>{errorText(state.error)}</p>
                        {state.error.kind === 'api' &&
                        state.error.error.kind === 'invalid' &&
                        state.error.error.detail ? (
                            <p>{state.error.error.detail}</p>
                        ) : null}
                    </div>
                ) : null}

                {result ? (
                    <>
                        {result.reordered ? (
                            <p className="text-xs text-muted-foreground">
                                {t('compare_versions_dialog.reordered')}
                            </p>
                        ) : null}
                        <div className="grid gap-3 md:grid-cols-2">
                            {[result.base, result.target].map((side, index) => (
                                <section
                                    key={index}
                                    className="overflow-hidden rounded-md border"
                                >
                                    <h3 className="flex items-center gap-2 border-b bg-muted/50 px-3 py-2 text-sm font-medium">
                                        <Database className="size-4 shrink-0" />
                                        <span className="truncate">
                                            {sideText(side)}
                                        </span>
                                    </h3>
                                    <div className="relative h-[300px] w-full">
                                        <ReadonlyDiagram
                                            diagram={side.diagram}
                                            errorText={t(
                                                'compare_versions_dialog.errors.compare_failed'
                                            )}
                                        />
                                    </div>
                                </section>
                            ))}
                        </div>

                        <Tabs defaultValue="differences">
                            <TabsList>
                                <TabsTrigger value="differences">
                                    {t(
                                        'compare_versions_dialog.tab_differences'
                                    )}
                                </TabsTrigger>
                                <TabsTrigger value="description">
                                    {t(
                                        'compare_versions_dialog.tab_description'
                                    )}
                                </TabsTrigger>
                            </TabsList>

                            <TabsContent value="differences">
                                {result.diff.isEmpty ? (
                                    <p className="py-2 text-sm">
                                        {t(
                                            'compare_versions_dialog.no_difference'
                                        )}
                                    </p>
                                ) : (
                                    <>
                                        <ul className="divide-y rounded-md border">
                                            {KINDS.map((kind) => (
                                                <li
                                                    key={kind}
                                                    className="flex items-center gap-3 px-3 py-2 text-sm"
                                                >
                                                    <span
                                                        aria-hidden="true"
                                                        className="size-3 shrink-0 rounded-full"
                                                        style={{
                                                            backgroundColor:
                                                                DIFF_COLORS[
                                                                    kind
                                                                ],
                                                        }}
                                                    />
                                                    <span className="w-44 shrink-0 font-medium">
                                                        {t(
                                                            `compare_versions_dialog.summary.${kind}`
                                                        )}
                                                    </span>
                                                    <span>
                                                        {countsText(
                                                            result.diff[kind],
                                                            t
                                                        )}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                        <ul className="mt-3 grid max-h-52 gap-1 overflow-y-auto text-sm">
                                            {result.diff.entries.map(
                                                (entry) => (
                                                    <EntryRow
                                                        key={`${entry.object}-${entry.kind}-${entry.id}`}
                                                        entry={entry}
                                                    />
                                                )
                                            )}
                                        </ul>
                                    </>
                                )}
                            </TabsContent>

                            <TabsContent value="description">
                                <div className="grid gap-3 md:grid-cols-2">
                                    {[result.base, result.target].map(
                                        (side, index) => (
                                            <section
                                                key={index}
                                                className="grid gap-1 rounded-md border p-3 text-sm"
                                            >
                                                <h4 className="font-medium">
                                                    {sideText(side)}
                                                </h4>
                                                {side.version === null ? (
                                                    <p className="text-muted-foreground">
                                                        {t(
                                                            'compare_versions_dialog.current_state_description'
                                                        )}
                                                    </p>
                                                ) : (
                                                    <>
                                                        {side.version
                                                            .dateCreation ? (
                                                            <p className="text-xs text-muted-foreground">
                                                                {formatVersionDate(
                                                                    new Date(
                                                                        side
                                                                            .version
                                                                            .dateCreation
                                                                    ),
                                                                    i18n.language
                                                                )}
                                                            </p>
                                                        ) : null}
                                                        <p className="whitespace-pre-wrap break-words">
                                                            {side.version
                                                                .description !==
                                                            ''
                                                                ? side.version
                                                                      .description
                                                                : t(
                                                                      'compare_versions_dialog.no_description'
                                                                  )}
                                                        </p>
                                                    </>
                                                )}
                                            </section>
                                        )
                                    )}
                                </div>
                            </TabsContent>
                        </Tabs>
                    </>
                ) : null}

                <DialogFooter className="flex gap-1 md:justify-end">
                    <DialogClose asChild>
                        <Button type="button" variant="secondary">
                            {t('compare_versions_dialog.close')}
                        </Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

type TFunction = ReturnType<typeof useTranslation>['t'];

/** « 1 table, 2 colonnes » : seuls les nombres passent par l'interpolation. */
function countsText(counts: DiffCounts, t: TFunction): string {
    const parts: string[] = [];
    if (counts.tables > 0) {
        parts.push(
            t('compare_versions_dialog.count.tables', { count: counts.tables })
        );
    }
    if (counts.fields > 0) {
        parts.push(
            t('compare_versions_dialog.count.fields', { count: counts.fields })
        );
    }
    if (counts.indexes > 0) {
        parts.push(
            t('compare_versions_dialog.count.indexes', {
                count: counts.indexes,
            })
        );
    }
    if (counts.relationships > 0) {
        parts.push(
            t('compare_versions_dialog.count.relationships', {
                count: counts.relationships,
            })
        );
    }
    return parts.length > 0
        ? parts.join(', ')
        : t('compare_versions_dialog.count.none');
}

const EntryRow: React.FC<{ entry: DiffEntry }> = ({ entry }) => {
    const { t } = useTranslation();
    return (
        <li className="grid gap-0.5">
            <div className="flex items-start gap-2">
                <span
                    aria-hidden="true"
                    className="mt-1.5 size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: DIFF_COLORS[entry.kind] }}
                />
                {/* Noms venus du serveur : texte brut, assemblé sans interpolation. */}
                <span className="break-words">
                    {t(`compare_versions_dialog.object.${entry.object}`)}{' '}
                    <strong>« {entry.name} »</strong>{' '}
                    {t(`compare_versions_dialog.kind.${entry.kind}`)}
                    {entry.tableName !== '' && entry.object !== 'table' ? (
                        <>
                            {' '}
                            {t('compare_versions_dialog.in_table')}{' '}
                            <strong>« {entry.tableName} »</strong>
                        </>
                    ) : null}
                </span>
            </div>
            {entry.changes.map((change) => (
                <p
                    key={change.attribute}
                    className="break-words pl-4 text-xs text-muted-foreground"
                >
                    {t(
                        `compare_versions_dialog.attributes.${change.attribute}`,
                        {
                            defaultValue: change.attribute,
                        }
                    )}{' '}
                    : « {change.before} » → « {change.after} »
                </p>
            ))}
        </li>
    );
};
