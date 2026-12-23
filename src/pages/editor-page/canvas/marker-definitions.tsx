import React from 'react';
import { cn } from '@/lib/utils';
import type { Cardinality } from '@/lib/domain/db-relationship';
import { useLocalConfig } from '@/hooks/use-local-config';
import { getCardinalityMarkerId } from './canvas-utils';

export const MarkerDefinitions: React.FC = () => {
    const { showCardinality } = useLocalConfig();
    const cardinalityOptions: Record<Cardinality, string> = {
        one: '1',
        many: 'N',
    };

    const sideOptions: ('left' | 'right')[] = ['left', 'right'];
    const selectionOptions: boolean[] = [true, false];

    if (!showCardinality) {
        return null;
    }

    return (
        <svg className="marker-definitions absolute left-0 top-0 z-0 size-0">
            <defs>
                {Object.entries(cardinalityOptions).map(([cardinality, text]) =>
                    sideOptions.map((side) =>
                        selectionOptions.map((selected) => (
                            <marker
                                key={getCardinalityMarkerId({
                                    cardinality: cardinality as Cardinality,
                                    selected,
                                    side,
                                })}
                                id={getCardinalityMarkerId({
                                    cardinality: cardinality as Cardinality,
                                    selected,
                                    side,
                                })}
                                viewBox="0 0 16 16"
                                markerWidth="16"
                                markerHeight="16"
                                refX={side === 'left' ? '15' : '1'}
                                refY="8"
                            >
                                <rect
                                    x="3"
                                    y="3"
                                    width="10"
                                    height="10"
                                    rx="3"
                                    className={cn([
                                        selected
                                            ? 'fill-marque'
                                            : 'fill-slate-500 dark:fill-slate-400',
                                        'stroke-papier',
                                        'stroke-[0.5]',
                                    ])}
                                />
                                <text
                                    x="7.9"
                                    y="8.4"
                                    fontSize="6"
                                    fontWeight="600"
                                    textAnchor="middle"
                                    dominantBaseline="middle"
                                    className="fill-marque-texte"
                                >
                                    {text}
                                </text>
                            </marker>
                        ))
                    )
                )}
            </defs>
        </svg>
    );
};
