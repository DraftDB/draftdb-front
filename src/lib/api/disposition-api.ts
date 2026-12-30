import type {
    Changement,
    DispositionEnregistree,
} from '@/lib/temps-reel/dispositions';
import { apiRequest } from './http-client';

interface PatchDispositionResponse {
    numero_sequence: number;
    tables: DispositionEnregistree['tables'];
}

/**
 * PATCH /api/projets/{id}/disposition (contrat § 3.17) : position, largeur et
 * couleur, au relâchement de la souris. Un geste est une seule opération.
 */
export const patchDisposition = async (
    projetId: string,
    tables: Changement[]
): Promise<DispositionEnregistree> => {
    const reponse = await apiRequest<PatchDispositionResponse>(
        `/api/projets/${encodeURIComponent(projetId)}/disposition`,
        { method: 'PATCH', body: { tables } }
    );
    return { numero: reponse.numero_sequence, tables: reponse.tables };
};
