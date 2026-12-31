import { Logo } from '@/components/logo/logo';
import { LienGithub } from '@/components/logo/lien-github';
import React from 'react';
import { DiagramName } from './diagram-name';
import { PersonnesEnLigne } from './personnes-en-ligne';
import { PendingVersions } from './pending-versions';
import { PriseDeMain } from './prise-de-main';
import { LastSaved } from './last-saved';
import { LanguageNav } from './language-nav/language-nav';
import { Menu } from './menu/menu';
import { CompteMenu } from '@/components/compte-menu/compte-menu';

export interface TopNavbarProps {}

export const TopNavbar: React.FC<TopNavbarProps> = () => {
    return (
        <nav className="flex flex-col justify-between bg-papier px-3 md:h-14 md:flex-row md:items-center md:px-4">
            <div className="flex shrink-0 flex-col justify-between gap-x-1 md:flex-row md:justify-normal xl:flex-1">
                <div className="mr-3 flex items-center justify-between pt-2 md:py-2">
                    <Logo />
                </div>
                <Menu />
            </div>
            <div className="flex min-w-0 flex-1 justify-center xl:flex-initial">
                <DiagramName />
            </div>
            <div className="hidden shrink-0 items-center justify-end gap-2 sm:flex xl:flex-1">
                <PendingVersions />
                <PriseDeMain />
                <PersonnesEnLigne />
                <LastSaved />
                {/* Déjà dans la barre latérale : on gagne la place ici. */}
                <LienGithub className="hidden lg:inline-flex" />
                <LanguageNav />
                <CompteMenu />
            </div>
        </nav>
    );
};
