import { Logo } from '@/components/logo/logo';
import { LienGithub } from '@/components/logo/lien-github';
import React from 'react';
import { DiagramName } from './diagram-name';
import { LastSaved } from './last-saved';
import { LanguageNav } from './language-nav/language-nav';
import { Menu } from './menu/menu';

export interface TopNavbarProps {}

export const TopNavbar: React.FC<TopNavbarProps> = () => {
    return (
        <nav className="flex flex-col justify-between bg-papier px-3 md:h-14 md:flex-row md:items-center md:px-4">
            <div className="flex flex-1 flex-col justify-between gap-x-1 md:flex-row md:justify-normal">
                <div className="mr-3 flex items-center justify-between pt-2 md:py-2">
                    <Logo />
                </div>
                <Menu />
            </div>
            <DiagramName />
            <div className="hidden flex-1 items-center justify-end gap-2 sm:flex">
                <LastSaved />
                <LienGithub />
                <LanguageNav />
            </div>
        </nav>
    );
};
