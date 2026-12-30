# Temps réel, étape 1 : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Afficher les personnes en ligne et mettre à jour les participants en direct.

**Architecture:** Un canal sans React, un contexte par projet ouvert, un affichage qui ignore le WebSocket.

**Tech Stack:** WebSocket natif, zod, React 18, Vitest, Playwright. Aucune dépendance ajoutée.

**Spec:** `docs/superpowers/specs/2026-12-30-temps-reel-participants-design.md`

## Global Constraints

- Branche `feature/temps-reel-participants`, partie de `feature/DRAFTDB-10-gerer-participants` (PR 50).
- Textes dans `en.ts` et `fr.ts`, section `temps_reel`, facultative dans les autres langues.
- Test écrit et vu en échec avant le code. Lint, `tsc` et `test:ci` verts à la fin.
- Commits signés, courts, en français.

## Review Focus

1. Projet ou page quittés pendant un rafraîchissement du jeton : aucun canal ne se rouvre. → tâche 1
2. Serveur qui accepte puis ferme aussitôt : pas de reconnexion en rafale. → tâche 1
3. Même personne dans deux onglets : un départ ne la fait pas disparaître. → tâche 1
4. Retrait pendant que la boîte Participants est ouverte : un seul message, un seul retour. → tâches 2 et 4
5. Annonce reçue pendant une écriture du responsable : la liste finale est celle du serveur. → tâche 3

## Tasks

### Task 1: Canal (`src/lib/temps-reel/`)

- `lireMessage(texte: unknown): MessageTempsReel | null`
- `appliquerMessage(connexions, message): Connecte[]`, `regrouperParPersonne(connexions, idCompte): PersonneEnLigne[]`
- `ouvrirCanal({ idProjet, surEtat, surMessage, surFin }): () => void`, états `connexion | en_direct | reconnexion`,
  fins `acces_retire | projet_introuvable`
- Proxy de Vite : `ws: true`

- [ ] Tests, échec, code, réussite, commit

### Task 2: Contexte (`src/context/temps-reel-context/`)

- `useTempsReel(): { etat, personnes, versionParticipants }` ; hors éditeur : `inactif`, liste vide, `0`
- Notification si mes rôles changent par quelqu'un d'autre ; navigation vers `/projets` avec `{ accesPerdu }`
- Page « Mes projets » : bandeau selon `accesPerdu`

- [ ] Tests, échec, code, réussite, commit

### Task 3: Affichage

- `useParticipants(projectId, actif, version = 0)` relit la liste quand `version` change
- `PersonnesEnLigne` dans les barres du haut large et étroite

- [ ] Tests, échec, code, réussite, commit

### Task 4: Bout en bout

- `e2e/temps-reel.spec.ts`, deux navigateurs, vrai back : présence, changement de rôle, retrait, départ
- README et CLAUDE.md

- [ ] Test, réussite, documentation, commit, relecture indépendante, PR
