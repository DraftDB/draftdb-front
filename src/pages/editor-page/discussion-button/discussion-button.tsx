import React, { useMemo } from 'react';
import {
    Check,
    MessageSquare,
    MessageSquarePlus,
    MessagesSquare,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { useDiscussions, useNombreDiscussions } from '@/hooks/use-discussions';
import { cn } from '@/lib/utils';

export interface DiscussionButtonProps {
    idElement: string;
    /** Nom de la table, ou `table.colonne`. */
    libelle: string;
    className?: string;
    /** Quand l'élément n'a pas encore de discussion. */
    emptyClassName?: string;
}

/**
 * Icône d'un élément discuté, ou action pour y ouvrir une discussion. Elle ne
 * dépend ni du rôle ni de la prise de main (RG-29).
 */
export const DiscussionButton: React.FC<DiscussionButtonProps> = ({
    idElement,
    libelle,
    className,
    emptyClassName,
}) => {
    const { t } = useTranslation();
    const { actif, peutEcrire, montrer } = useDiscussions();
    const ids = useMemo(() => [idElement], [idElement]);
    const enCours = useNombreDiscussions(ids, 'OUVERTE');
    const reglees = useNombreDiscussions(ids, 'REGLEE');
    const discute = enCours + reglees > 0;

    if (!actif || (!discute && !peutEcrire)) {
        return null;
    }
    const nom =
        enCours > 0
            ? t('discussions_panel.see_on', { element: libelle, n: enCours })
            : discute
              ? t('discussions_panel.see_settled_on', {
                    element: libelle,
                    n: reglees,
                })
              : t('discussions_panel.open_on', { element: libelle });
    return (
        <Button
            type="button"
            variant="ghost"
            data-hors-export
            data-testid={discute ? 'discussion-indicator' : 'discussion-start'}
            data-status={enCours > 0 ? 'open' : discute ? 'settled' : undefined}
            aria-label={nom}
            title={nom}
            className={cn(
                'h-6 min-w-6 shrink-0 gap-0.5 px-1 py-0 text-xs font-semibold',
                enCours > 0 ? 'text-marque' : 'text-muted-foreground',
                className,
                !discute && emptyClassName
            )}
            onClick={(event) => {
                // Ni sélection de la table, ni repli de son panneau.
                event.stopPropagation();
                montrer(idElement, libelle, { rediger: !discute });
            }}
        >
            {enCours > 0 ? (
                <MessagesSquare className="!size-3.5" />
            ) : discute ? (
                <span className="relative">
                    <MessageSquare className="!size-3.5" />
                    <Check
                        className="absolute left-[3px] top-0.5 !size-2"
                        strokeWidth={4}
                    />
                </span>
            ) : (
                <MessageSquarePlus className="!size-3.5" />
            )}
            {enCours > 1 ? <span aria-hidden>{enCours}</span> : null}
        </Button>
    );
};

/** Signale les discussions en cours de colonnes repliées sur le canevas. */
export const HiddenDiscussionsHint: React.FC<{ idsColonnes: string[] }> = ({
    idsColonnes,
}) => {
    const { t } = useTranslation();
    const enCours = useNombreDiscussions(idsColonnes, 'OUVERTE');
    if (enCours === 0) {
        return null;
    }
    const nom = t('discussions_panel.hidden_columns', { n: enCours });
    return (
        <span
            data-hors-export
            data-testid="discussion-hidden-hint"
            title={nom}
            className="ml-2 flex items-center gap-0.5 font-semibold text-marque"
        >
            <MessagesSquare aria-hidden className="size-3.5" />
            <span aria-hidden>{enCours}</span>
            <span className="sr-only">{nom}</span>
        </span>
    );
};
