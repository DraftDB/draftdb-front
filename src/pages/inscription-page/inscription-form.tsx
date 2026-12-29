import React from 'react';
import { useTranslation } from 'react-i18next';
import { AuthErrorAlert } from '@/components/auth-form/auth-error-alert';
import { FormField } from '@/components/auth-form/form-field';
import { SubmitButton } from '@/components/auth-form/submit-button';
import { useAuthForm } from '@/hooks/use-auth-form';
import { creerCompte } from '@/lib/auth/auth-service';
import {
    LOGIN_MAX_LENGTH,
    MOT_DE_PASSE_MAX_LENGTH,
    MOT_DE_PASSE_MIN_LENGTH,
    getInscriptionErrors,
} from '@/lib/domain/inscription-schema';
import type {
    InscriptionField,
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
 * redirection après succès est faite par la garde des routes.
 */
export const InscriptionForm: React.FC = () => {
    const { t } = useTranslation();
    const { fieldErrors, apiError, isSubmitting, handleSubmit, register } =
        useAuthForm({
            operation: 'inscription',
            initialValues: EMPTY_VALUES,
            getErrors: getInscriptionErrors,
            send: creerCompte,
        });

    return (
        <form onSubmit={handleSubmit} noValidate className="grid gap-4">
            {apiError ? <AuthErrorAlert error={apiError} /> : null}

            {FIELDS.map(
                ({ name, labelKey, type, autoComplete, hintKey }, index) => {
                    const error = fieldErrors[name];
                    return (
                        <FormField
                            key={name}
                            {...register(name)}
                            id={`inscription-${name}`}
                            label={t(labelKey)}
                            type={type}
                            autoComplete={autoComplete}
                            autoFocus={index === 0}
                            hint={
                                hintKey
                                    ? t(hintKey, {
                                          min: MOT_DE_PASSE_MIN_LENGTH,
                                      })
                                    : undefined
                            }
                            error={
                                error
                                    ? t(
                                          `inscription_page.errors.${name}.${error}`,
                                          {
                                              min: MOT_DE_PASSE_MIN_LENGTH,
                                              max:
                                                  name === 'login'
                                                      ? LOGIN_MAX_LENGTH
                                                      : MOT_DE_PASSE_MAX_LENGTH,
                                          }
                                      )
                                    : undefined
                            }
                        />
                    );
                }
            )}

            <div className="flex justify-end pt-2">
                <SubmitButton
                    isSubmitting={isSubmitting}
                    label={t('inscription_page.submit')}
                    submittingLabel={t('inscription_page.submitting')}
                />
            </div>
        </form>
    );
};
