import React, { useCallback, useEffect, useId, useState } from 'react';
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
import { Input } from '@/components/input/input';
import { Label } from '@/components/label/label';
import { Textarea } from '@/components/textarea/textarea';
import { useToast } from '@/components/toast/use-toast';
import { useChartDB } from '@/hooks/use-chartdb';
import { useCreateVersion } from '@/hooks/use-create-version';
import { useDialog } from '@/hooks/use-dialog';
import type { VersionApiError } from '@/lib/api/versions';
import {
    VERSION_DESCRIPTION_MAX_LENGTH,
    VERSION_NAME_MAX_LENGTH,
    countCharacters,
} from '@/lib/domain/version-rules';
import type {
    VersionFieldError,
    VersionFormErrors,
} from '@/lib/domain/version-rules';

export interface CreateVersionDialogProps {
    /** Même forme que les autres boîtes : l'état d'ouverture vient du DialogProvider. */
    dialog: { open: boolean };
}

export const CreateVersionDialog: React.FC<CreateVersionDialogProps> = ({
    dialog,
}) => {
    const open = dialog.open;
    const { closeCreateVersionDialog } = useDialog();
    // En mode API, l'UUID du projet est l'identifiant du diagramme.
    const { diagramId } = useChartDB();
    const { t } = useTranslation();
    const { toast } = useToast();
    const { isPending, submit } = useCreateVersion(diagramId);
    const nameId = useId();
    const descriptionId = useId();
    const nameErrorId = `${nameId}-error`;
    const descriptionErrorId = `${descriptionId}-error`;

    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [fieldErrors, setFieldErrors] = useState<VersionFormErrors>({});
    const [apiError, setApiError] = useState<VersionApiError | null>(null);

    // Formulaire vide à chaque ouverture.
    useEffect(() => {
        if (open) {
            setName('');
            setDescription('');
            setFieldErrors({});
            setApiError(null);
        }
    }, [open]);

    const fieldErrorText = useCallback(
        (error: VersionFieldError, max: number): string => {
            switch (error) {
                case 'required':
                    return t('create_version_dialog.field_errors.required');
                case 'too_long':
                    return t('create_version_dialog.field_errors.too_long', {
                        max,
                    });
                case 'invalid_characters':
                    return t(
                        'create_version_dialog.field_errors.invalid_characters'
                    );
            }
        },
        [t]
    );

    const apiErrorText = useCallback(
        (error: VersionApiError): string => {
            switch (error.kind) {
                case 'unauthorized':
                    return t('create_version_dialog.errors.unauthorized');
                case 'forbidden':
                    return t('create_version_dialog.errors.forbidden');
                case 'unavailable':
                    return t('create_version_dialog.errors.unavailable');
                case 'invalid':
                    return t('create_version_dialog.errors.invalid');
                case 'server':
                    return t('create_version_dialog.errors.server');
                case 'network':
                    return t('create_version_dialog.errors.network');
                case 'timeout':
                    return t('create_version_dialog.errors.timeout');
                case 'aborted':
                    return t('create_version_dialog.errors.aborted');
                case 'bad_response':
                    return t('create_version_dialog.errors.bad_response');
                case 'config':
                    return t('create_version_dialog.errors.config');
            }
        },
        [t]
    );

    const handleSubmit = useCallback(
        async (event: React.FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            setApiError(null);

            const outcome = await submit({ name, description });
            switch (outcome.status) {
                case 'busy':
                    return;
                case 'invalid_form':
                    setFieldErrors(outcome.errors);
                    return;
                case 'failed':
                    setFieldErrors({});
                    setApiError(outcome.error);
                    return;
                case 'created':
                    toast({
                        title: t('create_version_dialog.success_title'),
                        // Texte brut : le nom vient du serveur, jamais de HTML.
                        description: `${t(
                            'create_version_dialog.success_description',
                            { numero: outcome.version.numero }
                        )} ${outcome.version.nom}`,
                    });
                    closeCreateVersionDialog();
                    return;
            }
        },
        [closeCreateVersionDialog, description, name, submit, t, toast]
    );

    // Pas de fermeture pendant l'envoi : on ne perd pas la réponse du serveur.
    const handleOpenChange = useCallback(
        (nextOpen: boolean) => {
            if (!nextOpen && !isPending) {
                closeCreateVersionDialog();
            }
        },
        [closeCreateVersionDialog, isPending]
    );

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="flex flex-col">
                <form onSubmit={handleSubmit} noValidate>
                    <DialogHeader>
                        <DialogTitle>
                            {t('create_version_dialog.title')}
                        </DialogTitle>
                        <DialogDescription>
                            {t('create_version_dialog.description')}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-4 py-4">
                        <p className="text-sm text-muted-foreground">
                            {t('create_version_dialog.local_changes_warning')}
                        </p>

                        <div className="grid gap-2">
                            <Label htmlFor={nameId}>
                                {t('create_version_dialog.name_label')}
                            </Label>
                            <Input
                                id={nameId}
                                value={name}
                                onChange={(event) =>
                                    setName(event.target.value)
                                }
                                placeholder={t(
                                    'create_version_dialog.name_placeholder'
                                )}
                                maxLength={VERSION_NAME_MAX_LENGTH}
                                autoComplete="off"
                                autoFocus
                                disabled={isPending}
                                aria-invalid={fieldErrors.name !== undefined}
                                aria-describedby={
                                    fieldErrors.name ? nameErrorId : undefined
                                }
                            />
                            {fieldErrors.name ? (
                                <p
                                    id={nameErrorId}
                                    role="alert"
                                    className="text-sm text-destructive"
                                >
                                    {fieldErrorText(
                                        fieldErrors.name,
                                        VERSION_NAME_MAX_LENGTH
                                    )}
                                </p>
                            ) : null}
                            <p className="text-right text-xs text-muted-foreground">
                                {countCharacters(name)}/
                                {VERSION_NAME_MAX_LENGTH}
                            </p>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor={descriptionId}>
                                {t('create_version_dialog.description_label')}
                            </Label>
                            <Textarea
                                id={descriptionId}
                                value={description}
                                onChange={(event) =>
                                    setDescription(event.target.value)
                                }
                                placeholder={t(
                                    'create_version_dialog.description_placeholder'
                                )}
                                maxLength={VERSION_DESCRIPTION_MAX_LENGTH}
                                rows={4}
                                disabled={isPending}
                                aria-invalid={
                                    fieldErrors.description !== undefined
                                }
                                aria-describedby={
                                    fieldErrors.description
                                        ? descriptionErrorId
                                        : undefined
                                }
                            />
                            {fieldErrors.description ? (
                                <p
                                    id={descriptionErrorId}
                                    role="alert"
                                    className="text-sm text-destructive"
                                >
                                    {fieldErrorText(
                                        fieldErrors.description,
                                        VERSION_DESCRIPTION_MAX_LENGTH
                                    )}
                                </p>
                            ) : null}
                            <p className="text-right text-xs text-muted-foreground">
                                {countCharacters(description)}/
                                {VERSION_DESCRIPTION_MAX_LENGTH}
                            </p>
                        </div>

                        {apiError ? (
                            <div
                                role="alert"
                                className="grid gap-1 text-sm text-destructive"
                            >
                                <p>{apiErrorText(apiError)}</p>
                                {/* Message du serveur : affiché comme du texte, nettoyé en amont. */}
                                {apiError.kind === 'invalid' &&
                                apiError.detail ? (
                                    <p>{apiError.detail}</p>
                                ) : null}
                                {apiError.outcomeUncertain ? (
                                    <p>
                                        {t(
                                            'create_version_dialog.uncertain_outcome'
                                        )}
                                    </p>
                                ) : null}
                            </div>
                        ) : null}
                    </div>

                    <DialogFooter className="flex gap-1 md:justify-between">
                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={isPending}
                            >
                                {t('create_version_dialog.cancel')}
                            </Button>
                        </DialogClose>
                        <Button type="submit" disabled={isPending}>
                            {isPending
                                ? t('create_version_dialog.creating')
                                : t('create_version_dialog.create')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};
