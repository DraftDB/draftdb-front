import latin from '@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2?url';
import latinEtendu from '@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-ext-wght-normal.woff2?url';

const FICHIERS = [
    { url: latin, plage: 'U+0000-00FF, U+0131, U+0152-0153, U+2000-206F' },
    { url: latinEtendu, plage: 'U+0100-0130, U+0132-0151, U+0154-02BA' },
];

const enDonnees = async (url: string): Promise<string> => {
    const reponse = await fetch(url);
    if (!reponse.ok) {
        throw new Error(`Police introuvable (${reponse.status})`);
    }
    const blob = await reponse.blob();
    return new Promise((resolve, reject) => {
        const lecteur = new FileReader();
        lecteur.onload = () => resolve(lecteur.result as string);
        lecteur.onerror = () => reject(lecteur.error);
        lecteur.readAsDataURL(blob);
    });
};

/**
 * Police de l'interface, à embarquer dans l'image exportée. Sans elle, une
 * police de secours plus large est utilisée et les noms sont coupés.
 * Si elle ne peut pas être lue, l'export se fait quand même, sans elle.
 */
export const policePourExport = async (): Promise<string | undefined> => {
    try {
        const regles = await Promise.all(
            FICHIERS.map(
                async ({ url, plage }) =>
                    `@font-face{font-family:'Hanken Grotesk Variable';font-weight:100 900;src:url(${await enDonnees(url)}) format('woff2');unicode-range:${plage}}`
            )
        );
        return regles.join('\n');
    } catch (error) {
        console.warn("Police non embarquée dans l'image exportée", error);
        return undefined;
    }
};
