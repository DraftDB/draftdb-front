import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchCurrentDiagram, fetchVersion } from '@/lib/api/version-history';
import type { VersionSummary } from '@/lib/api/version-history';
import { VersionApiError } from '@/lib/api/version-http';
import {
    colorizeDiagram,
    diffDiagrams,
    isChronological,
} from '@/lib/domain/diagram-diff';
import type { DiagramDiff } from '@/lib/domain/diagram-diff';
import { DiagramDiffError } from '@/lib/domain/diagram-diff';

/** Valeur de sélection de l'état actuel du projet (ce n'est pas une version). */
export const CURRENT_STATE = 'current';

export interface ComparedSide {
    /** `null` pour l'état actuel. */
    version: VersionSummary | null;
    /** Schéma avec les couleurs de différence, prêt pour l'affichage. */
    diagram: Record<string, unknown>;
}

export interface ComparisonResult {
    /** La plus ancienne : la base de la comparaison. */
    base: ComparedSide;
    /** La plus récente. */
    target: ComparedSide;
    diff: DiagramDiff;
    /** Les deux versions ont été remises dans l'ordre chronologique. */
    reordered: boolean;
}

export type CompareError =
    | { kind: 'api'; error: VersionApiError }
    | { kind: 'diff' }
    | { kind: 'same' };

export type CompareState =
    | { status: 'idle' }
    | { status: 'loading' }
    | { status: 'done'; result: ComparisonResult }
    | { status: 'error'; error: CompareError };

interface RawSide {
    version: VersionSummary | null;
    diagram: Record<string, unknown>;
}

function toApiError(error: unknown): VersionApiError {
    return error instanceof VersionApiError
        ? error
        : new VersionApiError('network');
}

/**
 * Comparaison de deux versions, ou d'une version et de l'état actuel (CU 3.3).
 *
 * - aucune route nouvelle : les deux lectures sont celles du CU 3.2 (et du
 *   CU 1.6 pour l'état actuel), lancées ensemble ;
 * - pas d'affichage partiel : si l'une échoue, l'autre est annulée et rien
 *   n'est montré ;
 * - le calcul est local et rien n'est conservé : ni le résultat, ni les
 *   schémas ne sont écrits quelque part ;
 * - une réponse qui arrive après la fermeture ou après un nouvel essai est
 *   ignorée.
 */
export function useCompareVersions(projectId: string | undefined) {
    const [state, setState] = useState<CompareState>({ status: 'idle' });
    const controllerRef = useRef<AbortController | null>(null);
    const runRef = useRef(0);

    const cancel = useCallback(() => {
        runRef.current += 1;
        controllerRef.current?.abort();
        controllerRef.current = null;
    }, []);

    useEffect(() => cancel, [cancel]);

    const reset = useCallback(() => {
        cancel();
        setState({ status: 'idle' });
    }, [cancel]);

    const compare = useCallback(
        async (first: string, second: string): Promise<void> => {
            cancel();
            if (projectId === undefined) {
                setState({
                    status: 'error',
                    error: {
                        kind: 'api',
                        error: new VersionApiError('config'),
                    },
                });
                return;
            }
            // Même version des deux côtés : aucun appel.
            if (first === second) {
                setState({ status: 'error', error: { kind: 'same' } });
                return;
            }

            const run = runRef.current;
            const controller = new AbortController();
            controllerRef.current = controller;
            setState({ status: 'loading' });

            const load = async (selection: string): Promise<RawSide> => {
                if (selection === CURRENT_STATE) {
                    return {
                        version: null,
                        diagram: await fetchCurrentDiagram(projectId, {
                            signal: controller.signal,
                        }),
                    };
                }
                const consulted = await fetchVersion(projectId, selection, {
                    signal: controller.signal,
                });
                return {
                    version: consulted.version,
                    diagram: consulted.diagramme,
                };
            };

            try {
                const [a, b] = await Promise.all([load(first), load(second)]);
                if (run !== runRef.current) {
                    return;
                }
                const sideOf = (side: RawSide) => ({
                    isCurrent: side.version === null,
                    sequence: side.version?.numeroSequence ?? null,
                    date: side.version?.dateCreation ?? null,
                });
                const ordered = isChronological(sideOf(a), sideOf(b));
                const [older, newer] = ordered ? [a, b] : [b, a];

                const diff = diffDiagrams(older.diagram, newer.diagram);
                setState({
                    status: 'done',
                    result: {
                        base: {
                            version: older.version,
                            diagram: colorizeDiagram(
                                older.diagram,
                                diff.tableStatus,
                                ['removed', 'changed']
                            ),
                        },
                        target: {
                            version: newer.version,
                            diagram: colorizeDiagram(
                                newer.diagram,
                                diff.tableStatus,
                                ['added', 'changed']
                            ),
                        },
                        diff,
                        reordered: !ordered,
                    },
                });
            } catch (error) {
                // Une des deux lectures a échoué : l'autre est arrêtée.
                controller.abort();
                if (run !== runRef.current) {
                    return;
                }
                setState({
                    status: 'error',
                    error:
                        error instanceof DiagramDiffError
                            ? { kind: 'diff' }
                            : { kind: 'api', error: toApiError(error) },
                });
            } finally {
                if (controllerRef.current === controller) {
                    controllerRef.current = null;
                }
            }
        },
        [cancel, projectId]
    );

    return { state, compare, reset };
}
