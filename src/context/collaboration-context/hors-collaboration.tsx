import React from 'react';
import {
    discussionsContext,
    discussionsNeutres,
} from '../discussions-context/discussions-context';
import {
    collaborationContext,
    collaborationNeutre,
} from './collaboration-context';

/**
 * Un schéma montré à part (version figée) : ni envoi, ni curseur des autres, ni
 * discussions du schéma courant.
 */
export const HorsCollaboration: React.FC<React.PropsWithChildren> = ({
    children,
}) => (
    <collaborationContext.Provider value={collaborationNeutre}>
        <discussionsContext.Provider value={discussionsNeutres}>
            {children}
        </discussionsContext.Provider>
    </collaborationContext.Provider>
);
