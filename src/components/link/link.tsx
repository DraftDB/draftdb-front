import { cn } from '@/lib/utils';
import React from 'react';

export const Link = React.forwardRef<
    HTMLAnchorElement,
    React.AnchorHTMLAttributes<HTMLAnchorElement>
>(({ className, children, rel, target, ...props }, ref) => (
    <a
        ref={ref}
        className={cn('text-pink-600 hover:underline', className)}
        target={target}
        // Un nouvel onglet ne doit pas pouvoir agir sur cette page
        // (window.opener) ni connaître son adresse.
        rel={rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined)}
        {...props}
    >
        {children}
    </a>
));

Link.displayName = 'Link';
