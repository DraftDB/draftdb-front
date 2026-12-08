# DraftDB — Front

Éditeur web de diagrammes de bases de données, front du projet **DraftDB**.

Ce dépôt est un fork de [ChartDB](https://github.com/chartdb/chartdb) v1.20.1 (licence AGPL-3.0). Il garde toutes les fonctionnalités de ChartDB et ajoute un **mode API** qui relie l'éditeur au back DraftDB (FastAPI) : les projets, les tables et leurs colonnes, les relations et les imports de dump sont enregistrés côté serveur, qui vérifie aussi la cohérence du schéma.

<p align="center">
  <img width="700px" src="./public/chartdb.png" alt="Aperçu de l'éditeur">
</p>

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Deux modes de fonctionnement](#deux-modes-de-fonctionnement)
- [Installer les outils](#installer-les-outils-une-seule-fois)
- [Démarrage rapide](#démarrage-rapide)
- [Configuration](#configuration)
- [Mode API DraftDB](#mode-api-draftdb)
- [Scripts npm](#scripts-npm)
- [Docker](#docker)
- [Structure du projet](#structure-du-projet)
- [Dépannage](#dépannage)
- [Limites connues](#limites-connues)
- [Contribuer](#contribuer)
- [Licence](#licence)

## Fonctionnalités

### Héritées de ChartDB

- **Import de schéma** depuis une base existante via une « Smart Query » (résultat JSON à coller), ou depuis un script SQL DDL ou DBML.
- **Édition visuelle** sur un canevas : tables, vues, colonnes, index, clés primaires et étrangères, relations, contraintes CHECK, types personnalisés, zones et notes.
- **Export** en SQL (par dialecte), DBML, JSON et image (PNG, JPG, SVG). Conversion vers un autre dialecte possible depuis PostgreSQL (MySQL, MariaDB, SQL Server).
- **Annuler / rétablir**, filtres d'affichage, mise en page automatique, thème clair ou sombre.
- **Interface traduite** en 22 langues, dont le français.
- **Bases prises en charge** : PostgreSQL (dont Supabase et Timescale), MySQL, MariaDB, SQL Server, SQLite (dont Cloudflare D1), CockroachDB, ClickHouse, ainsi qu'un type générique.

### Ajoutées par DraftDB (mode API)

| Fonctionnalité | Accès dans l'interface | Appel au back |
| --- | --- | --- |
| **Créer un projet** (CU 1.1) | « Nouveau diagramme » | `POST /api/projets` |
| **Ouvrir un projet** (CU 1.6) | URL `/diagrams/<id_projet>`, « Ouvrir », dernier projet ouvert | `GET /api/projets/{id}` |
| **Ajouter une table ou une vue** (CU 2.1) | Barre latérale, clic droit sur le canevas | `POST /api/projets/{id}/tables` |
| **Modifier une table et ses colonnes** (CU 2.2) | Nom de la table, ajout, renommage, type, nullabilité, clé primaire et suppression d'une colonne | `PATCH /api/projets/{id}/tables/{id_table}` (un changement par requête ; route pas encore livrée par le back) |
| **Supprimer une table** (CU 2.3) | Menu de la table, liste latérale, touche Suppr | `DELETE /api/projets/{id}/tables/{id_table}` |
| **Relier deux tables par une clé étrangère** (CU 2.4) | Bouton « Ajouter une Relation » de l'onglet Refs, lien tracé entre deux colonnes sur le canevas | `POST /api/projets/{id}/relations` (route pas encore livrée par le back) |
| **Vérifier la cohérence du schéma** (CU 2.5) | Onglet « Vérifier » de la barre latérale, bouton « Vérifier avec le serveur » ; un clic sur une alerte centre la vue sur l'élément | `GET /api/projets/{id}/coherence` (lecture seule ; route pas encore livrée par le back) |
| **Importer un dump SQL** (CU 1.5) | Menu Actions → Importer → « Dump SQL (serveur) » | `POST /api/projets/{id}/import` |

Le détail de chaque parcours est donné dans la section [Mode API DraftDB](#mode-api-draftdb).

## Deux modes de fonctionnement

Le mode dépend de la variable `VITE_API_URL`, lue au moment du build (ou du lancement de `npm run dev`).

| | Mode local | Mode API |
| --- | --- | --- |
| Condition | `VITE_API_URL` vide ou absente | `VITE_API_URL` renseignée (`/` suffit) |
| Stockage | Navigateur uniquement (IndexedDB) | Back DraftDB, plus une copie dans le navigateur |
| Comportement | Celui de ChartDB d'origine | Création et ouverture de projet, ajout, modification et suppression de table, création de relation, vérification de cohérence, import de dump passent par le serveur |

## Installer les outils (une seule fois)

Selon ce que tu veux faire, tu n'as pas besoin de tout installer :

| Pour… | Il faut | Version |
| --- | --- | --- |
| Lancer le front en **mode local** | Git, Node.js, npm | Node.js **24** (voir `.nvmrc`) |
| Lancer le front en **mode API** | Le mode local, plus le back DraftDB : Docker, Python | Docker Desktop récent, Python **3.13** ou plus |
| Lancer les **tests E2E** | Le mode API, plus Firefox pour Playwright | Installé par `npx playwright install firefox` |

> **Node.js 24 recommandé**, c'est la version de la CI et de l'image Docker. Les versions 25 et 26 fonctionnent aussi : leur `localStorage` global, qui masquait celui de l'environnement de test, est désactivé pour Vitest dans `vitest.config.ts`. Vérifier avec `node -v`.

### macOS

1. **Outils en ligne de commande d'Apple** (donnent `git`, `make`, un compilateur) : `xcode-select --install`. Un `git` s'installe aussi tout seul au premier appel.
2. **Homebrew** (https://brew.sh), le gestionnaire de paquets utilisé ci-dessous. Sur un Mac Apple Silicon, il s'installe dans `/opt/homebrew` : l'installateur affiche deux commandes à lancer à la fin pour l'ajouter au `PATH`. Ouvrir ensuite un **nouveau** terminal.
3. **Node.js 24** avec `fnm`, qui lit le fichier `.nvmrc` du projet :

   ```bash
   brew install fnm
   echo 'eval "$(fnm env --use-on-cd --shell zsh)"' >> ~/.zshrc
   ```

   Ouvrir un nouveau terminal, puis, dans le dossier du front :

   ```bash
   fnm install   # installe la version de .nvmrc
   fnm use
   node -v       # doit afficher v24.x
   ```

   Sans `fnm` : `brew install node@24`. Cette version n'est pas ajoutée au `PATH` toute seule (Homebrew la garde à part) : ajouter `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"` à `~/.zshrc`. `brew install node` installe la dernière version : elle fonctionne, mais diffère de celle de la CI.
4. **Mode API seulement** :
   - **Docker Desktop** : `brew install --cask docker-desktop`, puis l'ouvrir une fois et attendre « Engine running ». Il doit rester lancé tant que le back sert la base de données.
   - **Python 3.13 ou plus récent** : `brew install python@3.13`. Le `python3` fourni par macOS (outils Apple) est trop ancien : vérifier avec `python3 --version`, et créer l'environnement du back avec `python3.13 -m venv .venv` si besoin.

### Windows et Linux

- **Node.js 24** : https://nodejs.org (Windows), ou `nvm` / `fnm` (Linux), puis `node -v`.
- **Docker** et **Python 3.13+** pour le mode API : l'installation (WSL 2, Docker Desktop, case « Add python.exe to PATH »…) est détaillée dans le README du back, sections « Windows » et « Linux et macOS : installer les outils ».

Vérifier l'ensemble dans un **nouveau** terminal :

```bash
git --version
node -v                  # v24.x
npm -v
docker --version         # mode API seulement
docker compose version   # mode API seulement
python3 --version        # mode API seulement, 3.13 ou plus
```

## Démarrage rapide

### Mode local (sans back)

```bash
git clone https://github.com/DraftDB/draftdb-front.git
cd draftdb-front
npm install
npm run dev
```

L'application est disponible sur `http://localhost:5173`. Sans fichier d'environnement, elle démarre en mode local : les diagrammes restent dans le navigateur.

### Mode API (avec le back)

1. **Démarrer le back** (dépôt [draftdb-back](https://github.com/DraftDB/draftdb-back), à cloner à côté du front). Docker Desktop doit être lancé :

   ```bash
   cd ../draftdb-back
   cp .env.example .env
   docker compose up -d                              # PostgreSQL 16 : schéma et données de test au premier démarrage
   python3 -m venv .venv && source .venv/bin/activate
   python -m pip install -r requirements-dev.txt
   python -m uvicorn app.main:app --reload           # http://127.0.0.1:8000/api/docs
   ```

   Au tout premier démarrage de la base, `/api/health` répond `503` pendant quelques secondes. Le détail (Windows, dépannage) est dans le README du back.
2. **Démarrer le front**, dans un autre terminal :

   ```bash
   cd draftdb-front
   cp .env.example .env.local   # puis adapter les valeurs si besoin
   npm run dev                  # les requêtes /api sont transmises au back par le proxy Vite
   ```

Le back doit répondre sur `http://localhost:8000` (valeur par défaut de `API_PROXY_TARGET`). L'identité utilisée est celle de `VITE_USER_ID` : par défaut, le concepteur des données de test.

## Configuration

Les variables se placent dans `.env.local`, qui n'est pas versionné. Le modèle est `.env.example`.

### Mode API

| Variable | Rôle | Valeur par défaut dans `.env.example` |
| --- | --- | --- |
| `VITE_API_URL` | Active le mode API. Garder `/` : les appels passent par le proxy (même origine), car le back n'active pas CORS. | `/` |
| `API_PROXY_TARGET` | Cible du proxy Vite pour `/api` (`npm run dev` et `npm run preview`). Non exposée au navigateur. | `http://localhost:8000` |
| `VITE_USER_ID` | **Provisoire**, en attendant l'authentification. UUID envoyé dans l'en-tête `X-User-Id`. Il doit exister dans la table `utilisateur` du back, sinon le back renvoie 401. | `00000000-0000-0000-0000-000000000001` (concepteur du seed) |

L'identité peut être changée sans rebuild en définissant `localStorage['draftdb_user_id']` dans le navigateur. Cette valeur passe avant `VITE_USER_ID`. Le relecteur du seed a l'UUID `00000000-0000-0000-0000-000000000002`.

### Options héritées de ChartDB

| Variable | Rôle |
| --- | --- |
| `VITE_HIDE_CHARTDB_CLOUD` | `true` pour masquer les liens vers ChartDB Cloud |

## Mode API DraftDB

### Créer un projet (CU 1.1)

- « Nouveau diagramme » ouvre un formulaire à la place de l'assistant ChartDB : **nom** (obligatoire, 100 caractères max) et **description** (facultative, 500 caractères max). Le dialecte n'est pas demandé, le projet est de type générique.
- Après la réponse du serveur, l'éditeur s'ouvre sur `/diagrams/<id_projet>` avec un schéma vide. **L'UUID du projet sert d'identifiant au diagramme.**
- Si l'appel échoue (réseau, 401, 422…), rien n'est créé en local et un message d'erreur s'affiche.

### Ouvrir un projet (CU 1.6)

- Quand l'éditeur ouvre un diagramme dont l'id est un UUID, il charge le projet depuis le serveur avec `GET /api/projets/{id_projet}`. Cet appel ne fait que lire. C'est le cas en arrivant sur `/diagrams/<id_projet>`, en ouvrant un diagramme depuis « Ouvrir », ou au lancement, quand le dernier projet ouvert est rechargé. Un id qui n'est pas un UUID s'ouvre depuis la copie locale, comme dans ChartDB.
- **Le serveur fait foi.** Sa version est écrite dans le navigateur (IndexedDB) d'un seul coup, puis affichée. Les ids et l'ordre des colonnes sont conservés.
- Si la copie locale est identique à la version du serveur, la mise à jour est silencieuse. Si elle diffère (tables, colonnes, index, relations ; les positions et couleurs ne comptent pas), une boîte propose d'**utiliser la version du serveur** ou de **garder la version locale**. Garder la version locale n'écrit rien.
- En cas de 401, 403 ou 404, le projet n'est pas ouvert, même s'il existe une copie locale : un message s'affiche et l'application revient à l'accueil.
- Si le serveur est injoignable, la copie locale s'ouvre quand il y en a une, avec un avertissement. Sinon, l'application revient à l'accueil.
- Le dernier `numero_sequence` reçu est conservé dans `localStorage['draftdb_numero_sequence:<id_projet>']`.

### Ajouter une table ou une vue (CU 2.1)

- Une boîte demande le nom avant l'envoi. Un nom libre est proposé (`table_N` ou `view_N`). Le nom est refusé s'il est vide, s'il dépasse 63 caractères ou s'il existe déjà dans le même schéma (casse comprise, comme le back).
- L'ajout est **bloquant** : la table n'apparaît sur le canevas qu'après la réponse 201. Un second clic pendant l'envoi est ignoré.
- Une table dupliquée reçoit un nom unique (`x_copy`, `x_copy_2`…).
- Un avertissement du serveur (par exemple une table sans clé primaire) s'affiche sans empêcher la création.

### Modifier une table et ses colonnes (CU 2.2)

- Chaque changement part dans sa propre requête `PATCH /api/projets/{id}/tables/{id_table}`, désignée par `nature` : `renommer_table`, `ajouter_colonne`, `renommer_colonne`, `modifier_colonne` (type, taille, précision, échelle, nullabilité, valeur par défaut, unicité, auto-incrément), `changer_cle_primaire` (liste complète des colonnes de la clé) et `supprimer_colonne`.
- Les requêtes partent l'une après l'autre, dans l'ordre des saisies : le serveur numérote les opérations dans leur ordre d'arrivée. Pour ajouter une colonne à la clé primaire, sa nullabilité part avant la clé ; pour l'en retirer, la clé part d'abord.
- Un changement n'est appliqué à l'écran qu'après l'accord du serveur. En cas de refus (422…), le message du serveur s'affiche et la saisie revient à la valeur enregistrée. Les noms sont envoyés sans espaces autour.
- La suppression d'une colonne se fait en deux appels, comme pour une table (`confirme_suppression=false`, puis `true`). Si la colonne est liée à une clé étrangère ou à un index, la boîte de confirmation liste ces liens. Après l'accord du serveur, les relations et index qui dépendent de la colonne disparaissent avec elle.
- Les avertissements du serveur (table sans clé primaire…) s'affichent sans bloquer la modification.
- Ces modifications **ne peuvent pas être annulées** avec Ctrl+Z, car aucune route du back ne défait une opération. La position, la couleur, les commentaires, l'ordre des colonnes, la collation, `isArray` et les contraintes CHECK restent dans le navigateur.

### Supprimer une table (CU 2.3)

- La suppression se fait en deux appels. Le premier, sans confirmation, n'écrit rien. Si la table a des liens, le serveur répond 409 avec la liste des clés étrangères et des index concernés. Cette liste s'affiche dans une boîte de confirmation.
- Après confirmation, le second appel supprime la table. Elle n'est retirée du canevas qu'après l'accord du serveur, avec ses relations.
- Cette suppression **ne peut pas être annulée** avec Ctrl+Z, car aucune route du back ne restaure une table.

### Relier deux tables par une clé étrangère (CU 2.4)

- La relation part au serveur avec `POST /api/projets/{id}/relations`. Elle n'apparaît qu'après la réponse 201. Un double clic sur la même paire de colonnes n'envoie qu'une requête.
- **Sens de la relation.** Le serveur attend la colonne qui porte la clé étrangère en source et la colonne référencée (clé primaire ou unique) en cible. ChartDB place la clé étrangère selon les cardinalités : l'éditeur retourne la relation avant l'envoi quand elle est côté cible (one → one, le défaut, et one → many). Dans la boîte « Créer une Relation », il faut donc mettre la **clé primaire en « Table Principale / Champ Principal »** et la colonne qui porte la clé étrangère en « Table Référencée / Champ Référencé ». Dans l'autre sens, le serveur refuse : « la colonne cible doit être clé primaire ou unique ».
- **Contrôles faits par le serveur seul.** En mode API, l'éditeur ne vérifie pas la compatibilité des types : des types incompatibles sont acceptés par le serveur avec l'avertissement `TYPE_INCOMPATIBLE`. En mode local, la règle de ChartDB d'origine s'applique (types compatibles seulement).
- Le nom par défaut, `<table>_<colonne>_fk`, est coupé à 63 octets (limite du back).
- Un refus (422) affiche le motif exact du serveur et la boîte reste ouverte. Les avertissements (`TYPE_INCOMPATIBLE`, `RELATION_EN_DOUBLE`, `RELATION_REFLEXIVE`) s'affichent sans empêcher la création.
- La création ne peut pas être annulée avec Ctrl+Z. La modification et la suppression d'une relation n'ont pas encore de route : elles restent dans le navigateur (voir [Limites connues](#limites-connues)).

### Vérifier la cohérence du schéma (CU 2.5)

- Onglet **« Vérifier »** de la barre latérale, bouton **« Vérifier avec le serveur »** : `GET /api/projets/{id}/coherence`. Cette route ne fait que lire ; un relecteur peut aussi la lancer. La vérification n'est jamais lancée en tâche de fond.
- L'éditeur affiche les alertes du serveur telles quelles (code et message), les erreurs avant les avertissements, avec l'état vérifié (`numero_sequence`). Si les deux listes sont vides, il affiche « Aucun problème détecté ». L'éditeur ne contient aucune règle de cohérence.
- Un clic sur une alerte centre la vue sur l'élément concerné : la table (aussi pour une colonne) ou la relation. Une alerte sur un élément que l'éditeur ne connaît pas n'est pas cliquable.
- Le résultat reste affiché tant que le projet est ouvert, même après un changement d'onglet. Dès que le schéma change (noms, types, clés, relations), il est marqué **périmé**, sans être effacé, jusqu'à la prochaine vérification. Ouvrir un autre projet l'efface.
- En cas d'erreur (réseau, 401, 403, réponse inattendue), un message s'affiche et le dernier résultat obtenu reste affiché. En mode local, la vérification n'est pas disponible.

### Importer un dump SQL (CU 1.5)

- Menu **Actions → Importer → Dump SQL (serveur)**, visible seulement en mode API. Le dialogue accepte un fichier `.sql` et propose deux dialectes : PostgreSQL ou MySQL (détecté automatiquement quand c'est possible).
- **Le fichier est analysé dans le navigateur.** Le serveur ne reçoit jamais le fichier : il reçoit le schéma obtenu, le nom, la taille et le dialecte du fichier, et un rapport des instructions non reprises (numéro de ligne, type et raison, sans le texte des instructions). Les lignes propres au client `psql` (`\connect`, `\restrict`…) sont ignorées avant l'analyse.
- Si le projet contient déjà des tables, le serveur répond 409 et l'interface demande de confirmer le remplacement. L'état précédent reste dans l'historique côté serveur.
- Après l'import, le dialogue affiche le nombre d'éléments créés et le rapport des instructions non reprises (200 lignes au plus). Si le serveur a bien importé mais que l'affichage local échoue, un message demande de recharger la page, sans réimporter le fichier.

### Erreurs

Les erreurs du serveur s'affichent dans une notification : réseau injoignable, 401 (utilisateur inconnu), 403, 404, 413 (dump trop gros), 422. Un 409 demande une confirmation (suppression d'une table ou d'une colonne liée, import dans un projet non vide). Pour un 422, le message exact du back est affiché.

## Scripts npm

```bash
npm run dev            # serveur de développement Vite (avec proxy /api)
npm run build          # lint + vérification TypeScript + build de production dans dist/
npm run preview        # sert le build localement (avec proxy /api)
npm run lint           # ESLint, aucun avertissement toléré (lint:fix pour corriger)
npm test               # Vitest en mode watch
npm run test:ci        # Vitest en une passe (utilisé par la CI)
npm run test:coverage  # couverture de tests
npm run test:e2e       # tests de bout en bout Playwright (Firefox) ; test:e2e:ui pour l'interface interactive
```

Un hook Husky lance `npm run lint` avant chaque commit. La CI GitHub Actions (`.github/workflows/ci.yaml`) lance le lint, le build et les tests unitaires, puis les tests E2E contre le vrai back.

### Tests E2E (Playwright)

Premier lancement : `npx playwright install firefox` (télécharge le navigateur, une seule fois). Playwright démarre lui-même le front en mode API sur le port 5173.

```bash
npm run test:e2e                # tests qui simulent l'API (aucun back nécessaire)
E2E_BACK=1 npm run test:e2e     # ajoute les tests « full stack » contre le vrai back
```

Les tests « full stack » (`full-stack.spec.ts`, `tables.spec.ts`, `import-dump.spec.ts`) créent des projets réels. Ils demandent le back sur le port 8000 avec sa base de données de test (voir [Mode API](#mode-api-avec-le-back)), et sont ignorés sans `E2E_BACK=1`.

## Docker

```bash
docker build -t draftdb-front .
docker run -p 8080:8080 draftdb-front
```

L'application est servie par nginx sur `http://localhost:8080`.

Sécurité de l'image :

- nginx tourne sans les droits root (image `nginxinc/nginx-unprivileged`, utilisateur `nginx`), d'où le port **8080** dans le conteneur ;
- nginx envoie les en-têtes `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` et `Strict-Transport-Security` (voir `default.conf.template`). La CSP n'autorise que les scripts de l'origine : tout nouveau domaine externe (polices, images, API) doit y être ajouté ;
- `entrypoint.sh` refuse de démarrer si `HIDE_CHARTDB_CLOUD` contient un caractère qui permettrait de sortir de `/config.js` (`"`, `'`, `\`, `<`, `>`, `;`, `$`, `` ` ``, retour à la ligne).

> **Attention :** l'image Docker actuelle démarre en **mode local**. Le `Dockerfile` ne transmet pas `VITE_API_URL` au build, et la configuration nginx (`default.conf.template`) ne redirige pas `/api` vers le back. Pour un déploiement en mode API, il faut construire le front avec `VITE_API_URL=/` et placer devant un reverse proxy qui transmet `/api/` au back.

## Structure du projet

```
src/
├── lib/api/          # Mode API : client HTTP commun, projets, tables, relations, cohérence, import de dump
├── lib/coherence/    # Repérage des éléments signalés par la vérification de cohérence
├── lib/domain/       # Modèle métier (diagramme, tables, colonnes, relations, règles de nommage)
├── lib/data/         # Import/export SQL (dont l'analyse des dumps et leur rapport)
├── context/          # État global (diagramme courant, dialogues, stockage IndexedDB…)
├── dialogs/          # Boîtes de dialogue (création de projet, nom de table, import de dump…)
├── hooks/            # Hooks React (dont useDeleteTable, useTableNamePrompt, useRemoveField, useCoherence)
├── pages/            # Pages routées, dont l'éditeur (editor-page)
├── components/       # Composants UI (shadcn/ui, Radix UI)
└── i18n/locales/     # Traductions (en.ts est la référence, fr.ts est à jour)
```

Stack : React 18, TypeScript, Vite 7, Tailwind CSS, shadcn/ui, React Flow (`@xyflow/react`), Monaco, Dexie, i18next, Vitest.

## Dépannage

**Plus de 300 tests unitaires échouent avec `Cannot read properties of undefined (reading 'getItem')`** : Node 25 ou plus, sur une branche qui n'a pas encore l'option `--no-experimental-webstorage` dans `vitest.config.ts`. Repartir de `develop` à jour, ou passer à Node 24 (`fnm use`, voir [Installer les outils](#installer-les-outils-une-seule-fois)).

**`node -v` affiche une autre version que 24 après l'installation** : le terminal a été ouvert avant la configuration de `fnm` (ou du `PATH`). En ouvrir un nouveau, puis relancer `fnm use` dans le dossier du front.

**`npm: command not found`, `fnm: command not found` ou `brew: command not found`** : Homebrew n'est pas dans le `PATH`. Relancer les deux commandes affichées à la fin de son installation, puis ouvrir un nouveau terminal.

**`docker: command not found`, ou « Cannot connect to the Docker daemon »** : Docker Desktop n'est pas installé ou pas lancé. L'ouvrir et attendre « Engine running ».

**Erreur `proxy error` / `ECONNREFUSED` sur `/api`, ou notification d'erreur réseau dans l'éditeur** : le back ne tourne pas sur le port 8000. Le lancer, ou changer `API_PROXY_TARGET` dans `.env.local` et relancer `npm run dev`.

**Erreur 401 « Utilisateur inconnu »** : la base du back n'a pas les données de test, ou `VITE_USER_ID` n'est pas un UUID de la table `utilisateur`. Voir le README du back (`docker compose down -v` puis `docker compose up -d` repart d'une base propre, **en effaçant les données locales**).

**Le port 5173 est déjà utilisé** : un autre `npm run dev` tourne encore. L'arrêter (Ctrl+C dans son terminal) ; Playwright, lui, exige ce port exact.

**Les tests E2E ne trouvent pas Firefox** : lancer `npx playwright install firefox`.

**Firefox ne démarre pas, avec « Could not find profile folder »** : la version de Playwright installée est trop ancienne pour ce système (le Firefox de Playwright 1.63 ne démarre pas sur macOS 27). Lancer `npm install` pour obtenir Playwright 1.65 ou plus, puis `npx playwright install firefox`.

## Limites connues

Cette première version n'expose qu'une partie des parcours prévus :

- Il n'y a pas encore de liste des projets du serveur. La boîte « Ouvrir » ne montre que les diagrammes déjà présents dans le navigateur. Pour ouvrir un autre projet, il faut aller sur son URL `/diagrams/<id_projet>`.
- En mode API, seules les actions listées plus haut passent par le serveur. Les autres modifications (position et couleur des tables, index, modification ou suppression d'une relation, zones, notes, types personnalisés…) restent dans le navigateur. À la prochaine ouverture, elles déclenchent la boîte « copie locale / serveur ».
- L'identité est provisoire (`VITE_USER_ID` / en-tête `X-User-Id`), en attendant l'authentification.
- L'image Docker ne gère pas encore le mode API (voir [Docker](#docker)).

## Contribuer

- Une branche et une pull request par modification, vers `develop`.
- Lancer `npm run lint` et `npm run test:ci` avant d'ouvrir une PR.
- Conventions de code et règles de travail : voir [`CLAUDE.md`](CLAUDE.md) et [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Licence

Ce projet est distribué sous licence [GNU Affero General Public License v3.0](LICENSE), comme ChartDB dont il est dérivé. Code d'origine : [chartdb/chartdb](https://github.com/chartdb/chartdb), © ChartDB.
