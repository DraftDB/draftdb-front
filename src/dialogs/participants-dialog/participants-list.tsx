import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/badge/badge';
import { Checkbox } from '@/components/checkbox/checkbox';
import { Label } from '@/components/label/label';
import type { Participant, RolesParticipant } from '@/lib/api/participants-api';
import { ParticipantActionsMenu } from './participant-actions-menu';

export interface ParticipantsListProps {
    participants: Participant[];
    /** Compte connecté : sa ligne porte « (vous) ». */
    idCompte: string | undefined;
    /** Commandes du responsable ; absent : lecture seule. */
    gestion?: {
        isPending: boolean;
        onModifierRoles: (
            participant: Participant,
            roles: RolesParticipant
        ) => void;
        onRetirer: (participant: Participant) => void;
        onTransmettre: (participant: Participant) => void;
    };
}

const ROLES = [
    { champ: 'estConcepteur', role: 'concepteur' },
    { champ: 'estRelecteur', role: 'relecteur' },
] as const;

const aUnSeulRole = ({ estConcepteur, estRelecteur }: RolesParticipant) =>
    estConcepteur !== estRelecteur;

/** Participants dans l'ordre du serveur : le responsable d'abord. */
export const ParticipantsList: React.FC<ParticipantsListProps> = ({
    participants,
    idCompte,
    gestion,
}) => {
    const { t } = useTranslation();
    const id = useId();
    const aideId = `${id}-dernier-role`;

    const caseRole = (
        participant: Participant,
        { champ, role }: (typeof ROLES)[number],
        { isPending, onModifierRoles }: NonNullable<typeof gestion>
    ) => {
        const { estConcepteur, estRelecteur } = participant;
        const nomRole = t(`projets_page.roles.${role}`);
        const caseId = `${id}-${participant.id}-${role}`;
        const dernierRole = participant[champ] && aUnSeulRole(participant);
        // `aria-disabled` et non `disabled`, qui ferait perdre le focus.
        const bloquee = isPending || dernierRole;
        return (
            <span key={role} className="flex items-center gap-1.5">
                <Checkbox
                    id={caseId}
                    checked={participant[champ]}
                    onCheckedChange={(checked) => {
                        if (!bloquee) {
                            onModifierRoles(participant, {
                                estConcepteur,
                                estRelecteur,
                                [champ]: checked === true,
                            });
                        }
                    }}
                    aria-label={t('participants_dialog.role_de', {
                        role: nomRole,
                        login: participant.login,
                    })}
                    aria-disabled={bloquee}
                    aria-describedby={dernierRole ? aideId : undefined}
                    className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                />
                <Label htmlFor={caseId} className="font-normal">
                    {nomRole}
                </Label>
            </span>
        );
    };

    return (
        <div className="grid gap-2">
            <ul className="grid max-h-60 gap-3 overflow-y-auto p-1">
                {participants.map((participant) => (
                    <li
                        key={participant.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                        <span className="min-w-0 break-all">
                            {participant.login}
                            {participant.id === idCompte ? (
                                <span className="text-muted-foreground">
                                    {' '}
                                    {t('participants_dialog.vous')}
                                </span>
                            ) : null}
                        </span>
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            {participant.estResponsable ? (
                                <Badge variant="secondary">
                                    {t('projets_page.roles.responsable')}
                                </Badge>
                            ) : null}
                            {gestion
                                ? ROLES.map((role) =>
                                      caseRole(participant, role, gestion)
                                  )
                                : ROLES.filter(
                                      ({ champ }) => participant[champ]
                                  ).map(({ role }) => (
                                      <Badge key={role} variant="secondary">
                                          {t(`projets_page.roles.${role}`)}
                                      </Badge>
                                  ))}
                            {gestion && !participant.estResponsable ? (
                                <ParticipantActionsMenu
                                    login={participant.login}
                                    isPending={gestion.isPending}
                                    onRetirer={() =>
                                        gestion.onRetirer(participant)
                                    }
                                    onTransmettre={() =>
                                        gestion.onTransmettre(participant)
                                    }
                                />
                            ) : null}
                        </span>
                    </li>
                ))}
            </ul>
            {gestion && participants.some(aUnSeulRole) ? (
                // Une seule fois, visible de tous : c'est aussi la description
                // des cases bloquées.
                <p id={aideId} className="text-xs text-muted-foreground">
                    {t('participants_dialog.dernier_role')}
                </p>
            ) : null}
        </div>
    );
};
