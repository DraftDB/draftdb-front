import React from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/card/card';
import { Logo } from '@/components/logo/logo';
import { LocalConfigProvider } from '@/context/local-config-context/local-config-provider';
import { ThemeProvider } from '@/context/theme-context/theme-provider';

export interface AuthPageProps extends React.PropsWithChildren {
    title: string;
    description: string;
    /** Lien vers l'autre page publique. */
    link: { question: string; label: string; to: string };
}

/** Mise en page commune de la connexion et de l'inscription. */
export const AuthPage: React.FC<AuthPageProps> = ({
    title,
    description,
    link,
    children,
}) => (
    <LocalConfigProvider>
        <ThemeProvider>
            <Helmet>
                <title>{`DraftDB - ${title}`}</title>
            </Helmet>
            {/* Papier à points et ombre flottante du site vitrine. */}
            <main className="papier-points flex min-h-dvh w-full flex-col items-center justify-center gap-6 p-4">
                <Logo />
                <Card className="w-full max-w-md shadow-flottant">
                    <CardHeader>
                        <CardTitle
                            aria-level={1}
                            className="text-2xl tracking-tight"
                        >
                            {title}
                        </CardTitle>
                        <CardDescription>{description}</CardDescription>
                    </CardHeader>
                    <CardContent>{children}</CardContent>
                    <CardFooter className="flex-wrap gap-x-1 text-sm text-muted-foreground">
                        {link.question}
                        <Link
                            to={link.to}
                            className="rounded-sm font-semibold text-marque underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                            {link.label}
                        </Link>
                    </CardFooter>
                </Card>
            </main>
        </ThemeProvider>
    </LocalConfigProvider>
);
