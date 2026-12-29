/**
 * Adresse de retour après la connexion (`/connexion?retour=…`). Elle vient de
 * l'URL, donc de n'importe quel lien : seul un chemin interne est accepté.
 */
const PAGES_PUBLIQUES = ['/connexion', '/inscription'];
// Origine fictive : sert seulement à vérifier que l'adresse n'en change pas.
const ORIGINE = 'http://interne.invalid';

const hasForbiddenCharacter = (value: string): boolean =>
    Array.from(value).some((character) => {
        const code = character.charCodeAt(0);
        return (
            code <= 0x1f || (code >= 0x7f && code <= 0x9f) || character === '\\'
        );
    });

/** Chemin interne utilisable, ou `null` si l'adresse est absente ou refusée. */
export const validerRetour = (
    retour: string | null | undefined
): string | null => {
    if (
        !retour ||
        !retour.startsWith('/') ||
        retour.startsWith('//') ||
        hasForbiddenCharacter(retour)
    ) {
        return null;
    }
    let url: URL;
    let chemin: string;
    try {
        url = new URL(retour, ORIGINE);
        // Le routeur décode le chemin : on contrôle ce qu'il verra.
        chemin = decodeURIComponent(url.pathname);
    } catch {
        return null;
    }
    if (
        url.origin !== ORIGINE ||
        // « /.//site » devient « //site » une fois normalisé.
        url.pathname.startsWith('//') ||
        chemin.startsWith('//') ||
        hasForbiddenCharacter(chemin)
    ) {
        return null;
    }
    const page = chemin.replace(/\/+$/, '').toLowerCase();
    if (PAGES_PUBLIQUES.includes(page)) {
        return null;
    }
    return `${url.pathname}${url.search}${url.hash}`;
};

/** `/connexion`, avec la page demandée en paramètre si elle est utile. */
export const lienVersConnexion = (retour?: string | null): string => {
    const valide = validerRetour(retour);
    return valide && valide !== '/'
        ? `/connexion?retour=${encodeURIComponent(valide)}`
        : '/connexion';
};
