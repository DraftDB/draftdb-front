import type { FitViewOptions } from '@xyflow/react';

/**
 * Marges du cadrage. Un aperçu en lecture seule est petit : on y réserve la
 * hauteur de la barre d'outils pour qu'elle ne couvre aucune table.
 */
export const margesCadrage = (readonly?: boolean): FitViewOptions['padding'] =>
    readonly ? { x: 0.05, top: 0.05, bottom: '80px' } : 0.1;

/**
 * Largeurs du canevas (et non de la fenêtre : le panneau latéral s'élargit)
 * sous lesquelles la mini-carte toucherait la barre d'outils, puis sous
 * laquelle la barre d'outils elle-même ne tiendrait plus.
 */
export const LARGEUR_MINI_MAP = 660;
export const LARGEUR_BARRE = 420;
