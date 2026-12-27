import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router-dom';
import { EmptyState } from '@/components/empty-state/empty-state';
import { LocalConfigProvider } from '@/context/local-config-context/local-config-provider';
import { ThemeProvider } from '@/context/theme-context/theme-provider';
import { useAuth } from '@/hooks/use-auth';
import { isApiConfigured } from '@/lib/api/http-client';

/**
 * Arrivée après la création d'un compte (CU 0.1) : liste des projets, vide.
 * Le serveur n'a pas encore de route de liste : rien n'est demandé.
 */
const ProjetsPageComponent: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { compte } = useAuth();

    if (!isApiConfigured()) {
        return <Navigate to="/" replace />;
    }

    const openEditor = {
        label: t('projets_page.open_editor'),
        onClick: () => navigate('/'),
    };

    return (
        <>
            <Helmet>
                <title>{`DraftDB - ${t('projets_page.title')}`}</title>
            </Helmet>
            <main className="flex min-h-dvh w-full flex-col bg-background p-4">
                <header className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-3">
                    <h1 className="text-lg font-semibold">
                        {t('projets_page.title')}
                    </h1>
                    {compte ? (
                        <p className="break-all text-sm text-muted-foreground">
                            {t('projets_page.connected_as', {
                                login: compte.login,
                            })}
                        </p>
                    ) : null}
                </header>
                {compte ? (
                    <EmptyState
                        title={t('projets_page.empty_title')}
                        description={t('projets_page.empty_description')}
                        primaryAction={openEditor}
                    />
                ) : (
                    // La connexion n'est pas conservée après un rechargement.
                    <EmptyState
                        title={t('projets_page.signed_out_title')}
                        description={t('projets_page.signed_out_description')}
                        primaryAction={openEditor}
                        secondaryAction={{
                            label: t('projets_page.create_account'),
                            onClick: () => navigate('/inscription'),
                        }}
                    />
                )}
            </main>
        </>
    );
};

export const ProjetsPage: React.FC = () => (
    <LocalConfigProvider>
        <ThemeProvider>
            <ProjetsPageComponent />
        </ThemeProvider>
    </LocalConfigProvider>
);
