/** Réponses simulées des routes de versions et de scripts, au format du contrat. */
export const PROJET = '00000000-0000-4000-8000-0000000000a1';
export const VERSION_1 = '00000000-0000-4000-8000-0000000000b1';
export const VERSION_2 = '00000000-0000-4000-8000-0000000000b2';
export const VERSION_3 = '00000000-0000-4000-8000-0000000000b3';
export const SCRIPT = '00000000-0000-4000-8000-0000000000c1';

export const versionServeur = (
    champs: Record<string, unknown> = {}
): Record<string, unknown> => ({
    id_version: VERSION_1,
    nature: 'NOMMEE',
    numero: 1,
    nom: 'Livraison 1',
    description: 'Première livraison',
    statut: 'BROUILLON',
    numero_sequence: 10,
    date_creation: '2026-12-01T10:00:00Z',
    date_soumission: null,
    id_soumetteur: null,
    soumetteur: null,
    ...champs,
});

export const scriptServeur = (
    champs: Record<string, unknown> = {}
): Record<string, unknown> => ({
    id_script: SCRIPT,
    nature: 'CREATION',
    dialecte: 'postgresql',
    nom_fichier: 'boutique_v1_postgresql.sql',
    contenu: 'CREATE TABLE "clients" (\n    "id" integer\n);\n',
    date_generation: '2026-12-31T10:00:00Z',
    id_version_depart: null,
    id_version_arrivee: VERSION_1,
    pertes: [],
    avertissements: [],
    ...champs,
});

export const reponseJson = (corps: unknown, status = 200) =>
    new Response(JSON.stringify(corps), {
        status,
        headers: { 'content-type': 'application/json' },
    });
