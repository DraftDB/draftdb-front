import type { ZodType, ZodTypeDef } from 'zod';

/** Code d'erreur par champ, traduit par le formulaire. */
export type FieldErrors<Values> = Partial<Record<keyof Values, string>>;

/** Première erreur de chaque champ ; objet vide si la saisie est valide. */
export const getFieldErrors = <Values>(
    schema: ZodType<unknown, ZodTypeDef, Values>,
    values: Values
): FieldErrors<Values> => {
    const result = schema.safeParse(values);
    const errors: FieldErrors<Values> = {};
    if (!result.success) {
        for (const issue of result.error.issues) {
            const field = issue.path[0] as keyof Values;
            errors[field] ??= issue.message;
        }
    }
    return errors;
};
