import React from 'react';
import { useTranslation } from 'react-i18next';
import type {
    InvitationApiErrorDescription,
    ParticipantsApiErrorDescription,
} from '@/lib/api/participants-api';

export interface MessageErreurProps {
    error: InvitationApiErrorDescription | ParticipantsApiErrorDescription;
}

/** Erreur du serveur, suivie de son motif exact quand il est connu. */
export const MessageErreur: React.FC<MessageErreurProps> = ({ error }) => {
    const { t } = useTranslation();
    return (
        <div role="alert" className="grid gap-1 text-sm text-destructive">
            <p>{t(error.descriptionKey)}</p>
            {error.serverMessage ? (
                <p className="break-words">{error.serverMessage}</p>
            ) : null}
        </div>
    );
};
