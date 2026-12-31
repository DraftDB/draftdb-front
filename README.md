# DraftDB — Front

Éditeur web de diagrammes de bases de données, front du projet **DraftDB**.

Ce dépôt est un fork de [ChartDB](https://github.com/chartdb/chartdb) v1.20.1 (licence AGPL-3.0). Il garde toutes les fonctionnalités de ChartDB et ajoute un **mode API** qui relie l'éditeur au back DraftDB (FastAPI) : les projets, les tables et leurs colonnes, les relations, les versions et les imports de dump sont enregistrés côté serveur. L'éditeur sait aussi demander au serveur une vérification de la cohérence du schéma, mais le back ne propose pas encore cette route.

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
- [Intégration continue et livraison](#intégration-continue-et-livraison)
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
| **Créer un compte** (CU 0.1) | Page `/inscription` | `POST /api/auth/inscription` |
| **Se connecter, se déconnecter** (CU 0.2) | Page `/connexion`, menu du compte | `POST /api/auth/connexion`, `rafraichir` et `deconnexion` |
| **Changer son mot de passe** (CU 0.3) | Menu du compte → « Mon compte » (`/compte`) | `PUT /api/auth/mot-de-passe` |
| **Lister ses projets** | Menu du compte → « Mes projets » (`/projets`) | `GET /api/projets` |
| **Créer un projet** (CU 1.1) | « Nouveau » (barre latérale), « Nouveau... » (menu Actions) | `POST /api/projets` |
| **Ouvrir un projet** (CU 1.6) | URL `/diagrams/<id_projet>`, « Ouvrir », dernier projet ouvert | `GET /api/projets/{id}` |
| **Ajouter une table ou une vue** (CU 2.1) | Barre latérale, clic droit sur le canevas | `POST /api/projets/{id}/tables` |
| **Modifier une table et ses colonnes** (CU 2.2) | Nom de la table, ajout, renommage, type, nullabilité, clé primaire et suppression d'une colonne | `PATCH /api/projets/{id}/tables/{id_table}` (un changement par requête) |
| **Supprimer une table** (CU 2.3) | Menu de la table, liste latérale, touche Suppr | `DELETE /api/projets/{id}/tables/{id_table}` |
| **Relier deux tables par une clé étrangère** (CU 2.4) | Bouton « Ajouter une Relation » de l'onglet Refs, lien tracé entre deux colonnes sur le canevas | `POST /api/projets/{id}/relations` |
| **Modifier une relation** (suite du CU 2.4) | Onglet Refs : crayon pour le nom, liste « Cardinalité » | `PUT /api/projets/{id}/relations/{id_relation}` |
| **Supprimer une relation** (suite du CU 2.4) | « Supprimer » dans l'onglet Refs ou sur le lien du canevas, touche Suppr sur un lien sélectionné | `DELETE /api/projets/{id}/relations/{id_relation}` |
| **Vérifier la cohérence du schéma** (CU 2.5) | Onglet « Vérifier » de la barre latérale, bouton « Vérifier avec le serveur » ; un clic sur une alerte centre la vue sur l'élément | `GET /api/projets/{id}/coherence` |
| **Ouvrir une discussion sur une table ou une colonne** (CU 2.8) | Clic droit sur une table du canevas, icône de discussion d'une table ou d'une colonne (canevas et liste latérale), onglet « Discussions » | `GET` et `POST /api/projets/{id}/discussions` |
| **Répondre dans une discussion** (CU 2.9) | Onglet « Discussions », discussion dépliée | `POST /api/projets/{id}/discussions/{id_discussion}/messages` |
| **Clôturer une discussion** (CU 2.10) | « Marquer comme réglée » sous le fil | `POST /api/projets/{id}/discussions/{id_discussion}/cloture` |
| **Rouvrir une discussion** (CU 2.11) | « Rouvrir la discussion » sous un fil réglé | `POST /api/projets/{id}/discussions/{id_discussion}/reouverture` |
| **Lister les participants** (CU 1.2) | Menu Actions → « Participants… » | `GET /api/projets/{id}/participants` |
| **Inviter un participant** (CU 1.2) | Boîte « Participants », formulaire d'invitation | `POST /api/projets/{id}/participants` (responsable du projet seulement) |
| **Modifier les rôles d'un participant** (CU 1.3) | Boîte « Participants », cases Concepteur et Relecteur de la personne | `PATCH /api/projets/{id}/participants/{id_utilisateur}` (responsable du projet seulement) |
| **Transmettre le rôle de responsable** (CU 1.3) | Boîte « Participants », menu « ⋯ » de la personne | `PUT /api/projets/{id}/responsable` (responsable du projet seulement) |
| **Retirer un participant** (CU 1.4) | Boîte « Participants », menu « ⋯ » de la personne | `DELETE /api/projets/{id}/participants/{id_utilisateur}` (responsable du projet seulement) |
| **Importer un dump SQL** (CU 1.5) | Menu Actions → « Importer Base de Données » → « Dump SQL (serveur) » | `POST /api/projets/{id}/import` |
| **Créer une version nommée** (CU 3.1) | Menu Actions → « Créer une version nommée… » | `POST /api/projets/{id}/versions` (responsable du projet seulement) |
| **Consulter une version antérieure** (CU 3.2) | Menu Actions → « Consulter une version antérieure… » | `GET /api/projets/{id}/versions`, puis `GET /api/projets/{id}/versions/{id_version}` |
| **Comparer deux versions** (CU 3.3) | Menu Actions → « Comparer deux versions… » | Les deux lectures du CU 3.2 (et `GET /api/projets/{id}` pour l'état actuel) ; la comparaison est calculée dans le navigateur |
| **Soumettre une version à approbation** (CU 3.4) | Liste des versions (« Consulter une version antérieure… »), bouton « Soumettre à approbation » | `POST /api/projets/{id}/versions/{id_version}/soumission` (concepteurs seulement) |
| **Approuver ou refuser une version** (CU 3.5) | Bouton « Versions à relire » en haut de l'éditeur, ou « Décider » dans la liste des versions | `POST /api/projets/{id}/versions/{id_version}/decision` (relecteurs seulement) |
| **Exporter le schéma en SQL** (CU 3.7) | Menu Actions → « Exporter SQL… » | `POST /api/projets/{id}/scripts/creation` (responsable du projet seulement) |
| **Générer un script de migration** (CU 3.6) | Menu Actions → « Script de migration… » | `POST /api/projets/{id}/scripts/migration` (responsable du projet seulement) |

Le détail de chaque parcours est donné dans la section [Mode API DraftDB](#mode-api-draftdb).

## Deux modes de fonctionnement

Le mode dépend de la variable `VITE_API_URL`, lue au moment du build (ou du lancement de `npm run dev`).

| | Mode local | Mode API |
| --- | --- | --- |
| Condition | `VITE_API_URL` vide ou absente | `VITE_API_URL` renseignée (`/` suffit) |
| Stockage | Navigateur uniquement (IndexedDB) | Back DraftDB, plus une copie dans le navigateur |
| Compte | Aucun, aucun écran de compte | Obligatoire : sans connexion, l'application mène à `/connexion` |
| Comportement | Celui de ChartDB d'origine | Création et ouverture de projet, ajout, modification et suppression de table, création, modification et suppression de relation, vérification de cohérence, import de dump et versions passent par le serveur |

## Installer les outils (une seule fois)

Selon ce que tu veux faire, tu n'as pas besoin de tout installer :

| Pour… | Il faut | Version |
| --- | --- | --- |
| Lancer le front en **mode local** | Git, Node.js, npm | Node.js **24** (voir `.nvmrc`) |
| Lancer le front en **mode API** | Le mode local, plus le back DraftDB : Docker, uv, Python | Docker Desktop récent, uv, Python **3.13** ou plus (voir le README du back) |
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
   - **uv**, qui gère les dépendances du back : `brew install uv`, puis vérifier avec `uv --version`.
   - **Python 3.13 ou plus récent** : le `python3` fourni par macOS (outils Apple) est trop ancien. uv peut installer la bonne version : `uv python install 3.13`. Les versions testées et les autres méthodes d'installation sont dans le README du back.

### Windows et Linux

- **Node.js 24** : https://nodejs.org (Windows), ou `nvm` / `fnm` (Linux), puis `node -v`.
- **Docker**, **uv** et **Python 3.13+** pour le mode API : l'installation (WSL 2, Docker Desktop, uv, case « Add python.exe to PATH »…) est détaillée dans le README du back, sections « Windows » et « Linux et macOS : installer les outils ».

Vérifier l'ensemble dans un **nouveau** terminal :

```bash
git --version
node -v                  # v24.x
npm -v
docker --version         # mode API seulement
docker compose version   # mode API seulement
uv --version             # mode API seulement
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
   docker compose up -d     # PostgreSQL 16 : schéma et données de test au premier démarrage
   uv sync --all-groups     # dépendances du back (pyproject.toml, uv.lock), outils de développement compris
   uv run fastapi dev       # Swagger sur http://127.0.0.1:8000/api/docs
   ```

   Au tout premier démarrage de la base, `/api/health` répond `503` pendant quelques secondes. Le détail (Windows, dépannage) est dans le README du back.
2. **Démarrer le front**, dans un autre terminal :

   ```bash
   cd draftdb-front
   cp .env.example .env.local   # puis adapter les valeurs si besoin
   npm run dev                  # les requêtes /api sont transmises au back par le proxy Vite
   ```

Le back doit répondre sur `http://localhost:8000` (valeur par défaut de `API_PROXY_TARGET`). L'application s'ouvre sur la page de connexion : créer un compte, ou utiliser un compte de développement des données de test (`responsable`, `relecteur` ou `etranger`, voir le README du back).

## Configuration

Les variables se placent dans `.env.local`, qui n'est pas versionné. Le modèle est `.env.example`.

### Mode API

| Variable | Rôle | Valeur par défaut dans `.env.example` |
| --- | --- | --- |
| `VITE_API_URL` | Active le mode API. Garder `/` : les appels passent par le proxy (même origine), car le back n'active pas CORS. | `/` |
| `API_PROXY_TARGET` | Cible du proxy Vite pour `/api` (`npm run dev` et `npm run preview`). Non exposée au navigateur. | `http://localhost:8000` |

### Options héritées de ChartDB

| Variable | Rôle |
| --- | --- |
| `VITE_HIDE_CHARTDB_CLOUD` | `true` pour masquer les liens vers ChartDB Cloud |

## Mode API DraftDB

### Créer un projet (CU 1.1)

- « Nouveau » (barre latérale) ou « Nouveau... » (menu Actions) ouvre un formulaire à la place de l'assistant ChartDB : **nom** (obligatoire, 100 caractères max) et **description** (facultative, 500 caractères max). Le dialecte n'est pas demandé, le projet est de type générique.
- Après la réponse du serveur, l'éditeur s'ouvre sur `/diagrams/<id_projet>` avec un schéma vide. **L'UUID du projet sert d'identifiant au diagramme.**
- Si l'appel échoue (réseau, 401, 422…), rien n'est créé en local et un message d'erreur s'affiche.

### Créer un compte, se connecter (CU 0.1 et 0.2)

- Toutes les pages demandent un compte, sauf `/connexion` et `/inscription`. Sans connexion, l'application mène à `/connexion?retour=<page demandée>`, et y revient ensuite. Seul un chemin de l'application est accepté comme retour (`src/lib/auth/retour.ts`) ; sinon, on arrive sur « Mes projets ».
- `/inscription` : **login** (obligatoire, 50 caractères max), **mot de passe** (12 à 128 caractères) et confirmation, qui reste dans le navigateur. Le compte créé est aussitôt connecté.
- Après plusieurs échecs, le serveur bloque le compte pour un temps : la page affiche l'heure de fin. « Trop de tentatives » sans heure vient de nginx, qui limite le débit : le compte n'est pas bloqué, il suffit d'attendre quelques secondes.
- **Où sont les jetons.** Le jeton d'accès (JWT, courte durée) reste en mémoire : il n'est jamais écrit dans le navigateur ni dans une URL. Le refresh token est dans un cookie `HttpOnly`, que le JavaScript ne peut pas lire et que le navigateur n'envoie qu'à `/api/auth`. C'est grâce à lui que l'on reste connecté après un rechargement.
- **Rafraîchissement.** Quand le serveur refuse le jeton d'accès (401), le front en demande un nouveau puis relance la requête, une seule fois. Un seul rafraîchissement part à la fois, tous onglets compris. S'il est refusé, retour à la connexion. Si le serveur est injoignable (réseau, 502, 503, 504), l'utilisateur **reste connecté** ; au chargement, un écran propose « Réessayer ».
- **Déconnexion** : elle vaut pour tous les onglets. Si le serveur ne répond pas, la session est quand même vidée ici, mais la page de connexion prévient que la connexion reste ouverte côté serveur et propose de réessayer.
- **Copies locales.** Quand un autre compte que le dernier se connecte, les copies des projets du serveur (id UUID) sont supprimées du navigateur, **avec les modifications restées seulement locales** (index, zones, notes…). Les diagrammes locaux sont gardés. Seul l'identifiant du dernier compte est stocké (`localStorage['draftdb_dernier_compte']`).

### Changer son mot de passe (CU 0.3)

- « Mon compte » demande le mot de passe actuel, le nouveau et sa confirmation. Le nouveau doit être différent de l'actuel.
- Après le changement, on reste connecté ici ; les autres connexions du compte sont fermées par le serveur.

### Mes projets

- `/projets` liste les projets où le compte est responsable, concepteur ou relecteur, du plus récent au plus ancien. Un clic ouvre le projet ; « Nouveau projet » ouvre la boîte de création.

### Gérer les participants (CU 1.2 à 1.4)

- Menu **Actions → « Participants… »**, visible en mode API pour un projet du serveur (id UUID). La boîte charge la liste avec `GET /api/projets/{id}/participants` : le responsable d'abord, puis les autres, dans l'ordre du serveur. La ligne du compte connecté porte « (vous) ». Si la liste ne charge pas, un bouton « Réessayer » est proposé.
- Seul le **responsable du projet** peut agir. Les autres participants voient la même liste, avec les rôles en badges et sans aucune commande. Dans tous les cas, c'est le serveur qui contrôle les droits (403).
- **Inviter** : on saisit le **login** exact de la personne (50 caractères max) et on coche un ou deux rôles, **concepteur** et **relecteur**. Sans login ou sans rôle, le champ manquant est signalé et rien n'est envoyé. La personne est ajoutée sans avoir à accepter : elle voit le projet à sa prochaine ouverture de « Mes projets ». Un login inconnu (422 `UTILISATEUR_INCONNU`) ou une personne déjà présente (409 `DEJA_PARTICIPANT`) est signalé sous le login, et la saisie est gardée.
- **Modifier les rôles** : un clic sur une case enregistre aussitôt, y compris sur sa propre ligne. Il faut au moins un rôle : la dernière case cochée d'une ligne est bloquée. Pour échanger deux rôles, cocher le nouveau avant de décocher l'ancien.
- **Transmettre le rôle de responsable** (menu « ⋯ » d'une autre personne) : après confirmation, on ne peut plus gérer les participants ni créer de version, mais on reste concepteur du projet. La boîte passe en lecture seule. La confirmation est faite par le front : un seul appel part, avec `confirme_transmission: true`.
- **Retirer** (même menu) : après confirmation, la personne perd aussitôt l'accès au projet. Ses contributions sont conservées et elle peut être invitée de nouveau. Le responsable ne peut pas être retiré : il doit d'abord transmettre son rôle.
- Une seule écriture à la fois, abandonnée après 15 secondes sans réponse. La boîte ne peut pas être fermée pendant ce temps. Après chaque envoi au serveur, réussi ou non, la liste est relue : elle montre l'état du serveur.
- Les erreurs s'affichent dans la boîte.
- La liste ouverte se met à jour seule quand quelqu'un d'autre la change (voir [Temps réel](#temps-réel-ex-02)).

### Temps réel (EX-02)

Quand un projet du serveur est ouvert, l'éditeur garde un WebSocket ouvert sur `/api/projets/{id_projet}/temps-reel`. Les écritures passent toujours par les routes REST. L'éditeur n'envoie par le WebSocket que ce qui n'est pas enregistré : gestes, curseur et sélection.

- La barre du haut montre les **personnes en ligne** (une pastille par personne, même avec plusieurs onglets) et l'état : « En direct » ou « Reconnexion… ». Un clic donne les noms et les rôles.
- Une boîte Participants ouverte est relue à chaque invitation, changement de rôle, transmission ou retrait.
- Quand une version est soumise (message `version`), les relecteurs connectés reçoivent une notification ; quand elle est décidée, ce sont les concepteurs et le responsable. Dans les deux cas, les listes de versions affichées sont relues (voir [CU 3.4](#soumettre-une-version-à-approbation-cu-34) et [CU 3.5](#approuver-ou-refuser-une-version-cu-35)).
- Une personne dont les rôles changent, ou qui devient responsable, reçoit une notification. Une personne retirée revient à « Mes projets », avec l'explication.
- Le jeton d'accès part dans le premier message, jamais dans l'URL.
- Après une coupure, la reconnexion est automatique : après 1 s, 2 s, 4 s… 30 s au plus, avec une part aléatoire pour que tous les navigateurs ne reviennent pas ensemble.
- En mode local, aucun WebSocket n'est ouvert.

**Le schéma en direct.** Les tables, colonnes et relations ajoutées, modifiées ou supprimées par les autres apparaissent sans recharger. Une notification s'affiche seulement quand quelqu'un d'autre supprime une table ou importe un dump.

- Chaque opération du serveur a un `numero_sequence`. L'éditeur applique la suivante, ignore celles déjà vues (dont l'écho de ses propres modifications) et relit le projet si un numéro manque depuis 2 s, après un import, ou si le serveur est en avance au retour d'une coupure.
- Le nom et les colonnes viennent du serveur. Ce qui n'y est pas envoyé reste propre à chaque éditeur : commentaires, index, ordre des colonnes, zones, notes.
- Si deux personnes changent la même chose, la dernière écriture reçue par le serveur gagne.
- Une modification du schéma, d'un autre ou de soi, retire de l'historique ce que `Ctrl+Z` ne sait défaire qu'en remettant un état complet des tables : cela effacerait le travail d'un autre. Les déplacements, largeurs et couleurs restent annulables. Une relecture complète du projet (coupure, import) vide tout l'historique.
- **Schéma en pause** : quand l'éditeur montre autre chose que la version du serveur (copie locale gardée, serveur injoignable à l'ouverture, DBML validé, import SQL ou DBML local, diagramme effacé), il n'applique plus rien. L'état remplace « En direct ». Rouvrir le projet et choisir la version du serveur relance le direct.

**Déplacements, curseurs et sélections.**

- Au relâchement d'une table, sa place part dans un seul `PATCH /api/projets/{id}/disposition`, comme sa largeur et sa couleur. En cas de refus, elle revient à la place enregistrée, avec un message. « Organiser automatiquement » agit donc pour tout le monde.
- Pendant le geste, sa position est envoyée aux autres, au plus une fois toutes les 50 ms et sans être enregistrée. Si le geste est abandonné ou la connexion coupée, la table revient à sa place chez eux, en 5 s au plus.
- Si deux personnes déplacent la même table, le dernier relâchement gagne. `Ctrl+Z` ne ramène pas une table qu'un autre a déplacée depuis.
- Le curseur des autres s'affiche avec leur nom et leur couleur, et disparaît après 5 s sans bouger. La table qu'ils ont sélectionnée est entourée. Rien de cela n'apparaît sur une image exportée.
- Un relecteur voit tout mais ne déplace, n'élargit et ne colore aucune table : le serveur réserve la disposition aux concepteurs.

Le code est dans `src/lib/temps-reel/` (connexion, ordre des opérations, fusion, disposition, messages éphémères, sans React), `src/context/temps-reel-context/`, `src/context/collaboration-context/` et `src/context/chartdb-context/use-schema-en-direct.ts`.

### Prise de main (CU 2.6 et 2.7)

Un concepteur peut demander à être seul à modifier le schéma. Le bouton en forme de main, en haut de l'éditeur, dit qui a la main et propose les actions possibles. L'icône est seule dans une fenêtre étroite.

| Qui | Peut |
|---|---|
| Concepteur | demander la main, annuler sa demande, rendre la main |
| Responsable | accepter ou refuser une demande, retirer la main ; la prendre aussitôt s'il est concepteur |
| Relecteur | voir qui a la main |

- Une demande ne bloque rien. Dès que quelqu'un a la main, l'éditeur des autres passe en **lecture seule**, responsable compris (RG-29) : plus d'ajout, de modification, de déplacement, d'import ni d'annulation. Les changements continuent d'arriver en direct.
- Le serveur refuse de toute façon ces écritures (409 `MAIN_DETENUE`) : l'éditeur affiche alors qui a la main.
- Recharger la page ne fait pas perdre la main. Après 30 s sans aucun onglet connecté, le serveur la libère.
- L'état vient du canal temps réel (`auth_ok`, `main_modifiee`), jamais de la réponse aux requêtes : il arrive ainsi dans l'ordre des changements. Un serveur sans cette fonction n'envoie pas d'état : le bouton n'apparaît pas.

Le code est dans `src/lib/api/main-api.ts` (requêtes), `src/lib/temps-reel/main.ts` (verrou et annonces), `src/pages/editor-page/top-navbar/prise-de-main.tsx` (bouton). Le verrou est `verrouillerSchema`, dans `chartdb-context`.

### Ouvrir un projet (CU 1.6)

- Quand l'éditeur ouvre un diagramme dont l'id est un UUID, il charge le projet depuis le serveur avec `GET /api/projets/{id_projet}`. Cet appel ne fait que lire. C'est le cas en arrivant sur `/diagrams/<id_projet>`, en ouvrant un diagramme depuis « Ouvrir », ou au lancement, quand le dernier projet ouvert est rechargé. Un id qui n'est pas un UUID s'ouvre depuis la copie locale, comme dans ChartDB.
- **Le serveur fait foi.** Sa version est écrite dans le navigateur (IndexedDB) d'un seul coup, puis affichée. Les ids et l'ordre des colonnes sont conservés.
- Si la copie locale est identique à la version du serveur, la mise à jour est silencieuse. Si elle diffère (tables, colonnes, index, relations ; les positions et couleurs ne comptent pas), une boîte propose d'**utiliser la version du serveur** ou de **garder la version locale**. Garder la version locale n'écrit rien.
- En cas de 403 ou 404, le projet n'est pas ouvert, même s'il existe une copie locale : un message s'affiche et l'application revient à l'accueil. Si la session est finie (401), l'application mène à la connexion, puis revient au projet.
- Si le serveur est injoignable, la copie locale s'ouvre quand il y en a une, avec un avertissement. Sinon, l'application revient à l'accueil.
- Le dernier `numero_sequence` reçu est conservé dans `localStorage['draftdb_numero_sequence:<id_projet>']`.
- La description du projet reçue du serveur est gardée dans `localStorage['draftdb_projet_description:<id_projet>']`, car le diagramme de ChartDB n'a pas de champ description. Son début s'affiche à côté du nom du projet (en entier au survol). Le bouton **« Détails du projet »** de la barre du haut ouvre un panneau : nom, description, type de base, dates de création et de dernière modification, nombre de tables et de relations, identifiant.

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
- Ces modifications **ne peuvent pas être annulées** avec Ctrl+Z, car aucune route du back ne défait une opération. Les commentaires, l'ordre des colonnes, la collation, `isArray` et les contraintes CHECK restent dans le navigateur.

### Supprimer une table (CU 2.3)

- La suppression se fait en deux appels. Le premier, sans confirmation, n'écrit rien. Si la table a des liens, le serveur répond 409 avec la liste des clés étrangères et des index concernés. Cette liste s'affiche dans une boîte de confirmation.
- Après confirmation, le second appel supprime la table. Elle n'est retirée du canevas qu'après l'accord du serveur, avec ses relations.
- Cette suppression **ne peut pas être annulée** avec Ctrl+Z, car aucune route du back ne restaure une table.

### Relier deux tables par une clé étrangère (CU 2.4)

- La relation part au serveur avec `POST /api/projets/{id}/relations`. Elle n'apparaît qu'après la réponse 201. Un double clic sur la même paire de colonnes n'envoie qu'une requête.
- **Sens de la relation.** Le serveur attend la colonne qui porte la clé étrangère en source et la colonne référencée (clé primaire ou unique) en cible. ChartDB place la clé étrangère selon les cardinalités : l'éditeur retourne la relation avant l'envoi quand elle est côté cible (one → one, le défaut, et one → many). Dans la boîte « Créer une Relation », il faut donc mettre la **clé primaire en « Table Principale / Champ Principal »** et la colonne qui porte la clé étrangère en « Table Référencée / Champ Référencé ». Dans l'autre sens, le serveur refuse : « la colonne cible doit être clé primaire ou unique ».
- **Contrôles faits par le serveur seul.** En mode API, l'éditeur ne vérifie pas la compatibilité des types : des types incompatibles sont acceptés par le serveur avec l'avertissement `TYPE_INCOMPATIBLE`. En mode local, la règle de ChartDB d'origine s'applique (types compatibles seulement).
- Le nom par défaut reprend les deux bouts de la relation, clé étrangère d'abord : `<table FK>_<colonne FK>_<table référencée>_<colonne référencée>_fk` (par exemple `commandes_client_id_clients_id_fk`). Au-delà de 63 octets (limite du back), il est coupé et reçoit une empreinte de 8 caractères avant `_fk`. En mode API, le back refusant un nom déjà pris dans le projet, une deuxième relation entre les mêmes colonnes reçoit `_2`, la suivante `_3`, etc.
- Un refus (422) affiche le motif exact du serveur et la boîte reste ouverte. Les avertissements (`TYPE_INCOMPATIBLE`, `RELATION_EN_DOUBLE`, `RELATION_REFLEXIVE`) s'affichent sans empêcher la création.
- **Suppression** : « Supprimer » dans l'onglet Refs ou sur le lien du canevas, ou touche Suppr sur un lien sélectionné, envoie `DELETE /api/projets/{id}/relations/{id_relation}`. Un seul appel, sans confirmation. La relation n'est retirée du canevas qu'après l'accord du serveur. Si le serveur répond qu'elle n'existe plus dans le projet (404 avec un motif), elle est retirée sans message. En cas d'erreur (réseau, 401, 403, route absente du serveur), un message indique que rien n'a été modifié et la relation reste affichée.
- **Modification** : renommer une relation ou changer ses cardinalités dans l'onglet Refs envoie `PUT /api/projets/{id}/relations/{id_relation}`. La relation ne change à l'écran qu'après l'accord du serveur ; en cas de refus, l'ancienne valeur revient avec le motif. Passer en « Plusieurs à Plusieurs » retire la clé étrangère, revenir en arrière la recrée : un avertissement le dit (`CLE_ETRANGERE_RETIREE`, `CLE_ETRANGERE_AJOUTEE`).
- Une modification ne peut pas relier d'autres colonnes, ni passer la clé étrangère de l'autre côté : le serveur refuse (422). Il faut supprimer la relation, puis en créer une autre.
- La création, la modification et la suppression ne peuvent pas être annulées avec Ctrl+Z.

### Vérifier la cohérence du schéma (CU 2.5)

- Onglet **« Vérifier »** de la barre latérale, bouton **« Vérifier avec le serveur »** : `GET /api/projets/{id}/coherence`. Cette route ne modifie jamais le schéma et inscrit la vérification au journal d'activité ; un relecteur peut aussi la lancer. La vérification n'est jamais lancée en tâche de fond.
- **Erreurs** (le script SQL échouerait) : `NOM_EN_DOUBLE`, `TYPE_INCOMPATIBLE`, `CIBLE_NON_UNIQUE`. **Avertissements** : `TABLE_SANS_CLE_PRIMAIRE`, `NOM_RESERVE`, `NOM_A_PROTEGER`, `TYPE_DIFFERENT`, `RELATION_EN_DOUBLE`, `TYPE_INCONNU`, `COLONNE_ORPHELINE` (une colonne sans clé, relation ni index).
- L'éditeur affiche les alertes du serveur telles quelles (code et message), les erreurs avant les avertissements, avec l'état vérifié (`numero_sequence`). Si les deux listes sont vides, il affiche « Aucun problème détecté ». L'éditeur ne contient aucune règle de cohérence.
- Un clic sur une alerte centre la vue sur l'élément concerné : la table (aussi pour une colonne) ou la relation. Une alerte sur un élément que l'éditeur ne connaît pas n'est pas cliquable.
- Le résultat reste affiché tant que le projet est ouvert, même après un changement d'onglet. Dès que le schéma change (noms, types, clés, relations), il est marqué **périmé**, sans être effacé, jusqu'à la prochaine vérification. Ouvrir un autre projet l'efface.
- En cas d'erreur (réseau, 401, 403, réponse inattendue), un message s'affiche et le dernier résultat obtenu reste affiché. En mode local, la vérification n'est pas disponible.

### Discussions (CU 2.8 à 2.11)

Une table ou une colonne peut porter des fils de discussion. L'onglet **« Discussions »** de la barre latérale les montre tous, les plus récents d'abord ; une icône signale chaque élément discuté, sur le canevas et dans la liste des tables. En mode local, rien de cela n'apparaît.

- **Ouvrir** : clic droit sur une table → « Ouvrir une discussion », ou l'icône de discussion d'une table ou d'une colonne (au survol sur le canevas). Le panneau s'ouvre sur l'élément, le curseur dans le formulaire. `Ctrl` ou `⌘` + `Entrée` envoie. Un message a de 1 à 2000 caractères.
- **Répondre** : déplier une discussion, écrire sous le fil. On ne répond pas à une discussion réglée (409 `DISCUSSION_REGLEE`) ; si elle est réglée pendant la saisie, le texte reste affiché. On répond encore quand l'élément a été supprimé (RG-25).
- **Marquer comme réglée** : la décision est facultative, mais recommandée. Elle est mise en avant dans le fil et sur la carte repliée. L'icône de l'élément change quand toutes ses discussions sont réglées. Une discussion réglée reste consultable : des boutons filtrent « Toutes », « En cours » et « Réglées ».
- **Rouvrir** : la raison est facultative. La décision reste visible dans le fil, et on peut de nouveau répondre. Si quelqu'un d'autre règle ou rouvre la discussion pendant la saisie, le texte reste affiché, avec l'explication.
- **Tout participant** peut écrire, même relecteur et même quand quelqu'un d'autre a la main (RG-29) : la lecture seule de l'éditeur ne concerne que le schéma.
- Un clic sur l'icône d'un élément discuté montre ses discussions ; la cible d'une discussion centre la vue sur sa table.
- Une discussion suit son élément par son identifiant : elle affiche son nom actuel. Si l'élément est supprimé, elle reste dans le panneau, avec « Élément supprimé ».
- **En direct** : le message `discussion` du canal temps réel contient la discussion entière. La liste est relue à l'ouverture du projet et à chaque connexion au canal. Comme chaque changement ajoute un message et que rien n'est retiré, l'éditeur garde toujours la version la plus longue d'un fil, quel que soit l'ordre d'arrivée.
- **La saisie n'est jamais perdue** par un message reçu, un changement d'onglet ou un envoi refusé. Elle vit en mémoire : fermer ou recharger le projet l'efface.
- Les textes du serveur sont affichés comme du texte brut, sans HTML ni Markdown.

Le code est dans `src/lib/api/discussions-api.ts` (requêtes), `src/lib/discussions/` (état et saisies, sans React), `src/context/discussions-context/`, `src/pages/editor-page/side-panel/discussions-section/` (panneau) et `src/pages/editor-page/discussion-button/` (icônes). L'état est hors de React : un message reçu ne redessine que le panneau et les icônes dont le nombre change, pas le canevas.

### Importer un dump SQL (CU 1.5)

- Menu **Actions → Importer Base de Données → Dump SQL (serveur)**, visible seulement en mode API. Le dialogue accepte un fichier `.sql` et propose deux dialectes : PostgreSQL ou MySQL (détecté automatiquement quand c'est possible).
- **Le fichier est analysé dans le navigateur.** Le serveur ne reçoit jamais le fichier : il reçoit le schéma obtenu, le nom, la taille et le dialecte du fichier, et un rapport des instructions non reprises (numéro de ligne, type et raison, sans le texte des instructions). Les lignes propres au client `psql` (`\connect`, `\restrict`…) sont ignorées avant l'analyse.
- Si le projet contient déjà des tables, le serveur répond 409 et l'interface demande de confirmer le remplacement. L'état précédent reste dans l'historique côté serveur.
- Après l'import, le dialogue affiche le nombre d'éléments créés et le rapport des instructions non reprises (200 lignes au plus). Si le serveur a bien importé mais que l'affichage local échoue, un message demande de recharger la page, sans réimporter le fichier.

### Versions : points communs (CU 3.1 à 3.3)

- Les trois entrées du menu **Actions** (« Créer une version nommée… », « Consulter une version antérieure… », « Comparer deux versions… ») n'apparaissent qu'en mode API, pour un projet du serveur (id UUID).
- Les requêtes de versions restent sur la même origine que la page, sans cookies ni redirections. Elles portent le jeton d'accès (`Authorization: Bearer`) ; sans session, rien n'est envoyé. Chaque requête est abandonnée après 15 secondes. La seule relance automatique suit un rafraîchissement du jeton (401).
- Les messages d'erreur sont affichés dans la boîte elle-même : 401, 403, 404 (version, projet ou route introuvable), 422 (avec le message du serveur), erreur du serveur, réseau, délai dépassé, réponse non valide.

### Créer une version nommée (CU 3.1)

- Menu **Actions → « Créer une version nommée… »**. Le formulaire demande un **nom** (obligatoire, 100 caractères max) et une **description** (obligatoire, 500 caractères max). Les espaces de bord sont retirés. Les caractères de contrôle, les marques de sens d'écriture et les espaces invisibles sont refusés.
- La boîte rappelle que la version fige l'état **enregistré sur le serveur** : les modifications faites seulement dans le navigateur (index, zones, notes…) n'y figurent pas.
- `POST /api/projets/{id}/versions` avec `{ nom, description }`. Un seul envoi à la fois : un double clic ne crée qu'une version. La boîte ne peut pas être fermée pendant l'envoi.
- Seul le **responsable du projet** peut créer une version : le serveur répond 403 aux autres, et la boîte affiche « Seul le responsable du projet peut créer une version nommée. ». Un 422 (nom déjà pris dans le projet…) affiche le message du serveur.
- En cas de succès, une notification « Version créée » donne le numéro et le nom de la version, et la boîte se ferme.
- Si la réponse n'arrive pas ou n'est pas claire (réseau, délai, erreur du serveur, réponse non valide), la boîte ajoute : « Le résultat est incertain : consultez l'historique des versions avant de réessayer. »

### Consulter une version antérieure (CU 3.2)

- Menu **Actions → « Consulter une version antérieure… »**. La liste est relue à chaque ouverture avec `GET /api/projets/{id}/versions`, sans les diagrammes. Une version nommée s'affiche par son nom ; une version automatique par « Version automatique » et sa date. Sans version : « Ce projet n'a encore aucune version. ». En cas d'erreur, un bouton « Réessayer » relance la lecture.
- Le bouton **« Consulter »** charge la version avec `GET /api/projets/{id}/versions/{id_version}` (le back inscrit cette consultation au journal du projet).
- La version s'affiche **en lecture seule**, en plein écran à la place de l'éditeur : le canevas, avec le nom de la version et « Lecture seule » en haut. La croix « Fermer la version » ou la touche Échap ramène à l'éditeur.
- Le bouton **« Discussions »** et les icônes du canevas montrent les discussions telles qu'elles étaient à la date de la version (EX-13), avec `GET /api/projets/{id}/discussions?id_version=<id_version>`. On ne peut ni y répondre, ni les régler, ni les rouvrir. L'import JSON donne de nouveaux identifiants aux éléments affichés : l'éditeur fait la correspondance.
- Le diagramme figé reste **en mémoire** : il n'est jamais écrit dans le navigateur (ni IndexedDB, ni `localStorage`) et ne touche pas au schéma courant. Il passe par l'import JSON de ChartDB avant l'affichage ; s'il est illisible, la vue affiche « Cette version ne peut pas être affichée. ».

### Comparer deux versions (CU 3.3)

- Menu **Actions → « Comparer deux versions… »**. On choisit une « Première version » et une « Deuxième version » parmi les versions du projet ou **« État actuel »** (l'état du projet sur le serveur au moment de la demande, pas la copie locale). Un bouton échange les deux choix.
- **Aucune route dédiée** : le front relit les deux côtés en même temps, avec `GET /api/projets/{id}/versions/{id_version}` pour une version et `GET /api/projets/{id}` pour l'état actuel. Si l'une des lectures échoue, l'autre est annulée et rien n'est affiché. Choisir deux fois la même version affiche « Choisissez deux versions différentes. » sans appel au serveur.
- **La comparaison est calculée dans le navigateur.** La plus ancienne sert de base (ordre du `numero_sequence`, puis de la date ; l'état actuel est toujours le plus récent). Si les choix ont été remis dans l'ordre, un message le signale.
- Tables, colonnes, index et relations sont associés par identifiant : un élément renommé est « modifié », pas supprimé puis ajouté. La position, la largeur et la couleur d'une table ne comptent pas.
- Le résultat montre les deux schémas côte à côte, en lecture seule, avec les tables en couleur (vert : ajoutée, rouge : supprimée, orange : modifiée). L'onglet **« Différences »** résume les éléments ajoutés, supprimés et modifiés, puis liste chaque changement (attribut, valeur avant → après). L'onglet **« Description »** reprend la date et la description de chaque version.
- Rien n'est conservé : ni les schémas, ni le résultat ne sont écrits. Un schéma illisible affiche « Ces versions ne peuvent pas être comparées : un des schémas est illisible. ».

### Soumettre une version à approbation (CU 3.4)

- La liste des versions (menu **Actions → « Consulter une version antérieure… »**) affiche le statut de chaque version nommée : brouillon, en attente, approuvée ou refusée (RG-19). Pour une version soumise, elle dit par qui et quand.
- Un **concepteur** voit « Soumettre à approbation » sur chaque version nommée au brouillon. La version passe « En attente ». Une version automatique ne se soumet pas.
- Refus du serveur (409), expliqués dans la boîte : le projet n'a aucun relecteur (`AUCUN_RELECTEUR`), ou le statut vient de changer (`STATUT_INVALIDE`) ; la liste est alors relue.
- **Les relecteurs** voient en haut de l'éditeur un bouton avec le nombre de versions à relire ; un clic en donne la liste. Il n'apparaît que s'il y en a. S'ils sont connectés au moment de la demande, une notification les prévient aussi.
- Le message temps réel `version` ne sert qu'à prévenir et à relire : la liste affichée vient toujours de `GET /api/projets/{id}/versions`.

Le code est dans `src/lib/api/version-workflow.ts`, `src/dialogs/consult-version-dialog/` et `src/pages/editor-page/top-navbar/pending-versions.tsx`.

### Approuver ou refuser une version (CU 3.5)

- Un **relecteur** ouvre la demande depuis « Versions à relire » (en haut de l'éditeur) ou avec « Décider » dans la liste des versions.
- **Comparer avec la précédente version approuvée** se fait en un clic : la boîte du CU 3.3 s'ouvre par-dessus, comparaison déjà lancée, et le motif saisi est gardé. La précédente est la version approuvée dont le numéro est le plus proche avant celui de la version à relire. S'il n'y en a pas, la boîte le dit et propose de consulter les versions.
- Le **motif** (1000 caractères max) est obligatoire pour refuser, facultatif pour approuver. Une décision ne se modifie pas (RG-20).
- La décision, son auteur, sa date et son motif s'affichent dans la liste des versions, pour tous les participants.
- Si un autre relecteur a décidé avant (409 `STATUT_INVALIDE`), la boîte le dit et montre sa décision.

Le code est dans `src/dialogs/decide-version-dialog/` et `src/lib/api/version-workflow.ts`.

### Exporter le schéma en SQL (CU 3.7)

- Pour un projet du serveur, menu **Actions → « Exporter SQL… »**. Le responsable choisit une version ou **« État actuel »**, puis **MySQL** ou **PostgreSQL** (le SGBD du projet est proposé d'office s'il en fait partie).
- **Le script vient toujours du serveur**, qui le conserve avec la version qu'il décrit (RG-22) : tout fichier livré est retrouvable. L'export SQL calculé dans le navigateur n'est donc pas proposé pour ces projets. Il reste inchangé en mode local et pour un diagramme qui n'est pas sur le serveur.
- Exporter l'état actuel crée d'abord une version automatique. Ce qui n'existe que dans le navigateur (index, zones, notes…) n'est pas dans le script.
- La boîte affiche les avertissements du serveur, un aperçu du script et un bouton de téléchargement. Le contenu et le nom du fichier (`nom_fichier`) sont gardés exactement tels que reçus.
- Un autre participant peut ouvrir la boîte : elle lui explique que seul le responsable peut exporter.
- Un schéma vide ou incohérent est refusé (422) ; dans le second cas, chaque erreur est listée. La demande est abandonnée après 60 secondes, ou à la fermeture de la boîte.

Le code est dans `src/lib/api/scripts.ts`, `src/dialogs/export-script-dialog/` et `src/dialogs/common/` (choix de la version et du SGBD, résultat).

### Générer un script de migration (CU 3.6)

- Pour un projet du serveur, menu **Actions → « Script de migration… »**. Le responsable choisit la version de départ, la version d'arrivée et le SGBD. Par défaut, la migration va de l'avant-dernière version approuvée à la dernière.
- **L'arrivée est toujours une version approuvée** (EX-15) : les autres ne sont pas proposées. Le départ peut être n'importe quelle version du projet. Sans version approuvée, la boîte explique comment en obtenir une.
- **Les pertes sont montrées avant** (EX-04). S'il y en a, le serveur ne génère rien et les liste (409 `PERTES_A_CONFIRMER`). « Confirmer les pertes et générer » renvoie la demande avec `pertes_confirmees: true`. Changer une version ou le SGBD annule cette confirmation. Une liste de pertes illisible fait refuser la réponse.
- Le résultat s'affiche comme pour l'export SQL, avec la liste des pertes. DraftDB n'exécute jamais le script.

Le code est dans `src/dialogs/migration-script-dialog/` et `src/lib/api/scripts.ts`.

### Erreurs

Les erreurs du serveur s'affichent dans une notification (sauf pour les versions et les participants, dont les erreurs restent dans la boîte ouverte) : réseau injoignable, 401 (session expirée), 403, 404, 413 (dump trop gros), 422. Un 409 demande une confirmation (suppression d'une table ou d'une colonne liée, import dans un projet non vide), sauf pour les participants, où il signale une personne déjà présente ou un responsable qui ne peut pas être retiré. Pour un 422, le message exact du back est affiché.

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

Un hook Husky lance `npm run lint` avant chaque commit. La CI est décrite dans [Intégration continue et livraison](#intégration-continue-et-livraison).

### Tests E2E (Playwright)

Premier lancement : `npx playwright install firefox` (télécharge le navigateur, une seule fois). Playwright démarre lui-même le front en mode API sur le port 5173.

```bash
npm run test:e2e                # tests qui simulent l'API (aucun back nécessaire)
E2E_BACK=1 npm run test:e2e     # ajoute les tests « full stack » contre le vrai back
```

`auth.spec.ts` et `discussions.spec.ts` contiennent les deux sortes de tests. `export-sql.spec.ts`, `approbation-version.spec.ts` et `script-migration.spec.ts` simulent l'API et le temps réel ; le dernier contient aussi un parcours complet contre le vrai back. Les tests « full stack » (`auth.spec.ts` et `discussions.spec.ts` en partie, `full-stack.spec.ts`, `tables.spec.ts`, `relations.spec.ts`, `import-dump.spec.ts`, `participants.spec.ts`, `temps-reel.spec.ts`, `temps-reel-schema.spec.ts`, `temps-reel-deplacements.spec.ts`, `prise-de-main.spec.ts`) créent des projets et des comptes réels. Ils se connectent avec les comptes de développement du seed (`e2e/helpers.ts`). Ils demandent le back sur le port 8000 avec sa base de données de test (voir [Mode API](#mode-api-avec-le-back)), et sont ignorés sans `E2E_BACK=1`.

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

Le mode est choisi **au build**, par les arguments `VITE_API_URL` et `VITE_HIDE_CHARTDB_CLOUD` du `Dockerfile` (recopiés dans le `.env` du build). Sans argument, comme dans la commande ci-dessus, l'image démarre en **mode local**. Pour le mode API :

```bash
docker build --build-arg VITE_API_URL=/ -t draftdb-front .
docker run -p 8080:8080 -e BACK_URL=http://api:8000 --network <réseau du back> draftdb-front
```

En mode API, nginx transmet `/api/` au back, dont l'adresse est donnée **au démarrage** par `BACK_URL` (`http://hôte` ou `http://hôte:port`, `http://api:8000` par défaut). Le nom doit être résolu par le DNS du conteneur : le mettre sur le même réseau Docker que le back. nginx limite aussi le débit de la connexion et de l'inscription.

> **HTTPS :** par défaut, le back pose un cookie de connexion `Secure`. En production, il faut donc servir l'application en HTTPS (terminateur TLS devant le conteneur). Pour un essai en HTTP, régler `COOKIE_SECURE=false` sur le back.

## Intégration continue et livraison

Deux workflows GitHub Actions, dans `.github/workflows/` :

| Workflow | Déclenchement | Ce qu'il fait |
| --- | --- | --- |
| `ci.yaml` | Pull request vers `develop` ou `main` | Job `build` : lint, Vitest (`npm run test:ci`), build. Job `docker` : construit l'image avec `VITE_API_URL=/`, sans la publier. Job `e2e` : tests Playwright (Firefox) contre le vrai back (`DraftDB/draftdb-back`, branche `develop`, ou `main` pour une PR vers `main`) et PostgreSQL 16, avec `E2E_BACK=1` |
| `cd.yaml` | Push sur `main`, tag `v*`, ou lancement manuel | Job `test` : Vitest. Job `image` : construit l'image avec `VITE_API_URL=/` et la publie sur le registre de GitHub (`ghcr.io`), sous le nom du dépôt |

Tags de l'image publiée : `sha-<commit>` à chaque fois ; `main` et `latest` pour un push sur `main` ; `1.2.3` et `1.2` pour un tag `v1.2.3`. Le job de déploiement est écrit mais commenté dans `cd.yaml` : aucune mise en production n'est faite pour l'instant.

Le job `e2e` joint au run le rapport Playwright et le journal du back (artefact `playwright-report`, gardé 7 jours) ; en cas d'échec, le journal du back est aussi affiché dans les logs.

## Structure du projet

```
src/
├── lib/auth/         # Session en mémoire, connexion, rafraîchissement, onglets, copies locales, page de retour
├── lib/api/          # Mode API : client HTTP commun, comptes (auth-api.ts), projets (dont la description), participants, tables, relations, cohérence, discussions, import de dump, versions (versions.ts, version-history.ts, version-http.ts, version-workflow.ts), scripts SQL (scripts.ts)
├── lib/coherence/    # Repérage des éléments signalés par la vérification de cohérence
├── lib/discussions/  # Discussions du projet ouvert : état, messages reçus, saisies en cours
├── lib/domain/       # Modèle métier (diagramme, tables, colonnes, relations, règles de nommage, règles des versions, différences entre deux schémas)
├── lib/data/         # Import/export SQL (dont l'analyse des dumps et leur rapport)
├── context/          # État global (diagramme courant, dialogues, stockage IndexedDB…)
├── dialogs/          # Boîtes de dialogue (création de projet, participants, nom de table, import de dump, création, consultation et comparaison de versions, export SQL et script de migration par le serveur…)
├── hooks/            # Hooks React (dont useDeleteTable, useTableNamePrompt, useRemoveField, useCoherence, useCreateVersion, useInviteParticipant, useParticipants, useVersionHistory, useCompareVersions)
├── pages/            # Pages routées : éditeur (editor-page), connexion, inscription, projets, compte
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

**La connexion réussit, mais un rechargement ramène à `/connexion`** : le navigateur a refusé le cookie. En HTTP, mettre `COOKIE_SECURE=false` dans la configuration du back (voir son README) et le relancer.

**« Login ou mot de passe incorrect » avec un compte de test** : la base du back a été créée avant l'ajout de ces comptes. Voir le README du back (`docker compose down -v` puis `docker compose up -d` repart d'une base propre, **en effaçant les données locales**).

**Le port 5173 est déjà utilisé** : un autre `npm run dev` tourne encore. L'arrêter (Ctrl+C dans son terminal) ; Playwright, lui, exige ce port exact.

**Les tests E2E ne trouvent pas Firefox** : lancer `npx playwright install firefox`.

**Firefox ne démarre pas, avec « Could not find profile folder »** : la version de Playwright installée est trop ancienne pour ce système (le Firefox de Playwright 1.63 ne démarre pas sur macOS 27). Lancer `npm install` pour obtenir Playwright 1.65 ou plus, puis `npx playwright install firefox`.

## Limites connues

Cette première version n'expose qu'une partie des parcours prévus :

- La boîte « Ouvrir » ne montre que les diagrammes déjà présents dans le navigateur. Pour les autres projets du serveur, passer par « Mes projets ».
- Le temps réel ne partage pas les index, zones, notes et commentaires.
- Un participant ne peut pas quitter lui-même un projet : seul le responsable peut le retirer.
- Un mot de passe oublié ne peut pas être réinitialisé depuis l'application.
- En mode API, seules les actions listées plus haut passent par le serveur. Les autres modifications (nom du projet, index, zones, notes, types personnalisés…) restent dans le navigateur. Celles qui touchent au contenu du schéma (nom du projet, index…) déclenchent la boîte « copie locale / serveur » à la prochaine ouverture ; les positions, couleurs, zones, notes et types personnalisés ne sont pas comparés.

## Contribuer

- Une branche et une pull request par modification, vers `develop`.
- Lancer `npm run lint` et `npm run test:ci` avant d'ouvrir une PR.
- Conventions de code et règles de travail : voir [`CLAUDE.md`](CLAUDE.md) et [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Licence

Ce projet est distribué sous licence [GNU Affero General Public License v3.0](LICENSE), comme ChartDB dont il est dérivé. Code d'origine : [chartdb/chartdb](https://github.com/chartdb/chartdb), © ChartDB.
