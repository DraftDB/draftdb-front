# CLAUDE.md

## Projet
DraftDB (front) : éditeur web de diagrammes de bases de données, importé de ChartDB v1.20.1
(licence AGPL-3.0, package `draftdb-front`). Import de schéma via une « Smart Query »,
édition visuelle, export SQL/DBML (l'export assisté par IA de ChartDB a été retiré). Deux modes selon
`VITE_API_URL` : mode local (sans backend, données dans le navigateur via IndexedDB/Dexie) ou mode API
(comptes, projets, participants, tables, relations, cohérence, prise de main, versions et import de dump passent par le
back, modifications en direct par WebSocket ; voir `src/lib/api/`, `src/lib/temps-reel/` et le README). Les CU 2.8 à 2.11
et 3.4 à 3.7 sont prévus au sprint 4 : ils ne sont pas dans le code.

## Stack
- React 18 + TypeScript, Vite 7, React Router 7 (routes chargées en lazy dans `src/router.tsx`)
- Tailwind CSS 3 + composants shadcn/ui (style new-york) sur Radix UI, icônes `lucide-react`
- `@xyflow/react` (canevas), Monaco (éditeur de code), `@dbml/core`, `node-sql-parser`
- Dexie, i18next (22 langues), zod ; tests Vitest + happy-dom, Playwright (E2E) ; Node 24 (`.nvmrc`) ; sous
  Node 25 et plus, le `localStorage` natif de Node est désactivé pour Vitest (`execArgv` dans `vitest.config.ts`)

## Dossiers importants
- `src/pages/` : pages routées (`editor-page` = éditeur principal, templates, examples…)
- `src/components/` : composants UI réutilisables, un dossier par composant (`button/button.tsx`)
- `src/context/` : état global, un dossier par contexte (`xxx-context.tsx` + `xxx-provider.tsx`) ;
  `chartdb-context` = diagramme courant, `storage-context` = persistance Dexie
- `src/hooks/` : hooks `use-*.ts(x)` (souvent simples accès aux contextes)
- `src/dialogs/` : boîtes de dialogue (import, export SQL/image, création de diagramme…)
- `src/lib/domain/` : modèle métier (diagram, db-table, db-field, db-relationship…)
- `src/lib/data/` : import/export SQL et types de données ; `src/lib/dbml/` : import/export DBML
- `src/i18n/locales/` : traductions (`en.ts` est la référence) ; `src/templates-data/` : modèles
- `src/test/setup.ts` : setup Vitest ; Docker : `Dockerfile`, `default.conf.template` (nginx), `entrypoint.sh`

## Commandes
```bash
npm install          # installation (npm ci en CI)
npm run dev          # serveur de dev Vite
npm run build        # lint + tsc -b + vite build
npm run lint         # ESLint, 0 warning toléré (lint:fix pour corriger)
npm test             # Vitest en mode watch
npm run test:ci      # Vitest une fois (utilisé en CI)
npm run preview      # prévisualiser le build
npm run test:e2e     # tests Playwright (Firefox), dossier e2e/ ; test:e2e:ui pour l'interface interactive
```
E2E (Playwright, dossier `e2e/`) : `creer-projet.spec.ts` et `fenetre-etroite.spec.ts` simulent l'API, `auth.spec.ts` en partie ; `full-stack.spec.ts`, `tables.spec.ts`, `relations.spec.ts`,
`participants.spec.ts`, `temps-reel.spec.ts`, `temps-reel-schema.spec.ts`, `temps-reel-deplacements.spec.ts`, `prise-de-main.spec.ts` et `import-dump.spec.ts` visent le vrai back et ne tournent qu'avec `E2E_BACK=1` (back sur le port 8000 + PostgreSQL du
dépôt back). Premier lancement : `npx playwright install firefox`. `helpers.ts` : identification, création de projet, etc.
Docker : `docker build -t draftdb . && docker run -p 8080:8080 draftdb` (nginx sans root, port 8080).

## Conventions
- Noms de fichiers et dossiers en kebab-case ; composants React en PascalCase, exports nommés
- Imports absolus via l'alias `@/` (→ `src/`) ; `import type` obligatoire pour les types
  (`@typescript-eslint/consistent-type-imports`)
- Prettier : 4 espaces, quotes simples, point-virgule, `trailingComma: es5`
- Styles en classes Tailwind, fusion via `cn()` de `@/lib/utils` ; variantes avec `class-variance-authority`
  dans un fichier `*-variants.tsx` séparé
- Tests dans des dossiers `__tests__/` à côté du code, fichiers `*.test.ts(x)`
- Tout texte affiché passe par i18next (`useTranslation`) ; ajouter la clé au moins dans `en.ts`
- Pre-commit husky : `npm run lint` doit passer ; CI (`.github/workflows/ci.yaml`)
  sur les PR vers `develop` et `main` : job `build` (lint, Vitest, build), job `docker` (image construite sans être
  publiée) et job `e2e` (Playwright sur Firefox, contre le vrai back `DraftDB/draftdb-back` : `develop`, ou `main` pour une livraison vers `main`)

## Règles de travail
- Toujours répondre en français.
- Ne pas lire : dépendances installées (`node_modules/`), fichiers de verrouillage (`package-lock.json`),
  données (`src/assets/templates/`, `src/assets/examples/`), logs (`*.log`, `logs/`) ni fichiers générés
  (`dist/`, `stats/`, `coverage/`, `CHANGELOG.md`).
- Ne jamais committer de secret (`.env`, `*.local`, clés API, tokens).
- Une branche et une PR par modification.
- Tout correctif de sécurité est accompagné d'un test qui le couvre.
- Lancer `npm run lint` et `npm run test:ci` avant d'ouvrir une PR.
- Expliquer tout ajout, retrait ou changement de version de dépendance (raison, impact).
