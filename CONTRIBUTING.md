# Contribuer à DraftDB (front)

Merci de contribuer à DraftDB ! Ce dépôt est le front du projet, un fork de [ChartDB](https://github.com/chartdb/chartdb) v1.20.1 (licence AGPL-3.0). Le back est dans [draftdb-back](https://github.com/DraftDB/draftdb-back).

Avant de commencer, lire le [README](README.md) : il explique comment installer les outils (Node.js 24 recommandé, la version de la CI) et lancer le projet.

## Proposer une modification

1. Créer une branche **depuis `develop`** : `feature/DRAFTDB-<n>-<sujet>` pour une fonctionnalité (`<n>` = numéro du ticket Jira), `fix/<sujet>` pour un correctif. Une branche et une pull request par modification.
2. Écrire des messages de commit clairs, en français, qui commencent par la clé Jira quand il y en a une (`DRAFTDB-17 relie deux tables par l'API`).
3. Vérifier en local avant d'ouvrir la PR :

   ```bash
   npm run lint
   npm run test:ci
   ```

4. Ouvrir une pull request **vers `develop`** (jamais de push direct sur `develop` ni sur `main`). Décrire le contexte, ce qui change, et comment le vérifier.
5. La CI doit être verte (lint, build, tests unitaires, tests E2E) avant le merge.

## Conventions

Les conventions de code (noms de fichiers, imports `@/`, Prettier, i18n, tests dans `__tests__/`…) sont dans [`CLAUDE.md`](CLAUDE.md). En résumé :

- tout texte affiché passe par i18next : ajouter la clé au moins dans `src/i18n/locales/en.ts` (et `fr.ts` pour le français) ;
- un correctif de sécurité est accompagné d'un test qui le couvre ;
- tout ajout, retrait ou changement de version d'une dépendance est expliqué dans la PR (raison, impact) ;
- ne jamais committer de secret (`.env`, `*.local`, clés, jetons).

## Signaler un bug ou proposer une fonctionnalité

Créer un ticket dans Jira pour l'équipe (ou une issue sur [DraftDB/draftdb-front](https://github.com/DraftDB/draftdb-front/issues)). Pour un bug, indiquer les étapes pour le reproduire, le comportement attendu, le comportement observé et la version de Node.js (`node -v`).

Un problème qui vient du code d'origine de ChartDB peut aussi être signalé sur [chartdb/chartdb](https://github.com/chartdb/chartdb/issues) s'il se reproduit dans ChartDB.

## Licence

En contribuant, vous acceptez que votre travail soit distribué sous la même licence que le projet : [GNU Affero General Public License v3.0](LICENSE).
