import React from 'react';
import { DropdownMenuItem } from '@/components/dropdown-menu/dropdown-menu';
import { cn } from '@/lib/utils';
import { useMaintenir } from './use-maintenir';

export interface ElementMenuMaintenirProps {
    children: React.ReactNode;
    className?: string;
    /** Appui maintenu jusqu'au bout. */
    onMaintenu: () => void;
    /**
     * Clic court, Entrée ou lecteur d'écran : à l'appelant de demander une
     * confirmation, pour que l'action reste possible sans maintenir.
     */
    onClicCourt: () => void;
}

/** Entrée de menu destructrice : maintenir pour valider, cliquer pour confirmer. */
export const ElementMenuMaintenir: React.FC<ElementMenuMaintenirProps> = ({
    children,
    className,
    onMaintenu,
    onClicCourt,
}) => {
    const { enCours, commencer, annuler, aAbouti } = useMaintenir(onMaintenu);

    return (
        <DropdownMenuItem
            className={cn('relative overflow-hidden', className)}
            onPointerDown={(e) => {
                if (e.button === 0) commencer();
            }}
            onPointerUp={annuler}
            onPointerCancel={annuler}
            onPointerLeave={annuler}
            onContextMenu={(e) => e.preventDefault()}
            onSelect={(e) => {
                annuler();
                if (aAbouti()) {
                    e.preventDefault();
                    return;
                }
                onClicCourt();
            }}
        >
            <span
                aria-hidden="true"
                data-en-cours={enCours}
                className="jauge absolute inset-0 bg-destructive/20"
            />
            {children}
        </DropdownMenuItem>
    );
};
