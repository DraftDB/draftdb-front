import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { Checkbox } from '@/components/checkbox/checkbox';
import { Input } from '@/components/input/input';
import { Label } from '@/components/label/label';
import type { InviteParticipantOutcome } from '@/hooks/use-invite-participant';
import type {
    InvitationApiErrorDescription,
    InvitationForm,
    InvitationFormErrors,
} from '@/lib/api/participants-api';
import { LOGIN_MAX_LENGTH } from '@/lib/domain/inscription-schema';
import { MessageErreur } from './message-erreur';

export interface InviteParticipantFormProps {
    /** Envoi en cours : la saisie est bloquée. */
    isPending: boolean;
    /** Une autre écriture est en cours : saisie possible, envoi ignoré. */
    bloque?: boolean;
    submit: (form: InvitationForm) => Promise<InviteParticipantOutcome>;
    onInvited: () => void;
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

/** Formulaire d'invitation (CU 1.2). Il est vide à chaque ouverture de la boîte. */
export const InviteParticipantForm: React.FC<InviteParticipantFormProps> = ({
    isPending,
    bloque = false,
    submit,
    onInvited,
}) => {
    const { t } = useTranslation();
    const id = useId();
    const loginId = `${id}-login`;
    const loginErrorId = `${id}-login-error`;
    const rolesErrorId = `${id}-roles-error`;
    const loginRef = useRef<HTMLInputElement>(null);

    const [form, setForm] = useState<InvitationForm>(FORMULAIRE_VIDE);
    const [fieldErrors, setFieldErrors] = useState<InvitationFormErrors>({});
    const [apiError, setApiError] =
        useState<InvitationApiErrorDescription | null>(null);
    // Un nouvel objet à chaque ajout : inviter deux fois le même login redonne
    // aussi le focus au champ.
    const [dernierAjout, setDernierAjout] = useState<InvitationForm | null>(
        null
    );

    // Après un ajout, prêt à saisir la personne suivante.
    useEffect(() => {
        if (dernierAjout) {
            loginRef.current?.focus();
        }
    }, [dernierAjout]);

    // Une autre action commence : l'erreur de la dernière invitation est périmée.
    useEffect(() => {
        if (bloque) {
            setApiError(null);
        }
    }, [bloque]);

    const handleSubmit = useCallback(
        async (event: React.FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            if (bloque) {
                return;
            }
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
                    setDernierAjout(outcome.participant);
                    onInvited();
                    return;
            }
        },
        [bloque, form, onInvited, submit]
    );

    const apiErrorText = (champ: 'login' | 'roles') =>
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

    return (
        <form
            onSubmit={handleSubmit}
            noValidate
            className="grid gap-4 border-b pb-4"
        >
            <p className="text-sm text-muted-foreground">
                {t('invite_participant_dialog.description')}
            </p>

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
                    aria-describedby={loginError ? loginErrorId : undefined}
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
                aria-describedby={rolesError ? rolesErrorId : undefined}
            >
                <legend className="mb-2 text-sm font-medium leading-none">
                    {t('invite_participant_dialog.roles_label')}
                </legend>
                {ROLES.map(({ champ, role }) => (
                    <div key={role} className="flex items-start gap-2">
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

            {apiError?.champ === 'general' ? (
                <MessageErreur error={apiError} />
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

            <Button
                type="submit"
                className="justify-self-end aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                disabled={isPending}
                aria-disabled={bloque}
            >
                {isPending
                    ? t('invite_participant_dialog.inviting')
                    : t('invite_participant_dialog.invite')}
            </Button>
        </form>
    );
};
