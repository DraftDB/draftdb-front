import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { Input } from '@/components/input/input';
import { Label } from '@/components/label/label';
import { describeInscriptionApiError, inscrire } from '@/lib/api/auth-api';
import { setAuthSession } from '@/lib/auth/auth-session';
import {
    LOGIN_MAX_LENGTH,
    MOT_DE_PASSE_MAX_LENGTH,
    MOT_DE_PASSE_MIN_LENGTH,
    getInscriptionErrors,
} from '@/lib/domain/inscription-schema';
import type {
    InscriptionField,
    InscriptionFieldErrors,
    InscriptionFormValues,
} from '@/lib/domain/inscription-schema';

const EMPTY_VALUES: InscriptionFormValues = {
    login: '',
    mot_de_passe: '',
    confirmation_mot_de_passe: '',
};

const FIELDS: ReadonlyArray<{
    name: InscriptionField;
    labelKey: string;
    type: 'text' | 'password';
    autoComplete: string;
    hintKey?: string;
}> = [
    {
        name: 'login',
        labelKey: 'inscription_page.login_label',
        type: 'text',
        autoComplete: 'username',
    },
    {
        name: 'mot_de_passe',
        labelKey: 'inscription_page.password_label',
        type: 'password',
        autoComplete: 'new-password',
        hintKey: 'inscription_page.password_hint',
    },
    {
        name: 'confirmation_mot_de_passe',
        labelKey: 'inscription_page.confirmation_label',
        type: 'password',
        autoComplete: 'new-password',
    },
];

/**
 * Formulaire « Créer un compte » (CU 0.1). Les erreurs de saisie (Zod) sont
 * sous les champs, les erreurs du serveur au-dessus du formulaire. La
 * redirection après succès est faite par la page.
 */
export const InscriptionForm: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const [values, setValues] = useState(EMPTY_VALUES);
    const [fieldErrors, setFieldErrors] = useState<InscriptionFieldErrors>({});
    const [apiError, setApiError] =
        useState<ReturnType<typeof describeInscriptionApiError>>();
    const [submitted, setSubmitted] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Garde anti double-clic : un seul envoi à la fois.
    const submittingRef = useRef(false);

    const handleChange = (name: InscriptionField, value: string) => {
        const next = { ...values, [name]: value };
        setValues(next);
        if (submitted) {
            setFieldErrors(getInscriptionErrors(next));
        }
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (submittingRef.current) {
            return;
        }

        const errors = getInscriptionErrors(values);
        setSubmitted(true);
        setFieldErrors(errors);
        setApiError(undefined);
        if (Object.keys(errors).length > 0) {
            return;
        }

        submittingRef.current = true;
        setIsSubmitting(true);
        try {
            setAuthSession(await inscrire(values));
        } catch (error) {
            setApiError(describeInscriptionApiError(error));
        } finally {
            submittingRef.current = false;
            setIsSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} noValidate className="grid gap-4">
            {apiError ? (
                <Alert variant="destructive">
                    <AlertTitle>{t('api_errors.inscription.title')}</AlertTitle>
                    <AlertDescription>
                        {apiError.serverMessage ?? t(apiError.descriptionKey)}
                    </AlertDescription>
                </Alert>
            ) : null}

            {FIELDS.map(
                ({ name, labelKey, type, autoComplete, hintKey }, index) => {
                    const id = `inscription-${name}`;
                    const error = fieldErrors[name];
                    const describedBy = [
                        hintKey ? `${id}-hint` : '',
                        error ? `${id}-error` : '',
                    ]
                        .filter(Boolean)
                        .join(' ');
                    return (
                        <div key={name} className="grid gap-2">
                            <Label htmlFor={id}>{t(labelKey)}</Label>
                            <Input
                                id={id}
                                type={type}
                                value={values[name]}
                                autoComplete={autoComplete}
                                autoFocus={index === 0}
                                disabled={isSubmitting}
                                aria-invalid={error !== undefined}
                                aria-describedby={describedBy || undefined}
                                onChange={(e) =>
                                    handleChange(name, e.target.value)
                                }
                            />
                            {hintKey ? (
                                <p
                                    id={`${id}-hint`}
                                    className="text-sm text-muted-foreground"
                                >
                                    {t(hintKey, {
                                        min: MOT_DE_PASSE_MIN_LENGTH,
                                    })}
                                </p>
                            ) : null}
                            {error ? (
                                <p
                                    id={`${id}-error`}
                                    role="alert"
                                    className="text-sm text-destructive"
                                >
                                    {t(
                                        `inscription_page.errors.${name}.${error}`,
                                        {
                                            min: MOT_DE_PASSE_MIN_LENGTH,
                                            max:
                                                name === 'login'
                                                    ? LOGIN_MAX_LENGTH
                                                    : MOT_DE_PASSE_MAX_LENGTH,
                                        }
                                    )}
                                </p>
                            ) : null}
                        </div>
                    );
                }
            )}

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-between">
                <Button
                    type="button"
                    variant="secondary"
                    disabled={isSubmitting}
                    onClick={() => navigate('/')}
                >
                    {t('inscription_page.back_to_editor')}
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? (
                        <>
                            <Loader2 className="mr-2 size-4 animate-spin" />
                            {t('inscription_page.submitting')}
                        </>
                    ) : (
                        t('inscription_page.submit')
                    )}
                </Button>
            </div>
        </form>
    );
};
