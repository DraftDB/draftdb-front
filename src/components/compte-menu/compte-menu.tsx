import React, { useState } from 'react';
import { CircleUser, FolderOpen, LogOut, UserCog } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/button/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/dropdown-menu/dropdown-menu';
import { useAuth } from '@/hooks/use-auth';
import { deconnecter } from '@/lib/auth/auth-service';
import { cn } from '@/lib/utils';

/** Menu du compte connecté. Rien en mode local : il n'y a pas de compte. */
export const CompteMenu: React.FC<{ className?: string }> = ({ className }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { compte } = useAuth();
    const [isSigningOut, setIsSigningOut] = useState(false);

    if (!compte) {
        return null;
    }

    const signOut = () => {
        setIsSigningOut(true);
        // La garde des routes ramène ensuite à la page de connexion.
        void deconnecter();
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="outline"
                    size="icon"
                    disabled={isSigningOut}
                    className={cn('size-6 rounded-full md:size-8', className)}
                    aria-label={t('compte_menu.label', { login: compte.login })}
                >
                    <CircleUser className="size-3.5 md:size-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate" title={compte.login}>
                    {compte.login}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => navigate('/projets')}>
                    <FolderOpen className="mr-2 size-4" />
                    {t('compte_menu.projets')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => navigate('/compte')}>
                    <UserCog className="mr-2 size-4" />
                    {t('compte_menu.compte')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={signOut}>
                    <LogOut className="mr-2 size-4" />
                    {t('compte_menu.sign_out')}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
};
