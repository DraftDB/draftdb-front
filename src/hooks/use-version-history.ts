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
 * - la consultation n'a lieu que sur un clic explicite (elle est tracée au
 *   journal d'activité) : un seul envoi à la fois, annulable ;
 * - une réponse qui arrive après la fermeture est ignorée.
 */
export function useVersionHistory(
    projectId: string | undefined,
    active: boolean
) {
    const [list, setList] = useState<VersionListState>({ status: 'loading' });
    const [consultingId, setConsultingId] = useState<string | null>(null);
    const [reloadCount, setReloadCount] = useState(0);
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
            return;
        }
        if (projectId === undefined) {
            setList({ status: 'error', error: new VersionApiError('config') });
            return;
        }
        const controller = new AbortController();
        setList({ status: 'loading' });
        listVersions(projectId, { signal: controller.signal })
            .then((versions) => {
                if (!controller.signal.aborted) {
                    setList({ status: 'ready', versions });
                }
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    setList({ status: 'error', error: toApiError(error) });
                }
            });
        return () => controller.abort();
    }, [active, projectId, reloadCount]);

    const reload = useCallback(() => {
        setReloadCount((count) => count + 1);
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

    return { list, consultingId, consult, cancelConsult, reload };
}
