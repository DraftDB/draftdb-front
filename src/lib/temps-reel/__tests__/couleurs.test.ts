import { expect, it } from 'vitest';
import { couleurDe } from '../couleurs';

const luminance = (couleur: string) => {
    const [r, v, b] = [1, 3, 5].map((i) => {
        const c = parseInt(couleur.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * v + 0.0722 * b;
};

it('stable, variée, et lisible avec un texte blanc', () => {
    const couleurs = new Set(
        Array.from({ length: 200 }, (_, i) => couleurDe(`personne-${i}`))
    );
    expect(couleurDe('u1')).toBe(couleurDe('u1'));
    expect(couleurs.size).toBe(8);
    for (const couleur of couleurs) {
        expect(1.05 / (luminance(couleur) + 0.05)).toBeGreaterThan(4.5);
    }
});
