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
            <main className="flex min-h-dvh w-full items-center justify-center bg-background p-4">
                <Card className="w-full max-w-md">
                    <CardHeader>
                        <CardTitle aria-level={1}>{title}</CardTitle>
                        <CardDescription>{description}</CardDescription>
                    </CardHeader>
                    <CardContent>{children}</CardContent>
                    <CardFooter className="flex-wrap gap-x-1 text-sm text-muted-foreground">
                        {link.question}
                        <Link
                            to={link.to}
                            className="text-pink-600 hover:underline"
                        >
                            {link.label}
                        </Link>
                    </CardFooter>
                </Card>
            </main>
        </ThemeProvider>
    </LocalConfigProvider>
);
