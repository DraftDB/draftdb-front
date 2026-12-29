import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription } from '@/components/alert/alert';
import { AuthErrorAlert } from '@/components/auth-form/auth-error-alert';
import { FormField } from '@/components/auth-form/form-field';
import { SubmitButton } from '@/components/auth-form/submit-button';
import { useAuthForm } from '@/hooks/use-auth-form';
import { changerMotDePasse } from '@/lib/auth/auth-service';
import { getMotDePasseErrors } from '@/lib/domain/connexion-schema';
import type { MotDePasseFormValues } from '@/lib/domain/connexion-schema';
import {
    MOT_DE_PASSE_MAX_LENGTH,
    MOT_DE_PASSE_MIN_LENGTH,
} from '@/lib/domain/inscription-schema';

const EMPTY_VALUES: MotDePasseFormValues = {
    mot_de_passe_actuel: '',
    nouveau_mot_de_passe: '',
    confirmation_mot_de_passe: '',
};

const BORNES = { min: MOT_DE_PASSE_MIN_LENGTH, max: MOT_DE_PASSE_MAX_LENGTH };

/** Changement de mot de passe (CU 0.3). */
export const MotDePasseForm: React.FC<{ login: string }> = ({ login }) => {
    const { t } = useTranslation();
    const [isDone, setIsDone] = useState(false);
    const { fieldErrors, apiError, isSubmitting, handleSubmit, register } =
        useAuthForm({
            operation: 'mot_de_passe',
            initialValues: EMPTY_VALUES,
            getErrors: getMotDePasseErrors,
            send: changerMotDePasse,
            fieldToRetry: ({ kind }) =>
                kind === 'actuel_faux' ? 'mot_de_passe_actuel' : undefined,
            onSuccess: () => setIsDone(true),
        });

    const errorOf = (name: keyof MotDePasseFormValues) => {
        const code = fieldErrors[name];
        return code
            ? t(`compte_page.errors.${name}.${code}`, BORNES)
            : undefined;
    };
    // Ce refus concerne un champ précis : il s'affiche dessous.
    const actuelFaux = apiError?.kind === 'actuel_faux';

    return (
        <form
            onSubmit={(event) => {
                setIsDone(false);
                void handleSubmit(event);
            }}
            noValidate
            className="grid gap-4"
        >
            {apiError && !actuelFaux ? (
                <AuthErrorAlert error={apiError} />
            ) : null}
            {isDone ? (
                <Alert role="status">
                    <AlertDescription>
                        {t('compte_page.success')}
                    </AlertDescription>
                </Alert>
            ) : null}
            {/* Pour les gestionnaires de mots de passe : à quel compte
                appartient ce mot de passe. */}
            <input
                type="text"
                name="username"
                autoComplete="username"
                value={login}
                readOnly
                hidden
            />
            <FormField
                {...register('mot_de_passe_actuel')}
                id="compte-mot_de_passe_actuel"
                label={t('compte_page.current_label')}
                type="password"
                autoComplete="current-password"
                error={
                    errorOf('mot_de_passe_actuel') ??
                    (actuelFaux ? t(apiError.descriptionKey) : undefined)
                }
            />
            <FormField
                {...register('nouveau_mot_de_passe')}
                id="compte-nouveau_mot_de_passe"
                label={t('compte_page.new_label')}
                type="password"
                autoComplete="new-password"
                hint={t('inscription_page.password_hint', BORNES)}
                error={errorOf('nouveau_mot_de_passe')}
            />
            <FormField
                {...register('confirmation_mot_de_passe')}
                id="compte-confirmation_mot_de_passe"
                label={t('compte_page.confirmation_label')}
                type="password"
                autoComplete="new-password"
                error={errorOf('confirmation_mot_de_passe')}
            />
            <div className="flex justify-end pt-2">
                <SubmitButton
                    isSubmitting={isSubmitting}
                    label={t('compte_page.submit')}
                    submittingLabel={t('compte_page.submitting')}
                />
            </div>
        </form>
    );
};
