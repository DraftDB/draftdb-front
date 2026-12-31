import React, { useRef, useSyncExternalStore } from 'react';
import { CircleCheck, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { useDiscussions } from '@/hooks/use-discussions';
import {
    cleCloture,
    cleReouverture,
} from '@/lib/discussions/seance-discussions';
import type { StatutDiscussion } from '@/lib/domain/discussion';
import { FormulaireMessage } from './formulaire-message';
import { ReponseDiscussion } from './reponse-discussion';

/** Ce qui fait quitter chaque statut : clôture (CU 2.10), réouverture (CU 2.11). */
const CHANGEMENTS = {
    OUVERTE: {
        cle: cleCloture,
        action: 'cloturer',
        bouton: 'discussions_panel.settle',
        testId: 'discussion-settle',
        Icone: CircleCheck,
        libelle: 'discussions_panel.form.decision_label',
        placeholder: 'discussions_panel.form.decision_placeholder',
        envoi: 'discussions_panel.form.decision_submit',
        dejaFait: 'discussions_panel.already_settled',
    },
    REGLEE: {
        cle: cleReouverture,
        action: 'rouvrir',
        bouton: 'discussions_panel.reopen',
        testId: 'discussion-reopen',
        Icone: RotateCcw,
        libelle: 'discussions_panel.form.reason_label',
        placeholder: 'discussions_panel.form.reason_placeholder',
        envoi: 'discussions_panel.form.reason_submit',
        dejaFait: 'discussions_panel.already_open',
    },
} as const;

/**
 * Ce qu'on peut faire d'une discussion : répondre, la marquer comme réglée ou la
 * rouvrir. La saisie de la décision ou de la raison prend la place de la réponse.
 */
export const ActionsDiscussion: React.FC<{
    idDiscussion: string;
    statut: StatutDiscussion;
}> = ({ idDiscussion, statut }) => {
    const { t } = useTranslation();
    const seance = useDiscussions();
    const { brouillons, brouillon, ecrire, abandonner } = seance;
    const annuleeRef = useRef(false);

    const autreStatut = statut === 'OUVERTE' ? 'REGLEE' : 'OUVERTE';
    // Un autre a changé le statut pendant la saisie : le texte reste sous les
    // yeux.
    const depasse = useSyncExternalStore(
        brouillons.abonner,
        () => !!brouillon(CHANGEMENTS[autreStatut].cle(idDiscussion))?.texte
    );
    const enSaisie = useSyncExternalStore(
        brouillons.abonner,
        () => !!brouillon(CHANGEMENTS[statut].cle(idDiscussion))
    );
    const changement = CHANGEMENTS[depasse ? autreStatut : statut];
    const cle = changement.cle(idDiscussion);

    if (depasse || enSaisie) {
        return (
            <FormulaireMessage
                key={cle}
                cle={cle}
                libelle={t(changement.libelle)}
                placeholder={t(changement.placeholder)}
                libelleEnvoi={t(changement.envoi)}
                autoFocus
                facultatif
                empechement={depasse ? t(changement.dejaFait) : undefined}
                onEnvoyer={() => seance[changement.action](idDiscussion)}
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
            <Button
                key={changement.testId}
                variant="outline"
                className="h-8 gap-1 self-start px-3 text-xs"
                data-testid={changement.testId}
                // Après « Annuler », le focus revient d'où il était parti.
                autoFocus={annuleeRef.current}
                onClick={() => {
                    annuleeRef.current = false;
                    ecrire(cle, '');
                }}
            >
                <changement.Icone className="size-4" />
                {t(changement.bouton)}
            </Button>
        </>
    );
};
