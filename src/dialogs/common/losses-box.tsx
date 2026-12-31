import React from 'react';
import { TriangleAlert } from 'lucide-react';
import type { ServerAlert } from '@/lib/api/version-http';
import { AlertList } from './alert-list';

export interface LossesBoxProps extends React.HTMLAttributes<HTMLDivElement> {
    title: string;
    losses: ServerAlert[];
}

/** Ce qu'un script supprime ou risque de faire perdre (EX-04). */
export const LossesBox = React.forwardRef<HTMLDivElement, LossesBoxProps>(
    ({ title, losses, children, ...props }, ref) => (
        <div
            ref={ref}
            className="grid gap-2 rounded-lg border border-red-600/50 bg-red-600/10 p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            {...props}
        >
            <h3 className="flex items-center gap-2 text-sm font-medium">
                <TriangleAlert className="size-4 shrink-0 text-red-700 dark:text-red-400" />
                {title}
            </h3>
            <AlertList alerts={losses} />
            {children}
        </div>
    )
);
LossesBox.displayName = 'LossesBox';
