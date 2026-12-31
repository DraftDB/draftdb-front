import React, { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { useDiscussions } from '@/hooks/use-discussions';
import { cleReponse } from '@/lib/discussions/seance-discussions';
import type { StatutDiscussion } from '@/lib/domain/discussion';
import { FormulaireMessage } from './formulaire-message';

/** Réponse à une discussion (CU 2.9), tant qu'elle n'est pas réglée. */
export const ReponseDiscussion: React.FC<{
    idDiscussion: string;
    statut: StatutDiscussion;
}> = ({ idDiscussion, statut }) => {
    const { t } = useTranslation();
    const { brouillons, brouillon, repondre } = useDiscussions();
    const cle = cleReponse(idDiscussion);
    const commencee = useSyncExternalStore(
        brouillons.abonner,
        () => !!brouillon(cle)?.texte
    );
    const reglee = statut === 'REGLEE';

    // Réglée par un autre pendant la saisie : le texte reste sous les yeux.
    if (reglee && !commencee) {
        return (
            <p className="text-xs text-muted-foreground">
                {t('discussions_panel.settled_reply')}
            </p>
        );
    }
    return (
        <FormulaireMessage
            cle={cle}
            libelle={t('discussions_panel.form.reply_label')}
            placeholder={t('discussions_panel.form.reply_placeholder')}
            libelleEnvoi={t('discussions_panel.form.reply_submit')}
            empechement={
                reglee ? t('discussions_panel.settled_reply') : undefined
            }
            onEnvoyer={() => repondre(idDiscussion)}
        />
    );
};
