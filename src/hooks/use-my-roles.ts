import { useAuth } from '@/hooks/use-auth';
import { useChartDB } from '@/hooks/use-chartdb';
import { useParticipants } from '@/hooks/use-participants';
import { useTempsReel } from '@/hooks/use-temps-reel';

export type MyRoles =
    | { status: 'loading' }
    | {
          status: 'known';
          isManager: boolean;
          isDesigner: boolean;
          isReviewer: boolean;
      }
    /** Liste illisible : c'est le serveur qui acceptera ou refusera. */
    | { status: 'unknown' };

/**
 * Rôles du compte connecté sur le projet ouvert. Le canal temps réel les tient à
 * jour ; sans lui, la liste des participants est lue, si `active`.
 */
export function useMyRoles(active: boolean): MyRoles {
    const { compte } = useAuth();
    const { diagramId } = useChartDB();
    const { personnes, versionParticipants } = useTempsReel();
    const online = personnes.find(({ id }) => id === compte?.id);
    const { etat } = useParticipants(
        diagramId,
        active && online === undefined,
        versionParticipants
    );
    const me =
        online ??
        (etat.statut === 'pret'
            ? etat.participants.find(({ id }) => id === compte?.id)
            : undefined);
    if (me) {
        return {
            status: 'known',
            isManager: me.estResponsable,
            isDesigner: me.estConcepteur,
            isReviewer: me.estRelecteur,
        };
    }
    return { status: etat.statut === 'chargement' ? 'loading' : 'unknown' };
}
