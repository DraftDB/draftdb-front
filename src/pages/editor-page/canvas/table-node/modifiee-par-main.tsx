import React, { useCallback, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { useChartDB } from '@/hooks/use-chartdb';
import { useCollaboration } from '@/hooks/use-collaboration';
import { useTempsReel } from '@/hooks/use-temps-reel';
import { couleurDe } from '@/lib/temps-reel/couleurs';

/** Table modifiée par la personne qui a la main, tant qu'elle l'a. */
export const ModifieeParMain: React.FC<{ idTable: string }> = ({ idTable }) => {
    const { t } = useTranslation();
    const { modifiees } = useCollaboration();
    const modifiee = useSyncExternalStore(
        modifiees.abonner,
        useCallback(() => modifiees.lire().has(idTable), [modifiees, idTable])
    );
    const detenteur = useTempsReel().main?.detenteur;
    const { schemaEnPause } = useChartDB();

    if (schemaEnPause || !modifiee || !detenteur) {
        return null;
    }
    const couleur = couleurDe(detenteur.id);
    return (
        <div
            data-hors-export
            className="pointer-events-none absolute -inset-1 rounded-lg"
            style={{
                boxShadow: `0 0 0 3px ${couleur}59, 0 0 16px ${couleur}80`,
            }}
        >
            {/* En bas : le haut montre qui a sélectionné la table. */}
            <span
                className="absolute left-2 top-full mt-1 max-w-[90%] truncate rounded-full px-2 py-0.5 text-xs font-medium text-white"
                style={{ backgroundColor: couleur }}
            >
                {t('prise_de_main.modifiee_par', { login: detenteur.login })}
            </span>
        </div>
    );
};
