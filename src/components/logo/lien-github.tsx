import React from 'react';
import { GitHubLogoIcon } from '@radix-ui/react-icons';
import { cn } from '@/lib/utils';
import { GITHUB_URL } from '@/lib/liens';

export interface LienGithubProps {
    className?: string;
}

/** Lien vers les dépôts de DraftDB. */
export const LienGithub: React.FC<LienGithubProps> = ({ className }) => (
    <a
        href={GITHUB_URL}
        target="_blank"
        rel="noreferrer"
        aria-label="GitHub"
        title="GitHub"
        className={cn(
            'inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            className
        )}
    >
        <GitHubLogoIcon className="size-[18px]" />
    </a>
);
