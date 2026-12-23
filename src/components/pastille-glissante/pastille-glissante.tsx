import React, { useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface PastilleGlissanteProps {
    /** `li` quand le conteneur est une liste. */
    as?: 'span' | 'li';
    className?: string;
}

interface Place {
    top: number;
    right: number;
    bottom: number;
    left: number;
    /** « avant » : vers le bas ou la droite. */
    sens: 'avant' | 'apres';
}

const ACTIF = '[data-active="true"], [data-state="active"]';

/**
 * Fond de l'élément choisi, qui glisse de l'un à l'autre.
 * À poser dans le conteneur (en position relative) des éléments : il suit
 * celui qui porte `data-active="true"` ou `data-state="active"`.
 */
export const PastilleGlissante: React.FC<PastilleGlissanteProps> = ({
    as: Balise = 'span',
    className,
}) => {
    const ref = useRef<HTMLElement | null>(null);
    const [place, setPlace] = useState<Place | null>(null);

    useLayoutEffect(() => {
        const conteneur = ref.current?.parentElement;
        if (!conteneur) return;

        const mesurer = () => {
            const actif = conteneur.querySelector<HTMLElement>(ACTIF);
            if (!actif) {
                setPlace(null);
                return;
            }
            // Les bordures ne comptent pas : on se place dans leur intérieur.
            const c = conteneur.getBoundingClientRect();
            const a = actif.getBoundingClientRect();
            // Une fenêtre qui s'ouvre est réduite par sa transition.
            const echelle = c.width / conteneur.offsetWidth || 1;
            const top = (a.top - c.top) / echelle - conteneur.clientTop;
            const left = (a.left - c.left) / echelle - conteneur.clientLeft;
            const right =
                conteneur.clientWidth - left - (a.width / echelle || 0);
            const bottom =
                conteneur.clientHeight - top - (a.height / echelle || 0);

            setPlace((avant) => {
                if (
                    avant &&
                    Math.abs(avant.top - top) < 0.5 &&
                    Math.abs(avant.left - left) < 0.5 &&
                    Math.abs(avant.right - right) < 0.5 &&
                    Math.abs(avant.bottom - bottom) < 0.5
                ) {
                    return avant;
                }
                const recule =
                    !!avant && (top < avant.top - 1 || left < avant.left - 1);
                return {
                    top,
                    right,
                    bottom,
                    left,
                    sens: recule ? 'apres' : 'avant',
                };
            });
        };

        mesurer();
        // La taille change avec la langue et le type de base de données.
        const taille = new ResizeObserver(mesurer);
        taille.observe(conteneur);
        const choix = new MutationObserver(mesurer);
        choix.observe(conteneur, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['data-active', 'data-state'],
        });
        return () => {
            taille.disconnect();
            choix.disconnect();
        };
    }, []);

    return (
        <Balise
            ref={(element: HTMLElement | null) => {
                ref.current = element;
            }}
            aria-hidden="true"
            role="presentation"
            data-sens={place?.sens}
            hidden={!place}
            className={cn(
                'glisse absolute -z-10 rounded-xl bg-card shadow-table',
                className
            )}
            style={
                place
                    ? {
                          top: place.top,
                          right: place.right,
                          bottom: place.bottom,
                          left: place.left,
                      }
                    : undefined
            }
        />
    );
};
