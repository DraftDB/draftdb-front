import { vi } from 'vitest';

/** WebSocket de test : aucune connexion, le test joue le rôle du serveur. */
export class FauxWebSocket {
    static readonly CONNECTING = 0;
    static readonly OPEN = 1;
    static readonly CLOSED = 3;
    static ouverts: FauxWebSocket[] = [];

    static get dernier(): FauxWebSocket {
        const socket = FauxWebSocket.ouverts.at(-1);
        if (!socket) {
            throw new Error('Aucun WebSocket ouvert');
        }
        return socket;
    }

    /** Remplace le WebSocket du navigateur ; `vi.unstubAllGlobals()` le rend. */
    static installer(): void {
        FauxWebSocket.ouverts = [];
        vi.stubGlobal('WebSocket', FauxWebSocket);
    }

    readyState = FauxWebSocket.CONNECTING;
    bufferedAmount = 0;
    envoyes: unknown[] = [];
    onopen: (() => void) | null = null;
    onmessage: ((event: { data: unknown }) => void) | null = null;
    onclose: ((event: { code: number }) => void) | null = null;

    constructor(readonly url: string) {
        FauxWebSocket.ouverts.push(this);
    }

    send(texte: string): void {
        if (this.readyState !== FauxWebSocket.OPEN) {
            throw new Error('WebSocket non ouvert');
        }
        this.envoyes.push(JSON.parse(texte));
    }

    close(): void {
        this.readyState = FauxWebSocket.CLOSED;
    }

    // --- Rôle du serveur ---

    accepter(): void {
        this.readyState = FauxWebSocket.OPEN;
        this.onopen?.();
    }

    recevoir(message: unknown): void {
        this.onmessage?.({
            data:
                typeof message === 'string' ? message : JSON.stringify(message),
        });
    }

    couper(code = 1006): void {
        this.readyState = FauxWebSocket.CLOSED;
        this.onclose?.({ code });
    }
}

/** Entrée de `connectes`, au format du back. */
export const connecteServeur = (
    id_connexion: string,
    id_utilisateur: string,
    login: string,
    roles: Partial<{
        est_concepteur: boolean;
        est_relecteur: boolean;
        est_responsable: boolean;
    }> = {}
) => ({
    id_connexion,
    id_utilisateur,
    login,
    est_concepteur: true,
    est_relecteur: false,
    est_responsable: false,
    id_element: null,
    ...roles,
});

export const authOk = (connectes = [connecteServeur('c1', 'u1', 'alice')]) => ({
    type: 'auth_ok',
    id_connexion: 'c1',
    numero_sequence: 0,
    roles: {
        est_concepteur: true,
        est_relecteur: false,
        est_responsable: false,
    },
    connectes,
});
