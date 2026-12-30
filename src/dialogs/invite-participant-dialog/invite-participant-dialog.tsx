import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/badge/badge';
import { Button } from '@/components/button/button';
import { Checkbox } from '@/components/checkbox/checkbox';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/dialog/dialog';
import { Input } from '@/components/input/input';
import { Label } from '@/components/label/label';
import { useChartDB } from '@/hooks/use-chartdb';
import { useDialog } from '@/hooks/use-dialog';
import { useInviteParticipant } from '@/hooks/use-invite-participant';
import type {
    InvitationApiErrorDescription,
    InvitationForm,
    InvitationFormErrors,
} from '@/lib/api/participants-api';
import { LOGIN_MAX_LENGTH } from '@/lib/domain/inscription-schema';

export interface InviteParticipantDialogProps {
    /** Même forme que les autres boîtes : l'état d'ouverture vient du DialogProvider. */
    dialog: { open: boolean };
}

const FORMULAIRE_VIDE: InvitationForm = {
    login: '',
    estConcepteur: false,
    estRelecteur: false,
};

const ROLES = [
    { champ: 'estConcepteur', role: 'concepteur' },
    { champ: 'estRelecteur', role: 'relecteur' },
] as const;

export const InviteParticipantDialog: React.FC<
    InviteParticipantDialogProps
> = ({ dialog }) => {
    const open = dialog.open;
    const { closeInviteParticipantDialog } = useDialog();
    // En mode API, l'UUID du projet est l'identifiant du diagramme.
    const { diagramId } = useChartDB();
    const { t } = useTranslation();
    const { isPending, submit } = useInviteParticipant(diagramId);
    const id = useId();
    const loginId = `${id}-login`;
    const loginErrorId = `${id}-login-error`;
    const rolesErrorId = `${id}-roles-error`;
    const loginRef = useRef<HTMLInputElement>(null);

    const [form, setForm] = useState<InvitationForm>(FORMULAIRE_VIDE);
    const [fieldErrors, setFieldErrors] = useState<InvitationFormErrors>({});
    const [apiError, setApiError] =
        useState<InvitationApiErrorDescription | null>(null);
    // Aucune route ne donne les participants du projet : la liste ne montre que
    // les personnes ajoutées depuis l'ouverture de la boîte.
    const [ajoutes, setAjoutes] = useState<InvitationForm[]>([]);

    // Formulaire et liste vides à chaque ouverture.
    useEffect(() => {
        if (open) {
            setForm(FORMULAIRE_VIDE);
            setFieldErrors({});
            setApiError(null);
            setAjoutes([]);
        }
    }, [open]);

    // Après un ajout, prêt à saisir la personne suivante.
    useEffect(() => {
        if (ajoutes.length > 0) {
            loginRef.current?.focus();
        }
    }, [ajoutes]);

    const handleSubmit = useCallback(
        async (event: React.FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            const outcome = await submit(form);
            switch (outcome.status) {
                case 'busy':
                    return;
                case 'invalid_form':
                    setApiError(null);
                    setFieldErrors(outcome.errors);
                    return;
                case 'failed':
                    setFieldErrors({});
                    setApiError(outcome.error);
                    return;
                case 'invited':
                    setFieldErrors({});
                    setApiError(null);
                    setForm(FORMULAIRE_VIDE);
                    setAjoutes((liste) => [...liste, outcome.participant]);
                    return;
            }
        },
        [form, submit]
    );

    // Pas de fermeture pendant l'envoi : on ne perd pas la réponse du serveur.
    const handleOpenChange = useCallback(
        (nextOpen: boolean) => {
            if (!nextOpen && !isPending) {
                closeInviteParticipantDialog();
            }
        },
        [closeInviteParticipantDialog, isPending]
    );

    const apiErrorText = (champ: InvitationApiErrorDescription['champ']) =>
        apiError?.champ === champ ? t(apiError.descriptionKey) : undefined;

    const loginError = fieldErrors.login
        ? t(
              `invite_participant_dialog.field_errors.login_${fieldErrors.login}`,
              {
                  max: LOGIN_MAX_LENGTH,
              }
          )
        : apiErrorText('login');
    const rolesError = fieldErrors.roles
        ? t('invite_participant_dialog.errors.aucun_role')
        : apiErrorText('roles');
    const generalError = apiErrorText('general');
    const dernierAjout = ajoutes.at(-1);

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="flex max-h-screen flex-col overflow-y-auto">
                <form onSubmit={handleSubmit} noValidate>
                    <DialogHeader>
                        <DialogTitle>
                            {t('invite_participant_dialog.title')}
                        </DialogTitle>
                        <DialogDescription>
                            {t('invite_participant_dialog.description')}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor={loginId}>
                                {t('invite_participant_dialog.login_label')}
                            </Label>
                            <Input
                                id={loginId}
                                ref={loginRef}
                                value={form.login}
                                onChange={(event) => {
                                    const login = event.target.value;
                                    setForm((f) => ({ ...f, login }));
                                }}
                                autoComplete="off"
                                autoCapitalize="none"
                                spellCheck={false}
                                autoFocus
                                disabled={isPending}
                                aria-invalid={loginError !== undefined}
                                aria-describedby={
                                    loginError ? loginErrorId : undefined
                                }
                            />
                            {loginError ? (
                                <p
                                    id={loginErrorId}
                                    role="alert"
                                    className="text-sm text-destructive"
                                >
                                    {loginError}
                                </p>
                            ) : null}
                        </div>

                        <fieldset
                            className="grid gap-3"
                            disabled={isPending}
                            aria-describedby={
                                rolesError ? rolesErrorId : undefined
                            }
                        >
                            <legend className="mb-2 text-sm font-medium leading-none">
                                {t('invite_participant_dialog.roles_label')}
                            </legend>
                            {ROLES.map(({ champ, role }) => (
                                <div
                                    key={role}
                                    className="flex items-start gap-2"
                                >
                                    <Checkbox
                                        id={`${id}-${role}`}
                                        checked={form[champ]}
                                        onCheckedChange={(checked) =>
                                            setForm((f) => ({
                                                ...f,
                                                [champ]: checked === true,
                                            }))
                                        }
                                        disabled={isPending}
                                        aria-invalid={rolesError !== undefined}
                                        aria-describedby={`${id}-${role}-aide`}
                                    />
                                    <div className="grid gap-1">
                                        <Label htmlFor={`${id}-${role}`}>
                                            {t(`projets_page.roles.${role}`)}
                                        </Label>
                                        <p
                                            id={`${id}-${role}-aide`}
                                            className="text-sm text-muted-foreground"
                                        >
                                            {t(
                                                `invite_participant_dialog.roles_help.${role}`
                                            )}
                                        </p>
                                    </div>
                                </div>
                            ))}
                            {rolesError ? (
                                <p
                                    id={rolesErrorId}
                                    role="alert"
                                    className="text-sm text-destructive"
                                >
                                    {rolesError}
                                </p>
                            ) : null}
                        </fieldset>

                        {generalError ? (
                            <div
                                role="alert"
                                className="grid gap-1 text-sm text-destructive"
                            >
                                <p>{generalError}</p>
                                {apiError?.serverMessage ? (
                                    <p className="break-words">
                                        {apiError.serverMessage}
                                    </p>
                                ) : null}
                            </div>
                        ) : null}

                        {/* Toujours présent : les lecteurs d'écran n'annoncent
                            que les changements d'une zone déjà affichée. */}
                        <p role="status" className="sr-only">
                            {dernierAjout
                                ? t('invite_participant_dialog.added', {
                                      login: dernierAjout.login,
                                  })
                                : null}
                        </p>

                        {ajoutes.length > 0 ? (
                            <section
                                className="grid gap-2"
                                aria-labelledby={`${id}-ajoutes`}
                            >
                                <h3
                                    id={`${id}-ajoutes`}
                                    className="text-sm font-medium"
                                >
                                    {t('invite_participant_dialog.added_title')}
                                </h3>
                                <ul className="grid max-h-40 gap-2 overflow-y-auto">
                                    {ajoutes.map((participant, index) => (
                                        <li
                                            key={index}
                                            className="flex flex-wrap items-center justify-between gap-2 text-sm"
                                        >
                                            <span className="break-all">
                                                {participant.login}
                                            </span>
                                            <span className="flex gap-1">
                                                {ROLES.filter(
                                                    ({ champ }) =>
                                                        participant[champ]
                                                ).map(({ role }) => (
                                                    <Badge
                                                        key={role}
                                                        variant="secondary"
                                                    >
                                                        {t(
                                                            `projets_page.roles.${role}`
                                                        )}
                                                    </Badge>
                                                ))}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ) : null}
                    </div>

                    <DialogFooter className="flex gap-1 md:justify-between">
                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={isPending}
                            >
                                {t('invite_participant_dialog.close')}
                            </Button>
                        </DialogClose>
                        <Button type="submit" disabled={isPending}>
                            {isPending
                                ? t('invite_participant_dialog.inviting')
                                : t('invite_participant_dialog.invite')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};
