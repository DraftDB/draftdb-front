import React from 'react';
import { useTranslation } from 'react-i18next';
import type { MessageDiscussion } from '@/lib/domain/discussion';
import { formatVersionDate } from '@/lib/domain/version-label';

export const DateMessage: React.FC<{ iso: string }> = ({ iso }) => {
    const { i18n } = useTranslation();
    return (
        <time dateTime={iso} className="text-xs text-muted-foreground">
            {formatVersionDate(new Date(iso), i18n.language)}
        </time>
    );
};

/** Messages d'une discussion, dans l'ordre d'envoi. */
export const FilDiscussion: React.FC<{ messages: MessageDiscussion[] }> = ({
    messages,
}) => {
    const { t } = useTranslation();
    return (
        // « log » : un message qui arrive est annoncé par les lecteurs d'écran.
        <div role="log" aria-label={t('discussions_panel.thread')}>
            <ol className="flex flex-col gap-3">
                {messages.map(({ id, auteur, contenu, dateEnvoi }) => (
                    <li key={id} data-testid="discussion-message">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                            <span className="text-xs font-semibold">
                                {auteur}
                            </span>
                            <DateMessage iso={dateEnvoi} />
                        </div>
                        {/* Texte venu du serveur : jamais du HTML ni du Markdown. */}
                        <p className="select-text whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">
                            {contenu}
                        </p>
                    </li>
                ))}
            </ol>
        </div>
    );
};
