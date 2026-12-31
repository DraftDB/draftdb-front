import React, { useId, useRef, useSyncExternalStore } from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button/button';
import { Textarea } from '@/components/textarea/textarea';
import { useDiscussions } from '@/hooks/use-discussions';
import { LONGUEUR_MAX_MESSAGE, longueurMessage } from '@/lib/domain/discussion';
import { cn } from '@/lib/utils';

export interface FormulaireMessageProps {
    /** Clé de la saisie, gardée par la séance de discussions. */
    cle: string;
    libelle: string;
    placeholder: string;
    libelleEnvoi: string;
    onEnvoyer: () => Promise<void>;
    onAnnuler?: () => void;
    autoFocus?: boolean;
    /** On peut envoyer sans texte. */
    facultatif?: boolean;
    /** Pourquoi l'envoi est impossible ; la saisie reste lisible. */
    empechement?: string;
}

/** Au-delà, le nombre de caractères est affiché. */
const SEUIL_COMPTEUR = LONGUEUR_MAX_MESSAGE - 200;

export const FormulaireMessage: React.FC<FormulaireMessageProps> = ({
    cle,
    libelle,
    placeholder,
    libelleEnvoi,
    onEnvoyer,
    onAnnuler,
    autoFocus,
    facultatif,
    empechement,
}) => {
    const { t } = useTranslation();
    const id = useId();
    const { brouillons, brouillon, ecrire } = useDiscussions();
    const saisie = useSyncExternalStore(brouillons.abonner, () =>
        brouillon(cle)
    );
    const formRef = useRef<HTMLFormElement>(null);
    const texteRef = useRef<HTMLTextAreaElement>(null);

    const texte = saisie?.texte ?? '';
    const envoi = saisie?.envoi ?? false;
    const erreur = saisie?.erreur ?? null;
    const longueur = longueurMessage(texte);
    const tropLong = longueur > LONGUEUR_MAX_MESSAGE;
    const pret =
        !envoi && !empechement && !tropLong && (longueur > 0 || !!facultatif);

    const envoyer = async () => {
        if (!pret) {
            return;
        }
        await onEnvoyer();
        // Le bouton désactivé a perdu le focus ; ailleurs, on ne le reprend pas.
        const actif = document.activeElement;
        if (actif === document.body || formRef.current?.contains(actif)) {
            texteRef.current?.focus();
        }
    };

    return (
        <form
            ref={formRef}
            className="flex flex-col gap-2"
            data-testid="discussion-form"
            onSubmit={(event) => {
                event.preventDefault();
                void envoyer();
            }}
        >
            <label htmlFor={id} className="text-xs font-medium">
                {libelle}
            </label>
            <Textarea
                ref={texteRef}
                id={id}
                value={texte}
                placeholder={placeholder}
                autoFocus={autoFocus}
                readOnly={envoi}
                aria-invalid={tropLong || undefined}
                aria-describedby={`${id}-aide`}
                className="max-h-60 min-h-20 select-text resize-y"
                onChange={(event) => ecrire(cle, event.target.value)}
                onKeyDown={(event) => {
                    if (
                        event.key === 'Enter' &&
                        (event.ctrlKey || event.metaKey)
                    ) {
                        event.preventDefault();
                        void envoyer();
                    }
                }}
            />
            <p
                id={`${id}-aide`}
                className={cn(
                    'text-xs text-muted-foreground',
                    tropLong && 'text-destructive'
                )}
            >
                {longueur > SEUIL_COMPTEUR
                    ? t('discussions_panel.form.counter', {
                          n: longueur,
                          max: LONGUEUR_MAX_MESSAGE,
                      })
                    : t('discussions_panel.form.hint')}
            </p>
            {empechement ? (
                <p
                    className="text-xs text-muted-foreground"
                    data-testid="discussion-form-blocked"
                >
                    {empechement}
                </p>
            ) : null}
            {erreur ? (
                <div
                    role="alert"
                    className="text-xs text-destructive"
                    data-testid="discussion-form-error"
                >
                    <p>{t('discussions_panel.errors.send_title')}</p>
                    <p>{t(erreur)}</p>
                </div>
            ) : null}
            <div className="flex flex-wrap justify-end gap-2">
                {onAnnuler ? (
                    <Button
                        type="button"
                        variant="ghost"
                        className="h-8 px-3 text-xs"
                        disabled={envoi}
                        onClick={onAnnuler}
                    >
                        {t('discussions_panel.form.cancel')}
                    </Button>
                ) : null}
                <Button
                    type="submit"
                    className="h-8 gap-1 px-3 text-xs"
                    disabled={!pret}
                >
                    {envoi ? <Loader2 className="size-4 animate-spin" /> : null}
                    {envoi ? t('discussions_panel.form.sending') : libelleEnvoi}
                </Button>
            </div>
        </form>
    );
};
