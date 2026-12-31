import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VersionApiError } from '@/lib/api/version-http';
import { AlertList } from './alert-list';

export interface VersionErrorMessageProps {
    error: VersionApiError;
    /** Texte d'un 403 : le rôle demandé dépend de l'action. */
    forbidden: string;
    /** Textes des codes métier connus ; sinon, le message du serveur. */
    codes?: Record<string, string>;
    /** Que faire si la demande est partie sans réponse claire. */
    uncertain?: string;
}

/** Erreur d'une route de versions ou de scripts. */
export const VersionErrorMessage: React.FC<VersionErrorMessageProps> = ({
    error,
    forbidden,
    codes = {},
    uncertain,
}) => {
    const { t } = useTranslation();
    const text =
        error.kind === 'forbidden'
            ? forbidden
            : ((error.code !== null ? codes[error.code] : undefined) ??
              error.detail ??
              t(`consult_version_dialog.errors.${error.kind}`));
    return (
        <div role="alert" className="grid gap-1 text-sm text-destructive">
            {/* Message du serveur : affiché comme du texte, nettoyé en amont. */}
            <p className="break-words">{text}</p>
            {error.alerts.length > 0 ? (
                <AlertList alerts={error.alerts} />
            ) : null}
            {error.outcomeUncertain && uncertain ? <p>{uncertain}</p> : null}
        </div>
    );
};
