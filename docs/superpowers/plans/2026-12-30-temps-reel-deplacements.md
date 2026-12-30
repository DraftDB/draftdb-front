# Temps réel, étape 3 : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Voir bouger les tables, les curseurs et les sélections des autres, et enregistrer la disposition.

**Architecture:** Modules purs dans `src/lib/temps-reel/` (dispositions, émission, éphémères), reliés à l'éditeur par
`use-schema-en-direct.ts` et au canevas par un contexte stable.

**Tech Stack:** zod, React 18, @xyflow/react 12, Vitest, Playwright. Aucune dépendance ajoutée.

**Spec:** `docs/superpowers/specs/2026-12-30-temps-reel-deplacements-design.md`

## Global Constraints

- Branche `feature/temps-reel-deplacements`, partie de `develop`.
- Sans suivi (mode local, pause), l'éditeur se comporte comme avant.
- Test écrit et vu en échec avant le code. Textes dans `en.ts` et `fr.ts`.

## Review Focus

1. L'opération d'un autre arrive entre mon opération (canal) et ma réponse HTTP : la sienne reste. → tâche 1
2. Renommage par un autre pendant mon envoi : la table ne saute pas. → tâche 1
3. Table supprimée par un autre pendant un geste à plusieurs : les autres tables sont enregistrées. → tâche 1
4. Zone déplacée : ses tables bougent encore ensuite quand quelqu'un d'autre les déplace. → tâche 3
5. Coupure de l'autre en plein geste : sa table revient à sa place, son curseur disparaît. → tâches 2 et 4

## Tasks

### Task 1: Disposition enregistrée

- `disposition-api.ts` : `patchDisposition(idProjet, tables)`
- `dispositions.ts` : `creerDispositions({ envoyer, surReponse, surChangement, surEchec })` → `initialiser, poser,
  retirer, enregistrer, superposer, liberer, numeroDe, connait, arreter`
- `suivi.ts` : `numero()` ; `schema.ts` : effet `disposition`, disposition du serveur dans la fusion
- `use-schema-en-direct.ts`, `chartdb-provider.tsx` : envoi depuis `updateTable` et `updateTablesState`
- Historique : action `modifierTables`, `filtrer` sur les piles

### Task 2: Messages éphémères

- `messages.ts` : `deplacement`, `curseur`, `presence`, `Connecte.idElement` ; `canal.ts` : `{ envoyer, fermer }`
- `emission.ts` : `creerEmission({ envoyer, numero })` ; `ephemeres.ts` : `creerEphemeres()`

### Task 3: Affichage

- `src/context/collaboration-context/` ; `canvas.tsx` : émission, positions des autres, verrou relecteur
- `curseurs-distants.tsx`, `table-node/selection-distante.tsx` ; absents de l'export d'image

### Task 4: Bout en bout

- `e2e/temps-reel-deplacements.spec.ts` ; README, CLAUDE.md ; relecture indépendante ; PR
