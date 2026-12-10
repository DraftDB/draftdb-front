/**
 * Libellé d'une version dans l'historique (CU 3.2).
 *
 * Une version nommée est présentée par son nom. Une version automatique n'a
 * pas de nom : l'éditeur la présente par sa date (dossier, § 4.6.10).
 */
export type VersionNature = 'NOMMEE' | 'AUTOMATIQUE';

export interface VersionLabelInput {
    nature: VersionNature;
    nom: string | null;
    numero: number | null;
    dateCreation: string | null;
}

export type VersionLabel =
    | { kind: 'named'; name: string }
    | { kind: 'numbered'; numero: number }
    | { kind: 'automatic'; date: Date | null };

function toDate(value: string | null): Date | null {
    if (value === null) {
        return null;
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function describeVersion(version: VersionLabelInput): VersionLabel {
    if (version.nature === 'NOMMEE') {
        if (version.nom !== null && version.nom !== '') {
            return { kind: 'named', name: version.nom };
        }
        // Un nom manquant ne doit pas rendre la version introuvable.
        if (version.numero !== null) {
            return { kind: 'numbered', numero: version.numero };
        }
    }
    return { kind: 'automatic', date: toDate(version.dateCreation) };
}

/** Date lisible dans la langue de l'interface ; ne lève jamais d'exception. */
export function formatVersionDate(date: Date, locale?: string): string {
    try {
        return new Intl.DateTimeFormat(locale, {
            dateStyle: 'medium',
            timeStyle: 'short',
        }).format(date);
    } catch {
        // Langue inconnue du navigateur.
        return date.toISOString();
    }
}
