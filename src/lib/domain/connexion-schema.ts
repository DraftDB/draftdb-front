import { z } from 'zod';
import { getFieldErrors } from './field-errors';
import type { FieldErrors } from './field-errors';
import {
    LOGIN_MAX_LENGTH,
    MOT_DE_PASSE_MAX_LENGTH,
    MOT_DE_PASSE_MIN_LENGTH,
} from './inscription-schema';

/**
 * Saisie de la connexion (CU 0.2) et du changement de mot de passe (CU 0.3).
 * Un mot de passe existant n'est contrôlé que sur les bornes de la route :
 * s'il est faux, c'est au serveur de le dire.
 */
const motDePasseExistant = z
    .string()
    .min(1, 'required')
    .max(MOT_DE_PASSE_MAX_LENGTH, 'too_long');

const connexionSchema = z.object({
    login: z
        .string()
        .trim()
        .min(1, 'required')
        .max(LOGIN_MAX_LENGTH, 'too_long'),
    mot_de_passe: motDePasseExistant,
});

export type ConnexionFormValues = z.input<typeof connexionSchema>;

export const getConnexionErrors = (
    values: ConnexionFormValues
): FieldErrors<ConnexionFormValues> => getFieldErrors(connexionSchema, values);

const motDePasseSchema = z
    .object({
        mot_de_passe_actuel: motDePasseExistant,
        nouveau_mot_de_passe: z
            .string()
            .min(1, 'required')
            .min(MOT_DE_PASSE_MIN_LENGTH, 'too_short')
            .max(MOT_DE_PASSE_MAX_LENGTH, 'too_long'),
        // Contrôlée par le front seulement, jamais envoyée.
        confirmation_mot_de_passe: z.string().min(1, 'required'),
    })
    .refine((v) => v.nouveau_mot_de_passe !== v.mot_de_passe_actuel, {
        path: ['nouveau_mot_de_passe'],
        message: 'same',
    })
    .refine((v) => v.nouveau_mot_de_passe === v.confirmation_mot_de_passe, {
        path: ['confirmation_mot_de_passe'],
        message: 'mismatch',
    });

export type MotDePasseFormValues = z.infer<typeof motDePasseSchema>;

export const getMotDePasseErrors = (
    values: MotDePasseFormValues
): FieldErrors<MotDePasseFormValues> =>
    getFieldErrors(motDePasseSchema, values);
