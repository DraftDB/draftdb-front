import { z } from 'zod';
import { getFieldErrors } from './field-errors';
import type { FieldErrors } from './field-errors';

/**
 * Règles de saisie du formulaire « Créer un compte » (CU 0.1, RG-01 et RG-02).
 * Seule source de ces règles côté front ; le serveur fait foi (422).
 *
 * Les messages sont des codes, traduits par le formulaire.
 */
export const LOGIN_MAX_LENGTH = 50;
export const MOT_DE_PASSE_MIN_LENGTH = 12;
export const MOT_DE_PASSE_MAX_LENGTH = 128;

export const inscriptionSchema = z
    .object({
        login: z
            .string()
            .trim()
            .min(1, 'required')
            .max(LOGIN_MAX_LENGTH, 'too_long'),
        // Jamais modifié : les espaces font partie du mot de passe.
        mot_de_passe: z
            .string()
            .min(1, 'required')
            .min(MOT_DE_PASSE_MIN_LENGTH, 'too_short')
            .max(MOT_DE_PASSE_MAX_LENGTH, 'too_long'),
        // Contrôlée par le front seulement, jamais envoyée.
        confirmation_mot_de_passe: z.string().min(1, 'required'),
    })
    .refine((v) => v.mot_de_passe === v.confirmation_mot_de_passe, {
        path: ['confirmation_mot_de_passe'],
        message: 'mismatch',
    });

export type InscriptionFormValues = z.infer<typeof inscriptionSchema>;

export type InscriptionField = keyof InscriptionFormValues;

export type InscriptionFieldErrors = FieldErrors<InscriptionFormValues>;

export const getInscriptionErrors = (
    values: InscriptionFormValues
): InscriptionFieldErrors => getFieldErrors(inscriptionSchema, values);
