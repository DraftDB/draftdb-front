import React, { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Crown, Ellipsis, UserMinus } from 'lucide-react';
import { Button } from '@/components/button/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/dropdown-menu/dropdown-menu';
import { useAlert } from '@/context/alert-context/alert-context';

export interface ParticipantActionsMenuProps {
    login: string;
    isPending: boolean;
    onRetirer: () => void;
    onTransmettre: () => void;
}

/** Menu « ⋯ » d'un participant. Chaque action est confirmée avant d'être lancée. */
export const ParticipantActionsMenu: React.FC<ParticipantActionsMenuProps> = ({
    login,
    isPending,
    onRetirer,
    onTransmettre,
}) => {
    const { t } = useTranslation();
    const { showAlert } = useAlert();
    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const actionChoisieRef = useRef<'retirer' | 'transmettre' | null>(null);

    // La confirmation n'a pas de bouton d'ouverture à elle : sans cela, le focus
    // serait perdu à sa fermeture. Différé, car elle le retient tant qu'elle est
    // ouverte.
    const rendreFocus = useCallback(() => {
        setTimeout(() => triggerRef.current?.focus());
    }, []);

    // La confirmation s'ouvre une fois le menu fermé, qui reprendrait sinon le
    // focus derrière elle.
    const handleCloseAutoFocus = useCallback(
        (event: Event) => {
            event.preventDefault();
            triggerRef.current?.focus();
            const action = actionChoisieRef.current;
            actionChoisieRef.current = null;
            if (action) {
                showAlert({
                    title: t(`participants_dialog.${action}.title`, { login }),
                    description: t(`participants_dialog.${action}.description`),
                    actionLabel: t(`participants_dialog.${action}.action`),
                    closeLabel: t('participants_dialog.cancel'),
                    onAction: () => {
                        rendreFocus();
                        if (action === 'retirer') {
                            onRetirer();
                        } else {
                            onTransmettre();
                        }
                    },
                    onClose: rendreFocus,
                });
            }
        },
        [login, onRetirer, onTransmettre, rendreFocus, showAlert, t]
    );

    return (
        <DropdownMenu
            open={open}
            onOpenChange={(nextOpen) => setOpen(nextOpen && !isPending)}
        >
            <DropdownMenuTrigger asChild>
                <Button
                    ref={triggerRef}
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 p-0 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                    aria-label={t('participants_dialog.actions_de', { login })}
                    aria-disabled={isPending}
                >
                    <Ellipsis className="size-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                onCloseAutoFocus={handleCloseAutoFocus}
            >
                <DropdownMenuItem
                    onSelect={() => {
                        actionChoisieRef.current = 'transmettre';
                    }}
                    className="flex justify-between gap-4"
                >
                    {t('participants_dialog.transmettre.action')}
                    <Crown className="size-3.5" />
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                    onSelect={() => {
                        actionChoisieRef.current = 'retirer';
                    }}
                    className="flex justify-between gap-4 text-destructive focus:text-destructive dark:text-red-300 dark:focus:text-red-300"
                >
                    {t('participants_dialog.retirer.action')}
                    <UserMinus className="size-3.5" />
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
};
