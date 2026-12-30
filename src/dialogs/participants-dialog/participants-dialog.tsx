import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/dialog/dialog';
import { useAuth } from '@/hooks/use-auth';
import { useChartDB } from '@/hooks/use-chartdb';
import { useDialog } from '@/hooks/use-dialog';
import { useInviteParticipant } from '@/hooks/use-invite-participant';
import { useParticipants } from '@/hooks/use-participants';
import type { ActionParticipantOutcome } from '@/hooks/use-participants';
import { useTempsReel } from '@/hooks/use-temps-reel';
import type {
    InvitationApiErrorDescription,
    InvitationForm,
    ParticipantsApiErrorDescription,
} from '@/lib/api/participants-api';
import { InviteParticipantForm } from './invite-participant-form';
import { MessageErreur } from './message-erreur';
import { ParticipantsList } from './participants-list';

export interface ParticipantsDialogProps {
    /** Même forme que les autres boîtes : l'état d'ouverture vient du DialogProvider. */
    dialog: { open: boolean };
}

/** Participants du projet (CU 1.2 à 1.4) : liste, et gestion par le responsable. */
export const ParticipantsDialog: React.FC<ParticipantsDialogProps> = ({
    dialog,
}) => {
    const open = dialog.open;
    const { closeParticipantsDialog } = useDialog();
    // En mode API, l'UUID du projet est l'identifiant du diagramme.
    const { diagramId } = useChartDB();
    const { compte } = useAuth();
    const { versionParticipants } = useTempsReel();
    const { t } = useTranslation();
    const {
        etat,
        isPending: ecritureEnCours,
        recharger,
        modifierRoles,
        retirer,
        transmettre,
    } = useParticipants(diagramId, open, versionParticipants);
    const { isPending: invitationEnCours, submit } =
        useInviteParticipant(diagramId);

    const [erreurInvitation, setErreurInvitation] =
        useState<InvitationApiErrorDescription | null>(null);
    const [erreurEcriture, setErreurEcriture] =
        useState<ParticipantsApiErrorDescription | null>(null);
    const titreRef = useRef<HTMLHeadingElement>(null);

    // Le droit de gérer vient de la liste. Quand elle manque (relecture en
    // échec), on garde le dernier droit connu : le formulaire reste en place et
    // la saisie n'est pas perdue. Un 403 à la lecture est, lui, une réponse
    // certaine : la personne n'a plus accès au projet.
    const [dernierDroit, setDernierDroit] = useState(false);
    const droitLu =
        etat.statut === 'pret'
            ? etat.participants.some(
                  ({ id, estResponsable }) =>
                      estResponsable && id === compte?.id
              )
            : etat.statut === 'erreur' && etat.error.kind === 'forbidden'
              ? false
              : undefined;
    const estResponsable = droitLu ?? dernierDroit;

    useEffect(() => {
        if (open && droitLu !== undefined) {
            setDernierDroit(droitLu);
        }
    }, [open, droitLu]);

    useEffect(() => {
        if (open) {
            setErreurInvitation(null);
            setErreurEcriture(null);
            setDernierDroit(false);
        }
    }, [open]);

    const inviter = useCallback(
        async (form: InvitationForm) => {
            setErreurInvitation(null);
            setErreurEcriture(null);
            const outcome = await submit(form);
            if (outcome.status === 'failed') {
                setErreurInvitation(outcome.error);
                // Un refus peut venir d'une liste périmée (droits perdus,
                // personne déjà ajoutée ailleurs).
                void recharger();
            }
            return outcome;
        },
        [recharger, submit]
    );

    const ecrire = useCallback(
        async (action: () => Promise<ActionParticipantOutcome>) => {
            setErreurInvitation(null);
            setErreurEcriture(null);
            const outcome = await action();
            if (outcome.status === 'failed') {
                setErreurEcriture(outcome.error);
            }
            return outcome;
        },
        []
    );

    // Retrait ou transmission : le bouton qui avait le focus a disparu.
    const ecrirePuisFocusTitre = useCallback(
        async (action: () => Promise<ActionParticipantOutcome>) => {
            const { status } = await ecrire(action);
            if (status === 'done') {
                titreRef.current?.focus();
            }
        },
        [ecrire]
    );

    // Écriture et relecture refusées pour la même raison : le dire une fois.
    const memeErreurQueLaListe =
        etat.statut === 'erreur' && etat.error.kind === erreurEcriture?.kind;

    const relire = useCallback(() => void recharger(), [recharger]);

    // Pas de fermeture pendant une écriture : on ne perd pas la réponse du serveur.
    const enCours = invitationEnCours || ecritureEnCours;
    const handleOpenChange = useCallback(
        (nextOpen: boolean) => {
            if (!nextOpen && !enCours) {
                closeParticipantsDialog();
            }
        },
        [closeParticipantsDialog, enCours]
    );

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="flex max-h-screen flex-col overflow-y-auto">
                <DialogHeader>
                    <DialogTitle
                        ref={titreRef}
                        tabIndex={-1}
                        className="outline-none"
                    >
                        {t('participants_dialog.title')}
                    </DialogTitle>
                    <DialogDescription>
                        {t('participants_dialog.description')}
                    </DialogDescription>
                </DialogHeader>

                {estResponsable ? (
                    <InviteParticipantForm
                        isPending={invitationEnCours}
                        bloque={ecritureEnCours}
                        submit={inviter}
                        onInvited={relire}
                    />
                ) : erreurInvitation ? (
                    // Droits perdus : le formulaire, qui affichait l'erreur, a
                    // disparu.
                    <MessageErreur error={erreurInvitation} />
                ) : null}

                {erreurEcriture && !memeErreurQueLaListe ? (
                    <MessageErreur error={erreurEcriture} />
                ) : null}

                {etat.statut === 'chargement' ? (
                    <p className="text-sm text-muted-foreground">
                        {t('participants_dialog.loading')}
                    </p>
                ) : null}
                {etat.statut === 'erreur' ? (
                    <div className="grid justify-items-start gap-2">
                        <MessageErreur error={etat.error} />
                        <Button
                            type="button"
                            variant="outline"
                            onClick={relire}
                        >
                            {t('participants_dialog.retry')}
                        </Button>
                    </div>
                ) : null}
                {etat.statut === 'pret' ? (
                    <ParticipantsList
                        participants={etat.participants}
                        idCompte={compte?.id}
                        gestion={
                            estResponsable
                                ? {
                                      isPending: enCours,
                                      onModifierRoles: ({ id }, roles) =>
                                          void ecrire(() =>
                                              modifierRoles(id, roles)
                                          ),
                                      onRetirer: ({ id }) =>
                                          void ecrirePuisFocusTitre(() =>
                                              retirer(id)
                                          ),
                                      onTransmettre: ({ id }) =>
                                          void ecrirePuisFocusTitre(() =>
                                              transmettre(id)
                                          ),
                                  }
                                : undefined
                        }
                    />
                ) : null}

                <DialogFooter>
                    <DialogClose asChild>
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={enCours}
                        >
                            {t('participants_dialog.close')}
                        </Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
