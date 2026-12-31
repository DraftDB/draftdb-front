import { useCallback, useEffect, useRef, useState } from 'react';
import type { GeneratedScript } from '@/lib/api/scripts';
import { VersionApiError } from '@/lib/api/version-http';

export type ScriptState =
    | { status: 'idle' }
    | { status: 'pending' }
    | { status: 'done'; script: GeneratedScript }
    | { status: 'error'; error: VersionApiError };

/**
 * Demande d'un script au serveur : une seule à la fois. `reset` (choix modifié,
 * boîte fermée) annule la demande en cours et oublie le résultat.
 */
export function useScriptGeneration() {
    const [state, setState] = useState<ScriptState>({ status: 'idle' });
    const controllerRef = useRef<AbortController | null>(null);

    const cancel = useCallback(() => {
        controllerRef.current?.abort();
        controllerRef.current = null;
    }, []);
    useEffect(() => cancel, [cancel]);

    const reset = useCallback(() => {
        cancel();
        setState({ status: 'idle' });
    }, [cancel]);

    const generate = useCallback(
        async (send: (signal: AbortSignal) => Promise<GeneratedScript>) => {
            if (controllerRef.current) {
                return;
            }
            const controller = new AbortController();
            controllerRef.current = controller;
            setState({ status: 'pending' });
            let result: ScriptState;
            try {
                const script = await send(controller.signal);
                result = { status: 'done', script };
            } catch (error) {
                result = {
                    status: 'error',
                    error:
                        error instanceof VersionApiError
                            ? error
                            : new VersionApiError('network'),
                };
            }
            if (controllerRef.current === controller) {
                controllerRef.current = null;
                setState(result);
            }
        },
        []
    );

    return { state, generate, reset };
}
