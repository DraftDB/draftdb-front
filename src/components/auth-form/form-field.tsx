import React from 'react';
import { Input } from '@/components/input/input';
import { Label } from '@/components/label/label';

export interface FormFieldProps extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    'onChange'
> {
    id: string;
    label: string;
    hint?: string;
    /** Message déjà traduit ; le champ est alors marqué invalide. */
    error?: string;
    onValueChange: (value: string) => void;
}

/** Champ de formulaire : libellé, saisie, aide et erreur reliés entre eux. */
export const FormField = React.forwardRef<HTMLInputElement, FormFieldProps>(
    ({ id, label, hint, error, onValueChange, ...props }, ref) => {
        const describedBy = [
            hint ? `${id}-hint` : '',
            error ? `${id}-error` : '',
        ]
            .filter(Boolean)
            .join(' ');
        return (
            <div className="grid gap-2">
                <Label htmlFor={id}>{label}</Label>
                <Input
                    ref={ref}
                    id={id}
                    aria-invalid={error !== undefined}
                    aria-describedby={describedBy || undefined}
                    onChange={(e) => onValueChange(e.target.value)}
                    {...props}
                />
                {hint ? (
                    <p
                        id={`${id}-hint`}
                        className="text-sm text-muted-foreground"
                    >
                        {hint}
                    </p>
                ) : null}
                {error ? (
                    <p
                        id={`${id}-error`}
                        role="alert"
                        className="text-sm text-destructive"
                    >
                        {error}
                    </p>
                ) : null}
            </div>
        );
    }
);
FormField.displayName = 'FormField';
