import {
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import i18n from 'i18next';
import { useChartDB } from '@/hooks/use-chartdb';
import { toast } from '@/components/toast/use-toast';
import { isApiConfigured } from '@/lib/api/http-client';
import {
    describeCoherenceApiError,
    getCoherence,
    parseCoherenceResponse,
    type CoherenceReport,
} from '@/lib/api/coherence-api';
import { getSchemaSignature } from '@/lib/coherence/schema-signature';
import { coherenceContext } from '@/context/coherence-context/coherence-context';

interface ServerResult {
    report: CoherenceReport;
    numeroSequence: number | undefined;
    /** Schéma de l'éditeur au moment de la vérification. */
    signature: string;
    checkedAt: Date;
    diagramId: string;
}

export interface UseCoherence {
    /** Dernier résultat du serveur, ou null tant qu'aucune vérification n'a abouti. */
    report: CoherenceReport | null;
    /** Le schéma a changé depuis la vérification : le résultat n'est plus d'actualité. */
    stale: boolean;
    loading: boolean;
    /** Vrai seulement en mode API : en mode local, il n'y a pas de serveur. */
    canVerifyOnServer: boolean;
    verify: () => Promise<void>;
    numeroSequence: number | undefined;
    checkedAt: Date | undefined;
}

/**
 * Cohérence du schéma (CU 2.5). C'est le serveur qui vérifie : l'éditeur lance
 * la vérification à la demande (GET, lecture seule) et affiche sa réponse. Le
 * résultat décrit un état précis du schéma ; dès que le schéma change dans
 * l'éditeur, il est marqué périmé, sans être effacé.
 *
 * Porte l'état : appelé une seule fois, par CoherenceProvider, pour que le
 * résultat survive à la fermeture du panneau. Les composants lisent cet état
 * avec useCoherence.
 */
export const useCoherenceState = (): UseCoherence => {
    const { tables, relationships, diagramId } = useChartDB();
    const [serverResult, setServerResult] = useState<ServerResult | null>(null);
    const [loading, setLoading] = useState(false);
    const requestRef = useRef(0);

    const signature = useMemo(
        () => getSchemaSignature(tables, relationships),
        [tables, relationships]
    );

    // Un autre diagramme : l'ancien résultat et toute réponse en vol sont écartés.
    useEffect(() => {
        requestRef.current += 1;
        setServerResult(null);
        setLoading(false);
    }, [diagramId]);

    useEffect(
        () => () => {
            requestRef.current += 1;
        },
        []
    );

    const canVerifyOnServer = isApiConfigured();

    const verify = useCallback(async () => {
        if (!isApiConfigured() || !diagramId) {
            return;
        }
        const requestId = ++requestRef.current;
        const requestedSignature = signature;
        setLoading(true);
        try {
            const raw = await getCoherence(diagramId);
            if (requestId !== requestRef.current) {
                return;
            }
            const parsed = parseCoherenceResponse(raw);
            if (!parsed) {
                throw new Error('Réponse de cohérence inattendue');
            }
            setServerResult({
                report: {
                    erreurs: parsed.erreurs,
                    avertissements: parsed.avertissements,
                },
                numeroSequence: parsed.numero_sequence,
                signature: requestedSignature,
                checkedAt: new Date(),
                diagramId,
            });
        } catch (error) {
            if (requestId !== requestRef.current) {
                return;
            }
            const description = describeCoherenceApiError(error);
            toast({
                variant: 'destructive',
                title: i18n.t(description.titleKey),
                description: i18n.t(description.descriptionKey),
            });
        } finally {
            if (requestId === requestRef.current) {
                setLoading(false);
            }
        }
    }, [diagramId, signature]);

    const current =
        serverResult !== null && serverResult.diagramId === diagramId
            ? serverResult
            : null;

    return {
        report: current?.report ?? null,
        stale: current !== null && current.signature !== signature,
        loading,
        canVerifyOnServer,
        verify,
        numeroSequence: current?.numeroSequence,
        checkedAt: current?.checkedAt,
    };
};

/** Résultat de cohérence partagé par l'éditeur (voir CoherenceProvider). */
export const useCoherence = (): UseCoherence => {
    const context = useContext(coherenceContext);
    if (context === undefined) {
        throw new Error('useCoherence must be used within a CoherenceProvider');
    }
    return context;
};
