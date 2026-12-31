import React, { useRef, useSyncExternalStore } from 'react';
import { CircleCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { useDiscussions } from '@/hooks/use-discussions';
import { cleCloture } from '@/lib/discussions/seance-discussions';
import type { StatutDiscussion } from '@/lib/domain/discussion';
import { FormulaireMessage } from './formulaire-message';
import { ReponseDiscussion } from './reponse-discussion';

/**
 * Ce qu'on peut faire d'une discussion : répondre, ou la marquer comme réglée
 * (CU 2.10). La saisie de la décision prend la place de la réponse.
 */
export const ActionsDiscussion: React.FC<{
    idDiscussion: string;
    statut: StatutDiscussion;
}> = ({ idDiscussion, statut }) => {
    const { t } = useTranslation();
    const { brouillons, brouillon, ecrire, abandonner, cloturer } =
        useDiscussions();
    const cle = cleCloture(idDiscussion);
    const saisie = useSyncExternalStore(brouillons.abonner, () =>
        brouillon(cle)
    );
    const annuleeRef = useRef(false);
    const reglee = statut === 'REGLEE';

    // Réglée par un autre pendant la saisie : le texte reste sous les yeux.
    if (saisie && (!reglee || saisie.texte)) {
        return (
            <FormulaireMessage
                cle={cle}
                libelle={t('discussions_panel.form.decision_label')}
                placeholder={t('discussions_panel.form.decision_placeholder')}
                libelleEnvoi={t('discussions_panel.form.decision_submit')}
                autoFocus
                facultatif
                empechement={
                    reglee ? t('discussions_panel.already_settled') : undefined
                }
                onEnvoyer={() => cloturer(idDiscussion)}
                onAnnuler={() => {
                    annuleeRef.current = true;
                    abandonner(cle);
                }}
            />
        );
    }
    return (
        <>
            <ReponseDiscussion idDiscussion={idDiscussion} statut={statut} />
            {reglee ? null : (
                <Button
                    variant="outline"
                    className="h-8 gap-1 self-start px-3 text-xs"
                    data-testid="discussion-settle"
                    // Après « Annuler », le focus revient d'où il était parti.
                    autoFocus={annuleeRef.current}
                    onClick={() => ecrire(cle, '')}
                >
                    <CircleCheck className="size-4" />
                    {t('discussions_panel.settle')}
                </Button>
            )}
        </>
    );
};
