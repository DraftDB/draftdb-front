import { useCallback, useEffect, useRef, useState } from 'react';
import { VersionApiError, createNamedVersion } from '@/lib/api/versions';
import type { CreatedVersion } from '@/lib/api/versions';
import { validateVersionForm } from '@/lib/domain/version-rules';
import type {
    VersionFormErrors,
    VersionFormInput,
} from '@/lib/domain/version-rules';

export type CreateVersionOutcome =
    | { status: 'created'; version: CreatedVersion }
    | { status: 'invalid_form'; errors: VersionFormErrors }
    | { status: 'failed'; error: VersionApiError }
    | { status: 'busy' };

/**
 * Création d'une version nommée (CU 3.1).
 *
 * - un seul envoi à la fois : un double clic, une touche Entrée répétée ou un
 *   deuxième appel ne créent jamais deux versions ;
 * - le formulaire est revalidé ici, même si le composant l'a déjà fait ;
 * - la requête est annulée si le composant disparaît.
 */
export function useCreateVersion(projectId: string | undefined) {
    const [isPending, setIsPending] = useState(false);
    const busyRef = useRef(false);
    const mountedRef = useRef(true);
    const controllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            controllerRef.current?.abort();
        };
    }, []);

    const submit = useCallback(
        async (input: VersionFormInput): Promise<CreateVersionOutcome> => {
            if (busyRef.current) {
                return { status: 'busy' };
            }
            const checked = validateVersionForm(input);
            if (!checked.ok) {
                return { status: 'invalid_form', errors: checked.errors };
            }
            if (projectId === undefined) {
                return {
                    status: 'failed',
                    error: new VersionApiError('config'),
                };
            }

            busyRef.current = true;
            setIsPending(true);
            const controller = new AbortController();
            controllerRef.current = controller;
            try {
                const version = await createNamedVersion(
                    projectId,
                    checked.value,
                    { signal: controller.signal }
                );
                return { status: 'created', version };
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
                controllerRef.current = null;
                busyRef.current = false;
                if (mountedRef.current) {
                    setIsPending(false);
                }
            }
        },
        [projectId]
    );

    return { isPending, submit };
}
