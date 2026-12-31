import { useCallback, useEffect, useRef, useState } from 'react';
import type { VersionSummary } from '@/lib/api/version-history';
import { VersionApiError } from '@/lib/api/version-http';

export type VersionWriteOutcome =
    | { status: 'done'; version: VersionSummary }
    | { status: 'failed'; error: VersionApiError }
    | { status: 'busy' };

/**
 * Changement de statut d'une version : un seul à la fois. Une demande partie
 * n'est jamais annulée : le serveur l'appliquerait peut-être quand même.
 */
export function useVersionWrite() {
    const [isPending, setIsPending] = useState(false);
    const busyRef = useRef(false);
    const mountedRef = useRef(true);
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const write = useCallback(
        async (
            send: () => Promise<VersionSummary>
        ): Promise<VersionWriteOutcome> => {
            if (busyRef.current) {
                return { status: 'busy' };
            }
            busyRef.current = true;
            setIsPending(true);
            try {
                return { status: 'done', version: await send() };
            } catch (error) {
                return {
                    status: 'failed',
                    error:
                        error instanceof VersionApiError
                            ? error
                            : new VersionApiError('network', {
                                  outcomeUncertain: true,
                              }),
                };
            } finally {
                busyRef.current = false;
                if (mountedRef.current) {
                    setIsPending(false);
                }
            }
        },
        []
    );

    return { isPending, write };
}
