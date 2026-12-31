import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuthSession } from '@/lib/auth/auth-session';
import { sessionDeTest } from '@/test/session';
import {
    PROJET,
    reponseJson,
    scriptServeur,
    VERSION_1,
    VERSION_2,
} from '@/test/version-fixtures';
import { generateCreationScript, generateMigrationScript } from '../scripts';
import type { VersionRequestOptions } from '../version-http';

const envoyer = (
    reponse: Response,
    idVersion: string | null = null
): {
    fetchImpl: ReturnType<typeof vi.fn>;
    resultat: ReturnType<typeof generateCreationScript>;
} => {
    const fetchImpl = vi.fn(async () => reponse);
    const options: VersionRequestOptions = {
        baseUrl: '/',
        currentOrigin: 'http://localhost:5173',
        fetchImpl: fetchImpl as unknown as typeof fetch,
    };
    return {
        fetchImpl,
        resultat: generateCreationScript(
            PROJET,
            { dialect: 'postgresql', versionId: idVersion },
            options
        ),
    };
};

beforeEach(() => setAuthSession(sessionDeTest()));

describe('generateCreationScript (CU 3.7)', () => {
    it.each([
        ['une version', VERSION_1],
        ["l'état courant", null],
    ])('demande le script pour %s', async (_cas, idVersion) => {
        const { fetchImpl, resultat } = envoyer(
            reponseJson(scriptServeur(), 201),
            idVersion
        );
        await resultat;
        const [url, init] = fetchImpl.mock.calls[0];
        expect(url).toBe(`/api/projets/${PROJET}/scripts/creation`);
        expect(init.method).toBe('POST');
        expect(JSON.parse(init.body)).toEqual({
            dialecte: 'postgresql',
            id_version: idVersion,
        });
    });

    it('garde le contenu et le nom du fichier exactement tels que reçus', async () => {
        const contenu = '-- é\u200b\r\nSELECT  1;\t\n\n';
        const { resultat } = envoyer(
            reponseJson(
                scriptServeur({
                    contenu,
                    nom_fichier: 'Été  2026_v1.sql',
                    avertissements: [
                        {
                            code: 'TYPE_ADAPTE',
                            message: 'Type <b>adapté</b>',
                            id_element: null,
                        },
                    ],
                }),
                201
            )
        );
        await expect(resultat).resolves.toMatchObject({
            content: contenu,
            fileName: 'Été  2026_v1.sql',
            targetVersionId: VERSION_1,
            losses: [],
            warnings: [
                {
                    code: 'TYPE_ADAPTE',
                    message: 'Type <b>adapté</b>',
                    elementId: null,
                },
            ],
        });
    });

    it.each([
        ['contenu absent', { contenu: null }],
        ['nom de fichier vide', { nom_fichier: '' }],
        ['autre dialecte', { dialecte: 'sqlite' }],
        ['autre nature', { nature: 'MIGRATION' }],
        ['perte illisible', { pertes: [{ code: 'X' }] }],
    ])('refuse une réponse non conforme : %s', async (_cas, champs) => {
        const { resultat } = envoyer(reponseJson(scriptServeur(champs), 201));
        await expect(resultat).rejects.toMatchObject({ kind: 'bad_response' });
    });

    it('lit le code et le message d’un detail objet', async () => {
        const { resultat } = envoyer(
            reponseJson(
                {
                    detail: {
                        code: 'SCHEMA_VIDE',
                        message: 'Le schéma\u0000 est vide.',
                    },
                },
                422
            )
        );
        await expect(resultat).rejects.toMatchObject({
            kind: 'invalid',
            status: 422,
            code: 'SCHEMA_VIDE',
            detail: 'Le schéma est vide.',
        });
    });

    it('lit une longue liste d’erreurs de cohérence', async () => {
        const erreurs = Array.from({ length: 300 }, (_, i) => ({
            code: 'FK_INVALIDE',
            message: `La relation ${i} vise une colonne supprimée.`,
            id_element: VERSION_1,
        }));
        const { resultat } = envoyer(
            reponseJson(
                {
                    detail: {
                        code: 'SCHEMA_INCOHERENT',
                        message: 'Schéma incohérent',
                        erreurs,
                    },
                },
                422
            )
        );
        const erreur = await resultat.catch((e: unknown) => e);
        expect(erreur).toMatchObject({ code: 'SCHEMA_INCOHERENT' });
        expect((erreur as { alerts: unknown[] }).alerts).toHaveLength(300);
    });
});

describe('generateMigrationScript (CU 3.6)', () => {
    const PERTE = {
        code: 'COLONNE_SUPPRIMEE',
        message: 'La colonne clients.email est supprimée.',
        id_element: null,
    };
    const demander = (reponse: Response, lossesConfirmed = false) => {
        const fetchImpl = vi.fn(async () => reponse);
        const resultat = generateMigrationScript(
            PROJET,
            {
                dialect: 'mysql',
                sourceVersionId: VERSION_1,
                targetVersionId: VERSION_2,
                lossesConfirmed,
            },
            {
                baseUrl: '/',
                currentOrigin: 'http://localhost:5173',
                fetchImpl: fetchImpl as unknown as typeof fetch,
            }
        );
        const appels = fetchImpl.mock.calls as unknown as [
            string,
            RequestInit,
        ][];
        return { appels, resultat };
    };
    const migration = (champs = {}) =>
        reponseJson(
            scriptServeur({
                nature: 'MIGRATION',
                dialecte: 'mysql',
                id_version_depart: VERSION_1,
                id_version_arrivee: VERSION_2,
                pertes: [PERTE],
                ...champs,
            }),
            201
        );

    it.each([true, false])(
        'envoie les deux versions et pertes_confirmees=%s',
        async (confirmees) => {
            const { appels, resultat } = demander(migration(), confirmees);
            await expect(resultat).resolves.toMatchObject({
                nature: 'MIGRATION',
                losses: [{ message: PERTE.message }],
            });
            expect(appels[0][0]).toBe(
                `/api/projets/${PROJET}/scripts/migration`
            );
            expect(JSON.parse(String(appels[0][1].body))).toEqual({
                dialecte: 'mysql',
                id_version_depart: VERSION_1,
                id_version_arrivee: VERSION_2,
                pertes_confirmees: confirmees,
            });
        }
    );

    it('409 PERTES_A_CONFIRMER : toutes les pertes sont lues', async () => {
        const { resultat } = demander(
            reponseJson(
                {
                    detail: {
                        code: 'PERTES_A_CONFIRMER',
                        message: 'x',
                        pertes: [PERTE],
                    },
                },
                409
            )
        );
        await expect(resultat).rejects.toMatchObject({
            code: 'PERTES_A_CONFIRMER',
            alerts: [{ message: PERTE.message }],
        });
    });

    it.each([
        ['une perte illisible dans le refus', { pertes: [{ code: 'X' }] }],
        ['des pertes qui ne sont pas une liste', { pertes: 'aucune' }],
    ])('%s : la réponse est refusée', async (_cas, champs) => {
        const { resultat } = demander(
            reponseJson(
                { detail: { code: 'PERTES_A_CONFIRMER', ...champs } },
                409
            )
        );
        await expect(resultat).rejects.toMatchObject({ kind: 'bad_response' });
    });

    it('script d’autres versions que celles demandées : refusé', async () => {
        const { resultat } = demander(
            migration({ id_version_arrivee: VERSION_1 })
        );
        await expect(resultat).rejects.toMatchObject({ kind: 'bad_response' });
    });
});
