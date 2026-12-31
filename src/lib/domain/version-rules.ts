/**
 * Règles du formulaire « Créer une version nommée » (CU 3.1, RG-18).
 *
 * Ces contrôles servent à guider l'utilisateur. Le serveur fait foi (P2) : il
 * revalide tout et reste la seule source de vérité (unicité du nom, rôle).
 *
 * Les longueurs maximales ne figurent pas dans le dossier : elles sont
 * alignées sur celles d'un projet (100 et 500 caractères). À confirmer avec
 * le back, puis à modifier ici uniquement.
 */
export const VERSION_NAME_MAX_LENGTH = 100;
export const VERSION_DESCRIPTION_MAX_LENGTH = 500;
/**
 * RG-18 : la description d'une version nommée est obligatoire. Le formulaire
 * « Nouveau » d'un projet, lui, la laisse facultative : passer cette
 * constante à `false` pour l'aligner sur lui.
 */
export const VERSION_DESCRIPTION_REQUIRED = true;

export type VersionFieldError = 'required' | 'too_long' | 'invalid_characters';

export interface VersionFormInput {
    name: string;
    description: string;
}

export interface VersionFormErrors {
    name?: VersionFieldError;
    description?: VersionFieldError;
}

/** Corps envoyé au serveur, avec les noms de champs du back. */
export interface VersionFormOptions {
    descriptionRequired?: boolean;
}

export interface VersionPayload {
    nom: string;
    description: string;
}

export type VersionFormResult =
    | { ok: true; value: VersionPayload }
    | { ok: false; errors: VersionFormErrors };

/**
 * Indique si un point de code ne doit jamais apparaître dans un texte saisi
 * ou reçu : caractères de contrôle (dont NUL, que la base refuse), séparateurs
 * de ligne Unicode, marques bidirectionnelles (texte qui se lit à l'envers),
 * espaces de largeur nulle (noms qui se ressemblent sans être identiques),
 * BOM et demi-codets isolés.
 *
 * Les tabulations et sauts de ligne peuvent être autorisés (description).
 * Le test se fait par valeurs numériques, sans expression régulière, pour ne
 * pas déclencher la règle ESLint `no-control-regex`.
 */
export function isForbiddenCodePoint(
    codePoint: number,
    allowWhitespaceControls = false
): boolean {
    if (
        allowWhitespaceControls &&
        (codePoint === 0x09 || codePoint === 0x0a || codePoint === 0x0d)
    ) {
        return false;
    }
    if (codePoint <= 0x1f || (codePoint >= 0x7f && codePoint <= 0x9f)) {
        return true;
    }
    if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
        return true;
    }
    return (
        codePoint === 0x2028 ||
        codePoint === 0x2029 ||
        codePoint === 0x061c ||
        codePoint === 0x200b ||
        codePoint === 0x200e ||
        codePoint === 0x200f ||
        (codePoint >= 0x202a && codePoint <= 0x202e) ||
        codePoint === 0x2060 ||
        (codePoint >= 0x2066 && codePoint <= 0x2069) ||
        codePoint === 0xfeff
    );
}

/** Nombre de caractères tels que le back les compte (points de code). */
export function countCharacters(value: string): number {
    return Array.from(value).length;
}

function hasForbiddenCharacters(
    value: string,
    allowWhitespaceControls: boolean
): boolean {
    for (const character of value) {
        const codePoint = character.codePointAt(0);
        if (
            codePoint !== undefined &&
            isForbiddenCodePoint(codePoint, allowWhitespaceControls)
        ) {
            return true;
        }
    }
    return false;
}

function checkField(
    rawValue: string,
    maxLength: number,
    allowWhitespaceControls: boolean,
    required: boolean
): { value: string; error?: VersionFieldError } {
    // NFC : une même chaîne ne doit pas avoir deux écritures différentes.
    const value = String(rawValue ?? '')
        .normalize('NFC')
        .trim();
    if (value === '') {
        return required ? { value, error: 'required' } : { value };
    }
    if (countCharacters(value) > maxLength) {
        return { value, error: 'too_long' };
    }
    if (hasForbiddenCharacters(value, allowWhitespaceControls)) {
        return { value, error: 'invalid_characters' };
    }
    return { value };
}

/**
 * Valide et nettoie le formulaire. Le nom est obligatoire ; la description
 * l'est aussi par défaut (RG-18). Le nom tient sur une seule ligne ; la
 * description peut contenir des retours à la ligne.
 */
export function validateVersionForm(
    input: VersionFormInput,
    options: VersionFormOptions = {}
): VersionFormResult {
    const descriptionRequired =
        options.descriptionRequired ?? VERSION_DESCRIPTION_REQUIRED;
    const name = checkField(input.name, VERSION_NAME_MAX_LENGTH, false, true);
    const description = checkField(
        input.description,
        VERSION_DESCRIPTION_MAX_LENGTH,
        true,
        descriptionRequired
    );

    const errors: VersionFormErrors = {};
    if (name.error) {
        errors.name = name.error;
    }
    if (description.error) {
        errors.description = description.error;
    }
    if (errors.name || errors.description) {
        return { ok: false, errors };
    }
    return {
        ok: true,
        value: { nom: name.value, description: description.value },
    };
}

/** Motif d'une décision (CU 3.5) : obligatoire pour un refus (RG-20). */
export const DECISION_REASON_MAX_LENGTH = 1000;

export function validateDecisionReason(
    reason: string,
    { required }: { required: boolean }
): { value: string; error?: VersionFieldError } {
    return checkField(reason, DECISION_REASON_MAX_LENGTH, true, required);
}
