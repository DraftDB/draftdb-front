import React from 'react';
import { Logo } from '@/components/logo/logo';
import { buttonVariants } from '@/components/button/button-variants';

export const NotFoundPage: React.FC = () => {
    return (
        <section className="flex min-h-svh flex-col items-center justify-center gap-4 bg-papier px-4 text-center text-foreground">
            <Logo className="mb-4" />
            <h1 className="text-4xl font-semibold tracking-tight">
                Page not found
            </h1>
            <p className="text-lg text-muted-foreground">
                This address does not exist, or no longer does.
            </p>
            <a href="/" className={buttonVariants()}>
                Open the editor
            </a>
        </section>
    );
};
