import React from 'react';
import { Helmet } from 'react-helmet-async';
import { Navigate } from 'react-router-dom';
import { Logo } from '@/components/logo/logo';
import { LocalConfigProvider } from '@/context/local-config-context/local-config-provider';
import { ThemeProvider } from '@/context/theme-context/theme-provider';
import { isApiConfigured } from '@/lib/api/http-core';
import { CompteMenu } from './compte-menu';

export interface ComptePageLayoutProps extends React.PropsWithChildren {
    title: string;
    /** Boutons de la page, à côté du titre. */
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
                <div className="flex min-h-dvh w-full flex-col bg-papier">
                    <header className="flex h-14 shrink-0 items-center justify-between px-4">
                        <Logo />
                        <CompteMenu className="size-8" />
                    </header>
                    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pb-10 pt-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h1 className="text-3xl font-semibold tracking-tight">
                                {title}
                            </h1>
                            {actions}
                        </div>
                        {children}
                    </main>
                </div>
            </ThemeProvider>
        </LocalConfigProvider>
    );
};
