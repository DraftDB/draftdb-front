/** Assez foncées pour un texte blanc, sur fond clair comme sombre. */
const COULEURS = [
    '#b42318',
    '#b54708',
    '#067647',
    '#0e7090',
    '#175cd3',
    '#5925dc',
    '#c11574',
    '#475467',
];

/** Toujours la même pour une personne, chez tout le monde. */
export const couleurDe = (idUtilisateur: string): string => {
    let somme = 0;
    for (const caractere of idUtilisateur) {
        somme = (somme * 31 + caractere.charCodeAt(0)) % 1_000_003;
    }
    return COULEURS[somme % COULEURS.length];
};
