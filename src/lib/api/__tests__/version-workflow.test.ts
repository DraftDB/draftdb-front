import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuthSession } from '@/lib/auth/auth-session';
import { sessionDeTest } from '@/test/session';
import {
    PROJET,
    reponseJson,
    VERSION_1,
    versionServeur,
} from '@/test/version-fixtures';
import { parseVersionSummary } from '../version-history';
import {
    decideVersion,
    findPreviousApproved,
    submitVersion,
} from '../version-workflow';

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

describe('decideVersion (CU 3.5)', () => {
    const decidee = versionServeur({
        statut: 'REFUSEE',
        decision: {
            verdict: 'REFUSEE',
            motif: 'Clé <b>manquante</b>',
            date_decision: '2026-12-31T11:00:00Z',
            id_relecteur: 'u3',
            relecteur: 'remi',
        },
    });

    it('envoie le verdict et le motif, et lit la décision', async () => {
        const opts = options(reponseJson(decidee, 201));
        await expect(
            decideVersion(
                PROJET,
                VERSION_1,
                { verdict: 'REFUSEE', motif: 'Clé manquante' },
                opts
            )
        ).resolves.toMatchObject({
            statut: 'REFUSEE',
            decision: {
                verdict: 'REFUSEE',
                motif: 'Clé <b>manquante</b>',
                date: '2026-12-31T11:00:00Z',
                idRelecteur: 'u3',
                relecteur: 'remi',
            },
        });
        const [url, init] = opts.appels[0];
        expect(url).toBe(
            `/api/projets/${PROJET}/versions/${VERSION_1}/decision`
        );
        expect(JSON.parse(String(init.body))).toEqual({
            verdict: 'REFUSEE',
            motif: 'Clé manquante',
        });
    });

    it('déjà décidée : 409', async () => {
        const opts = options(
            reponseJson(
                { detail: { code: 'STATUT_INVALIDE', message: 'x' } },
                409
            )
        );
        await expect(
            decideVersion(
                PROJET,
                VERSION_1,
                { verdict: 'APPROUVEE', motif: null },
                opts
            )
        ).rejects.toMatchObject({ code: 'STATUT_INVALIDE' });
    });
});

describe('findPreviousApproved', () => {
    const version = (numero: number, statut: string) =>
        parseVersionSummary(versionServeur({ numero, statut }))!;
    const V1 = version(1, 'APPROUVEE');
    const V2 = version(2, 'APPROUVEE');
    const V3 = version(3, 'REFUSEE');
    const V4 = version(4, 'EN_ATTENTE');
    const V5 = version(5, 'APPROUVEE');

    it("la plus récente approuvée avant celle-ci, quel que soit l'ordre de la liste", () => {
        expect(findPreviousApproved([V1, V5, V2, V4, V3], V4)).toBe(V2);
        expect(findPreviousApproved([V5, V4, V3], V4)).toBeNull();
    });
});
