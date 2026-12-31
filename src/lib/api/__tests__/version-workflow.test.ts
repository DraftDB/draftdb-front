import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuthSession } from '@/lib/auth/auth-session';
import { sessionDeTest } from '@/test/session';
import {
    PROJET,
    reponseJson,
    VERSION_1,
    versionServeur,
} from '@/test/version-fixtures';
import { submitVersion } from '../version-workflow';

const options = (reponse: Response) => {
    const fetchImpl = vi.fn(async () => reponse);
    return {
        baseUrl: '/',
        currentOrigin: 'http://localhost:5173',
        fetchImpl: fetchImpl as unknown as typeof fetch,
        appels: fetchImpl.mock.calls as unknown as [string, RequestInit][],
    };
};

beforeEach(() => setAuthSession(sessionDeTest()));

describe('submitVersion (CU 3.4)', () => {
    it('POST sans corps, et lit la version en attente', async () => {
        const opts = options(
            reponseJson(
                versionServeur({
                    statut: 'EN_ATTENTE',
                    date_soumission: '2026-12-31T09:00:00Z',
                    id_soumetteur: 'u2',
                    soumetteur: 'zoe',
                })
            )
        );
        await expect(
            submitVersion(PROJET, VERSION_1, opts)
        ).resolves.toMatchObject({
            id: VERSION_1,
            statut: 'EN_ATTENTE',
            dateSoumission: '2026-12-31T09:00:00Z',
            idSoumetteur: 'u2',
            soumetteur: 'zoe',
        });
        const [url, init] = opts.appels[0];
        expect(url).toBe(
            `/api/projets/${PROJET}/versions/${VERSION_1}/soumission`
        );
        expect(init.method).toBe('POST');
        expect(init.body).toBeUndefined();
    });

    it.each(['STATUT_INVALIDE', 'AUCUN_RELECTEUR'])(
        'refus 409 %s : code et message',
        async (code) => {
            const opts = options(
                reponseJson({ detail: { code, message: 'Motif' } }, 409)
            );
            await expect(
                submitVersion(PROJET, VERSION_1, opts)
            ).rejects.toMatchObject({ status: 409, code, detail: 'Motif' });
        }
    );

    it('identifiant de version non valide : rien ne part', async () => {
        const opts = options(reponseJson(versionServeur()));
        await expect(
            submitVersion(PROJET, '../autre', opts)
        ).rejects.toMatchObject({ kind: 'config' });
        expect(opts.appels).toHaveLength(0);
    });
});
