import React from 'react';
import { Helmet } from 'react-helmet-async';
import { Navigate } from 'react-router-dom';
import { LocalConfigProvider } from '@/context/local-config-context/local-config-provider';
import { ThemeProvider } from '@/context/theme-context/theme-provider';
import { isApiConfigured } from '@/lib/api/http-core';
import { CompteMenu } from './compte-menu';

export interface ComptePageLayoutProps extends React.PropsWithChildren {
    title: string;
    /** Boutons de la page, avant le menu du compte. */
    actions?: React.ReactNode;
}

/** Mise en page de « Mes projets » et « Mon compte ». Mode local : éditeur. */
export const ComptePageLayout: React.FC<ComptePageLayoutProps> = ({
    title,
    actions,
    children,
}) => {
    if (!isApiConfigured()) {
        return <Navigate to="/" replace />;
    }
    return (
        <LocalConfigProvider>
            <ThemeProvider>
                <Helmet>
                    <title>{`DraftDB - ${title}`}</title>
                </Helmet>
                <main className="flex min-h-dvh w-full flex-col bg-background p-4">
                    <header className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                        <h1 className="text-lg font-semibold">{title}</h1>
                        <div className="flex items-center gap-2">
                            {actions}
                            <CompteMenu className="size-8" />
                        </div>
                    </header>
                    {children}
                </main>
            </ThemeProvider>
        </LocalConfigProvider>
    );
};
