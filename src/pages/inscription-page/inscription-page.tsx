import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/card/card';
import { LocalConfigProvider } from '@/context/local-config-context/local-config-provider';
import { ThemeProvider } from '@/context/theme-context/theme-provider';
import { useAuth } from '@/hooks/use-auth';
import { isApiConfigured } from '@/lib/api/http-client';
import { InscriptionForm } from './inscription-form';

const InscriptionPageComponent: React.FC = () => {
    const { t } = useTranslation();
    const { isAuthenticated } = useAuth();

    // Pas de compte en mode local : il n'y a pas de serveur.
    if (!isApiConfigured()) {
        return <Navigate to="/" replace />;
    }
    // Compte créé (ou déjà connecté) : liste des projets.
    if (isAuthenticated) {
        return <Navigate to="/projets" replace />;
    }

    return (
        <>
            <Helmet>
                <title>{`DraftDB - ${t('inscription_page.title')}`}</title>
            </Helmet>
            <main className="flex min-h-dvh w-full items-center justify-center bg-background p-4">
                <Card className="w-full max-w-md">
                    <CardHeader>
                        <CardTitle>{t('inscription_page.title')}</CardTitle>
                        <CardDescription>
                            {t('inscription_page.description')}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <InscriptionForm />
                    </CardContent>
                </Card>
            </main>
        </>
    );
};

export const InscriptionPage: React.FC = () => (
    <LocalConfigProvider>
        <ThemeProvider>
            <InscriptionPageComponent />
        </ThemeProvider>
    </LocalConfigProvider>
);
