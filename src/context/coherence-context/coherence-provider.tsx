import React from 'react';
import { useCoherenceState } from '@/hooks/use-coherence';
import { coherenceContext } from './coherence-context';

/** À monter sous ChartDBProvider : la vérification lit le diagramme courant. */
export const CoherenceProvider: React.FC<React.PropsWithChildren> = ({
    children,
}) => {
    const coherence = useCoherenceState();
    return (
        <coherenceContext.Provider value={coherence}>
            {children}
        </coherenceContext.Provider>
    );
};
