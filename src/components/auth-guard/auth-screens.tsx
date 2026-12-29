import React from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription, AlertTitle } from '@/components/alert/alert';
import { Button } from '@/components/button/button';
import { Spinner } from '@/components/spinner/spinner';
import { LocalConfigProvider } from '@/context/local-config-context/local-config-provider';
import { ThemeProvider } from '@/context/theme-context/theme-provider';

/** Écran complet avec le thème choisi, comme les pages. */
const Ecran: React.FC<React.PropsWithChildren> = ({ children }) => (
    <LocalConfigProvider>
        <ThemeProvider>
            <main className="flex min-h-dvh w-full items-center justify-center bg-background p-4">
                {children}
            </main>
        </ThemeProvider>
    </LocalConfigProvider>
);

export const EcranAttente: React.FC = () => {
    const { t } = useTranslation();
    return (
        <Ecran>
            <div role="status">
                <Spinner size="large" />
                <span className="sr-only">{t('auth_guard.loading')}</span>
            </div>
        </Ecran>
    );
};

export const EcranInjoignable: React.FC<{ onRetry: () => void }> = ({
    onRetry,
}) => {
    const { t } = useTranslation();
    return (
        <Ecran>
            <Alert className="max-w-md">
                <AlertTitle>{t('auth_guard.unreachable_title')}</AlertTitle>
                <AlertDescription className="grid justify-items-start gap-4">
                    {t('auth_guard.unreachable_description')}
                    <Button onClick={onRetry}>{t('auth_guard.retry')}</Button>
                </AlertDescription>
            </Alert>
        </Ecran>
    );
};
