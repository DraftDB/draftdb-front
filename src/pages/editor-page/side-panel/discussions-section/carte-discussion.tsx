import React, { useEffect, useId, useRef } from 'react';
import { ChevronDown, Crosshair } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/badge/badge';
import { Button } from '@/components/button/button';
import { useDiscussions } from '@/hooks/use-discussions';
import type { Discussion } from '@/lib/domain/discussion';
import { cn } from '@/lib/utils';
import { ActionsDiscussion } from './actions-discussion';
import { DateMessage, Decision, FilDiscussion } from './fil-discussion';

export interface CarteDiscussionProps {
    discussion: Discussion;
    /** Nom actuel de l'élément, ou son dernier nom connu. */
    libelle: string;
    supprime: boolean;
    /** Absent : l'élément n'est pas sur le schéma. */
    onLocaliser?: () => void;
    depliee: boolean;
    onDeplier: (depliee: boolean) => void;
    aFocaliser: boolean;
    onFocalisee: () => void;
}

export const CarteDiscussion: React.FC<CarteDiscussionProps> = ({
    discussion: { id, statut, messages },
    libelle,
    supprime,
    onLocaliser,
    depliee,
    onDeplier,
    aFocaliser,
    onFocalisee,
}) => {
    const { t } = useTranslation();
    const idFil = useId();
    const enTeteRef = useRef<HTMLButtonElement>(null);
    const { peutEcrire } = useDiscussions();
    const premier = messages.at(0);
    const decision =
        statut === 'REGLEE'
            ? messages.filter(({ nature }) => nature === 'CLOTURE').at(-1)
                  ?.contenu
            : null;

    useEffect(() => {
        if (aFocaliser) {
            // Seulement si le formulaire envoyé a emporté le focus : pas si on
            // écrit déjà ailleurs.
            if (document.activeElement === document.body) {
                enTeteRef.current?.focus();
            }
            onFocalisee();
        }
    }, [aFocaliser, onFocalisee]);

    return (
        <li
            className="rounded-xl border bg-card"
            data-testid="discussion-card"
            data-discussion-id={id}
        >
            <div className="flex items-center gap-2 px-3 pt-2">
                <span
                    className={cn(
                        'min-w-0 truncate text-sm font-semibold',
                        supprime && 'text-muted-foreground line-through'
                    )}
                    title={libelle}
                >
                    {libelle}
                </span>
                {supprime ? (
                    <Badge
                        variant="outline"
                        className="shrink-0"
                        data-testid="discussion-element-deleted"
                    >
                        {t('discussions_panel.deleted_element')}
                    </Badge>
                ) : null}
                <Badge
                    variant={statut === 'OUVERTE' ? 'default' : 'secondary'}
                    className="ml-auto shrink-0"
                    data-testid="discussion-status"
                >
                    {t(
                        statut === 'OUVERTE'
                            ? 'discussions_panel.status_open'
                            : 'discussions_panel.status_settled'
                    )}
                </Badge>
                {onLocaliser ? (
                    <Button
                        variant="ghost"
                        className="size-7 shrink-0 p-0 text-muted-foreground"
                        aria-label={t('discussions_panel.go_to_element', {
                            element: libelle,
                        })}
                        title={t('discussions_panel.go_to_element', {
                            element: libelle,
                        })}
                        data-testid="discussion-locate"
                        onClick={onLocaliser}
                    >
                        <Crosshair className="size-4" />
                    </Button>
                ) : null}
            </div>
            <button
                ref={enTeteRef}
                type="button"
                aria-expanded={depliee}
                aria-controls={depliee ? idFil : undefined}
                data-testid="discussion-toggle"
                className="flex w-full items-start gap-2 rounded-xl px-3 pb-2 pt-1 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => onDeplier(!depliee)}
            >
                <span className="min-w-0 flex-1">
                    {!depliee && premier ? (
                        <span className="line-clamp-2 text-sm [overflow-wrap:anywhere]">
                            {premier.contenu}
                        </span>
                    ) : null}
                    {!depliee && decision ? (
                        <span className="my-1 line-clamp-2">
                            <Decision contenu={decision} />
                        </span>
                    ) : null}
                    <span className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                        {premier && !depliee ? (
                            <>
                                <span>{premier.auteur}</span>
                                <DateMessage iso={premier.dateEnvoi} />
                            </>
                        ) : null}
                        <span>
                            {t('discussions_panel.message_count', {
                                count: messages.length,
                            })}
                        </span>
                    </span>
                </span>
                <ChevronDown
                    aria-hidden
                    className={cn(
                        'mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform',
                        depliee && 'rotate-180'
                    )}
                />
            </button>
            {depliee ? (
                <div id={idFil} className="flex flex-col gap-3 border-t p-3">
                    <FilDiscussion messages={messages} />
                    {peutEcrire ? (
                        <ActionsDiscussion idDiscussion={id} statut={statut} />
                    ) : null}
                </div>
            ) : null}
        </li>
    );
};
