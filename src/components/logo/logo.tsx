import React from 'react';
import { cn } from '@/lib/utils';
import { SITE_URL } from '@/lib/liens';

export interface LogoProps {
    className?: string;
}

// Un D fait de trois étages : une base de données couchée et ses versions.
const etage = (x: number) => `M4 4H${x}a12 12 0 0 1 0 24H4Z`;

/** Logo et nom de DraftDB, avec un lien vers le site vitrine. */
export const Logo: React.FC<LogoProps> = ({ className }) => (
    <a
        href={SITE_URL}
        target="_blank"
        rel="noreferrer"
        className={cn(
            'inline-flex items-center gap-2 rounded-md text-lg font-semibold leading-none tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-papier',
            className
        )}
    >
        <svg
            viewBox="4 4 25 24"
            aria-hidden="true"
            className="logo-draftdb h-6 w-[25px] shrink-0 overflow-visible"
        >
            <path
                className="etage etage-3 fill-[#8fd9c0] dark:fill-[#2f9c82]"
                d={etage(17)}
            />
            <path
                className="etage etage-2 fill-[#2f9c82] dark:fill-[#5dbf9f]"
                d={etage(11)}
            />
            <path
                className="etage fill-[#0b6655] dark:fill-[#bfe5d8]"
                d={etage(5)}
            />
        </svg>
        DraftDB
    </a>
);
