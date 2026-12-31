import React from 'react';
import { CircleCheck, RotateCcw } from 'lucide-react';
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

/** Décision notée à la clôture, mise en avant (CU 2.10). */
export const Decision: React.FC<{ contenu: string }> = ({ contenu }) => {
    const { t } = useTranslation();
    return (
        <span
            className="block select-text whitespace-pre-wrap rounded-md bg-marque-clair px-2 py-1 text-sm [overflow-wrap:anywhere]"
            data-testid="discussion-decision"
        >
            <span className="font-semibold">
                {t('discussions_panel.decision')}
            </span>{' '}
            {contenu}
        </span>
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
                {messages.map(({ id, nature, auteur, contenu, dateEnvoi }) => (
                    <li key={id} data-testid="discussion-message">
                        <div className="flex flex-wrap items-center gap-x-2">
                            <span className="flex items-center gap-1 text-xs font-semibold">
                                {nature === 'CLOTURE' ? (
                                    <>
                                        <CircleCheck
                                            aria-hidden
                                            className="size-3.5 text-marque"
                                        />
                                        {t('discussions_panel.settled_by', {
                                            login: auteur,
                                        })}
                                    </>
                                ) : nature === 'REOUVERTURE' ? (
                                    <>
                                        <RotateCcw
                                            aria-hidden
                                            className="size-3.5 text-marque"
                                        />
                                        {t('discussions_panel.reopened_by', {
                                            login: auteur,
                                        })}
                                    </>
                                ) : (
                                    auteur
                                )}
                            </span>
                            <DateMessage iso={dateEnvoi} />
                        </div>
                        {/* Texte venu du serveur : jamais du HTML ni du Markdown. */}
                        {contenu === null ? null : nature === 'CLOTURE' ? (
                            <Decision contenu={contenu} />
                        ) : (
                            <p className="select-text whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">
                                {nature === 'REOUVERTURE' ? (
                                    <span className="font-semibold">
                                        {t('discussions_panel.reason')}{' '}
                                    </span>
                                ) : null}
                                {contenu}
                            </p>
                        )}
                    </li>
                ))}
            </ol>
        </div>
    );
};
