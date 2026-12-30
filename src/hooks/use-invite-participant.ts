import { useCallback, useEffect, useRef, useState } from 'react';
import {
    describeInvitationApiError,
    inviterParticipant,
    normaliserInvitation,
    validateInvitation,
} from '@/lib/api/participants-api';
import type {
    InvitationApiErrorDescription,
    InvitationForm,
    InvitationFormErrors,
} from '@/lib/api/participants-api';

export type InviteParticipantOutcome =
    /** `participant` : ce qui a été envoyé, la réponse n'étant pas lue. */
    | { status: 'invited'; participant: InvitationForm }
    | { status: 'invalid_form'; errors: InvitationFormErrors }
    | { status: 'failed'; error: InvitationApiErrorDescription }
    | { status: 'busy' };

/**
 * Invitation d'un participant (CU 1.2).
 *
 * - un seul envoi à la fois, même sur un double clic ;
 * - le formulaire est validé ici : une saisie incomplète n'envoie rien ;
 * - pas d'annulation si le composant disparaît : interrompre une écriture déjà
 *   partie n'empêcherait pas l'ajout.
 */
export function useInviteParticipant(projectId: string) {
    const [isPending, setIsPending] = useState(false);
    const busyRef = useRef(false);
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const submit = useCallback(
        async (form: InvitationForm): Promise<InviteParticipantOutcome> => {
            if (busyRef.current) {
                return { status: 'busy' };
            }
            const errors = validateInvitation(form);
            if (Object.keys(errors).length > 0) {
                return { status: 'invalid_form', errors };
            }

            busyRef.current = true;
            setIsPending(true);
            try {
                await inviterParticipant(projectId, form);
                return {
                    status: 'invited',
                    participant: normaliserInvitation(form),
                };
            } catch (error) {
                return {
                    status: 'failed',
                    error: describeInvitationApiError(error),
                };
            } finally {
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
