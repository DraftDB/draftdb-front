# Temps réel, étape 2 : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Afficher en direct les tables, colonnes et relations modifiées par les autres.

**Architecture:** Une porte numérotée et une fusion pures, un hook qui les relie à l'état de l'éditeur, le canal qui les
alimente.

**Tech Stack:** zod, React 18, Dexie, Vitest, Playwright. Aucune dépendance ajoutée.

**Spec:** `docs/superpowers/specs/2026-12-30-temps-reel-schema-design.md`

## Global Constraints

- Branche `feature/temps-reel-schema`, partie de `feature/temps-reel-participants` (PR 51).
- Sans suivi (mode local, pause), l'éditeur se comporte comme avant : les tests existants restent verts sans retouche.
- Test écrit et vu en échec avant le code. Textes dans `en.ts` et `fr.ts`.

## Review Focus

1. Le canal annonce sa propre création avant la réponse HTTP : la table n'est pas en double. → tâche 2
2. Réponse lente à son renommage, dépassée par celui d'un autre : le plus récent reste. → tâche 2
3. Changement de projet pendant une relecture : rien n'est appliqué au nouveau. → tâches 1 et 2
4. Opération d'un autre pendant un glisser ou une sélection : ni saut, ni désélection. → tâche 3
5. Colonne supprimée par un autre : ses relations et ses index partent aussi. → tâche 1

## Tasks

### Task 1: Porte et fusion (`src/lib/temps-reel/`)

- `messages.ts` : `Operation { numero, cible, action, idEntite, idAuteur, recharger, apres }`, message
  `operation_appliquee`, et `auth_ok.numero`
- `suivi.ts` : `creerSuivi({ numero, relire })` → `{ recevoir(numero, appliquer), synchroniser(numero), actualiser(),
  suspendre(), reprendre(), arreter() }`
- `schema.ts` : `lireEffet(operation): Effet | null`, `tablesApres`, `relationsApres`, `dependancesApres`,
  `fusionnerTables(locales, serveur)`

### Task 2: Éditeur (`src/context/chartdb-context/`)

- `use-schema-en-direct.ts` : état, copie locale et historique ; `suivreSchema(id, numero?)`,
  `mettreSchemaEnPause()`, `appliquerOperation(operation): boolean`, `synchroniserSchema(numero)`, `schemaEnPause`
- Les écritures du mode API donnent leur réponse à `appliquerOperation` ; faux = comportement actuel
- `useDiagramLoader` : suivi après l'ouverture, pause sur une copie locale ; `table-dbml.tsx` : pause à la validation

### Task 3: Canal et affichage

- `TempsReelProvider` : opérations et `auth_ok` vers l'éditeur ; notifications de suppression et d'import
- Pause dans la bulle des personnes en ligne ; glisser et sélection gardés dans `canvas.tsx`

### Task 4: Bout en bout

- `e2e/temps-reel-schema.spec.ts`, deux navigateurs, vrai back : ajout, renommage, position gardée, relation,
  suppression, coupure, import
- README ; relecture indépendante ; PR
