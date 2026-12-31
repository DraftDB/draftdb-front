import React from 'react';
import type { ServerAlert } from '@/lib/api/version-http';

/** Alertes du serveur, en texte brut. */
export const AlertList: React.FC<{ alerts: ServerAlert[] }> = ({ alerts }) => (
    <ul
        // Liste défilante : atteignable au clavier.
        tabIndex={0}
        className="grid max-h-40 list-disc gap-1 overflow-y-auto rounded-sm pl-5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
        {alerts.map(({ code, message, elementId }, index) => (
            <li
                key={`${code}-${elementId ?? ''}-${index}`}
                className="break-words"
            >
                {message}
            </li>
        ))}
    </ul>
);
