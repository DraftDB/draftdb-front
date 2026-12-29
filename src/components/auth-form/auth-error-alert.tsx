import React from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription, AlertTitle } from '@/components/alert/alert';
import type { AuthApiErrorDescription } from '@/lib/api/auth-api';

/** Refus ou panne d'une route de compte, au-dessus du formulaire. */
export const AuthErrorAlert: React.FC<{ error: AuthApiErrorDescription }> = ({
    error,
}) => {
    const { t, i18n } = useTranslation();
    return (
        <Alert variant="destructive">
            <AlertTitle>{t(error.titleKey)}</AlertTitle>
            <AlertDescription>
                {error.serverMessage ??
                    t(error.descriptionKey, {
                        heure: error.bloqueJusquAu?.toLocaleTimeString(
                            i18n.language,
                            { hour: '2-digit', minute: '2-digit' }
                        ),
                    })}
            </AlertDescription>
        </Alert>
    );
};
