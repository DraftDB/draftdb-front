import { Logo } from '@/components/logo/logo';
import React from 'react';

export const TopNavbarMock: React.FC = () => {
    return (
        <nav className="flex h-[105px] flex-col justify-between bg-papier px-3 md:h-14 md:flex-row md:items-center md:px-4">
            <div className="flex flex-1 flex-col justify-between gap-x-1 md:flex-row md:justify-normal">
                <div className="mr-3 flex items-center justify-between pt-2 md:py-2">
                    <Logo />
                </div>
            </div>
        </nav>
    );
};
