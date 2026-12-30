import React from 'react';
import {
    collaborationContext,
    collaborationNeutre,
} from './collaboration-context';

/** Un schéma montré à part (version figée) : ni envoi, ni curseur des autres. */
export const HorsCollaboration: React.FC<React.PropsWithChildren> = ({
    children,
}) => (
    <collaborationContext.Provider value={collaborationNeutre}>
        {children}
    </collaborationContext.Provider>
);
