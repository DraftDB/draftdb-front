import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchVersion, listVersions } from '@/lib/api/version-history';
import type {
    ConsultedVersion,
    VersionSummary,
} from '@/lib/api/version-history';
import { VersionApiError } from '@/lib/api/version-http';

export type VersionListState =
    | { status: 'loading' }
    | { status: 'ready'; versions: VersionSummary[] }
    | { status: 'error'; error: VersionApiError };

export type ConsultOutcome =
    | { status: 'consulted'; consulted: ConsultedVersion }
    | { status: 'failed'; error: VersionApiError }
    | { status: 'busy' };

function toApiError(error: unknown): VersionApiError {
    return error instanceof VersionApiError
        ? error
        : new VersionApiError('network');
}

/**
 * Historique des versions d'un projet (CU 3.2).
 *
 * - la liste est chargée à chaque ouverture (`active`) : elle n'écrit rien
 *   côté serveur ;
 * - `revision` change quand le serveur annonce une version modifiée (temps
 *   réel) : la liste est relue, celle affichée reste en attendant ;
 * - la consultation n'a lieu que sur un clic explicite (elle est tracée au
 *   journal d'activité) : un seul envoi à la fois, annulable ;
 * - une réponse qui arrive après la fermeture est ignorée.
 */
export function useVersionHistory(
    projectId: string | undefined,
    active: boolean,
    revision = 0
) {
    const [list, setList] = useState<VersionListState>({ status: 'loading' });
    const [consultingId, setConsultingId] = useState<string | null>(null);
    const [reloadCount, setReloadCount] = useState(0);
    const [refreshCount, setRefreshCount] = useState(0);
    const shownRef = useRef<{ projectId?: string; reloadCount: number }>();
    const busyRef = useRef(false);
    const mountedRef = useRef(true);
    const consultControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            consultControllerRef.current?.abort();
        };
    }, []);

    useEffect(() => {
        if (!active) {
            shownRef.current = undefined;
            return;
        }
        if (projectId === undefined) {
            setList({ status: 'error', error: new VersionApiError('config') });
            return;
        }
        const controller = new AbortController();
        // Même liste, relue : elle reste affichée, même si la relecture échoue.
        const isRefresh =
            shownRef.current?.projectId === projectId &&
            shownRef.current.reloadCount === reloadCount;
        shownRef.current = { projectId, reloadCount };
        if (!isRefresh) {
            setList({ status: 'loading' });
        }
        listVersions(projectId, { signal: controller.signal })
            .then((versions) => {
                if (!controller.signal.aborted) {
                    setList({ status: 'ready', versions });
                }
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    setList((previous) =>
                        isRefresh && previous.status === 'ready'
                            ? previous
                            : { status: 'error', error: toApiError(error) }
                    );
                }
            });
        return () => controller.abort();
    }, [active, projectId, reloadCount, refreshCount, revision]);

    const reload = useCallback(() => {
        setReloadCount((count) => count + 1);
    }, []);

    const refresh = useCallback(() => {
        setRefreshCount((count) => count + 1);
    }, []);

    /** Réponse du serveur à une écriture : affichée sans attendre la relecture. */
    const applyVersion = useCallback((version: VersionSummary) => {
        setList((previous) =>
            previous.status === 'ready'
                ? {
                      status: 'ready',
                      versions: previous.versions.map((item) =>
                          item.id === version.id ? version : item
                      ),
                  }
                : previous
        );
    }, []);

    const cancelConsult = useCallback(() => {
        consultControllerRef.current?.abort();
    }, []);

    const consult = useCallback(
        async (versionId: string): Promise<ConsultOutcome> => {
            if (busyRef.current) {
                return { status: 'busy' };
            }
            if (projectId === undefined) {
                return {
                    status: 'failed',
                    error: new VersionApiError('config'),
                };
            }

            busyRef.current = true;
            setConsultingId(versionId);
            const controller = new AbortController();
            consultControllerRef.current = controller;
            try {
                const consulted = await fetchVersion(projectId, versionId, {
                    signal: controller.signal,
                });
                return { status: 'consulted', consulted };
            } catch (error) {
                return { status: 'failed', error: toApiError(error) };
            } finally {
                consultControllerRef.current = null;
                busyRef.current = false;
                if (mountedRef.current) {
                    setConsultingId(null);
                }
            }
        },
        [projectId]
    );

    return {
        list,
        consultingId,
        consult,
        cancelConsult,
        reload,
        refresh,
        applyVersion,
    };
}
