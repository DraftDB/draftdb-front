import { useEffect, useRef, useState } from 'react';
import type React from 'react';
import { describeAuthApiError } from '@/lib/api/auth-api';
import type {
    AuthApiErrorDescription,
    AuthOperation,
} from '@/lib/api/auth-api';
import type { FieldErrors } from '@/lib/domain/field-errors';

export interface UseAuthFormOptions<Values> {
    operation: AuthOperation;
    initialValues: Values;
    getErrors: (values: Values) => FieldErrors<Values>;
    send: (values: Values) => Promise<void>;
    /** Champ à vider et à activer après un refus du serveur. */
    fieldToRetry?: (error: AuthApiErrorDescription) => keyof Values | undefined;
    onSuccess?: () => void;
}

/**
 * Formulaire de compte (inscription, connexion, mot de passe) : contrôle de la
 * saisie, un seul envoi à la fois, erreurs du serveur et place du curseur.
 */
export const useAuthForm = <Values extends Record<string, string>>({
    operation,
    initialValues,
    getErrors,
    send,
    fieldToRetry,
    onSuccess,
}: UseAuthFormOptions<Values>) => {
    const [values, setValues] = useState(initialValues);
    const [fieldErrors, setFieldErrors] = useState<FieldErrors<Values>>({});
    const [apiError, setApiError] = useState<AuthApiErrorDescription>();
    const [submitted, setSubmitted] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [focusTarget, setFocusTarget] = useState<{ name: keyof Values }>();

    // Garde anti double-clic : un seul envoi à la fois.
    const submittingRef = useRef(false);
    const inputs = useRef<Partial<Record<keyof Values, HTMLInputElement>>>({});

    // Après le rendu : un champ désactivé pendant l'envoi refuse le focus.
    useEffect(() => {
        if (focusTarget) {
            inputs.current[focusTarget.name]?.focus();
        }
    }, [focusTarget]);

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (submittingRef.current) {
            return;
        }

        const errors = getErrors(values);
        setSubmitted(true);
        setFieldErrors(errors);
        setApiError(undefined);
        const firstInvalid = Object.keys(values).find((name) => errors[name]);
        if (firstInvalid) {
            setFocusTarget({ name: firstInvalid });
            return;
        }

        submittingRef.current = true;
        setIsSubmitting(true);
        try {
            await send(values);
            setValues(initialValues);
            setSubmitted(false);
            onSuccess?.();
        } catch (error) {
            const described = describeAuthApiError(operation, error);
            setApiError(described);
            const name = fieldToRetry?.(described);
            if (name) {
                setValues((current) => ({ ...current, [name]: '' }));
                setFocusTarget({ name });
            }
        } finally {
            submittingRef.current = false;
            setIsSubmitting(false);
        }
    };

    /** Propriétés communes d'un champ. */
    const register = (name: keyof Values & string) => ({
        ref: (element: HTMLInputElement | null) => {
            inputs.current[name] = element ?? undefined;
        },
        value: values[name],
        disabled: isSubmitting,
        onValueChange: (value: string) => {
            const next = { ...values, [name]: value };
            setValues(next);
            if (submitted) {
                setFieldErrors(getErrors(next));
            }
        },
    });

    return { fieldErrors, apiError, isSubmitting, handleSubmit, register };
};
