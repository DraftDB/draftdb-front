import type { FitViewOptions } from '@xyflow/react';

/**
 * Marges du cadrage. Un aperçu en lecture seule est petit : on y réserve la
 * hauteur de la barre d'outils pour qu'elle ne couvre aucune table.
 */
export const margesCadrage = (readonly?: boolean): FitViewOptions['padding'] =>
    readonly ? { x: 0.05, top: 0.05, bottom: '80px' } : 0.1;
