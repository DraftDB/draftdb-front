import React from 'react';
import { useTranslation } from 'react-i18next';
import { AuthErrorAlert } from '@/components/auth-form/auth-error-alert';
import { FormField } from '@/components/auth-form/form-field';
import { SubmitButton } from '@/components/auth-form/submit-button';
import { useAuthForm } from '@/hooks/use-auth-form';
import { connecter } from '@/lib/auth/auth-service';
import { getConnexionErrors } from '@/lib/domain/connexion-schema';
import type { ConnexionFormValues } from '@/lib/domain/connexion-schema';
import {
    LOGIN_MAX_LENGTH,
    MOT_DE_PASSE_MAX_LENGTH,
} from '@/lib/domain/inscription-schema';

const EMPTY_VALUES: ConnexionFormValues = { login: '', mot_de_passe: '' };

/**
 * Formulaire « Se connecter » (CU 0.2). La redirection après succès est faite
 * par la garde des routes.
 */
export const ConnexionForm: React.FC = () => {
    const { t } = useTranslation();
    const { fieldErrors, apiError, isSubmitting, handleSubmit, register } =
        useAuthForm({
            operation: 'connexion',
            initialValues: EMPTY_VALUES,
            getErrors: getConnexionErrors,
            send: connecter,
            fieldToRetry: ({ kind }) =>
                kind === 'identifiants' || kind === 'bloque'
                    ? 'mot_de_passe'
                    : undefined,
        });

    return (
        <form onSubmit={handleSubmit} noValidate className="grid gap-4">
            {apiError ? <AuthErrorAlert error={apiError} /> : null}
            <FormField
                {...register('login')}
                id="connexion-login"
                label={t('connexion_page.login_label')}
                type="text"
                autoComplete="username"
                autoFocus
                error={
                    fieldErrors.login &&
                    t(`inscription_page.errors.login.${fieldErrors.login}`, {
                        max: LOGIN_MAX_LENGTH,
                    })
                }
            />
            <FormField
                {...register('mot_de_passe')}
                id="connexion-mot_de_passe"
                label={t('connexion_page.password_label')}
                type="password"
                autoComplete="current-password"
                error={
                    fieldErrors.mot_de_passe &&
                    t(
                        `inscription_page.errors.mot_de_passe.${fieldErrors.mot_de_passe}`,
                        { max: MOT_DE_PASSE_MAX_LENGTH }
                    )
                }
            />
            <div className="flex justify-end pt-2">
                <SubmitButton
                    isSubmitting={isSubmitting}
                    label={t('connexion_page.submit')}
                    submittingLabel={t('connexion_page.submitting')}
                />
            </div>
        </form>
    );
};
