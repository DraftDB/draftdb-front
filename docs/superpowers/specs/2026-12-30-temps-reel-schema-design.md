# Temps réel, étape 2 : le schéma en direct

Approuvé le 30 décembre 2026. Contrat : `docs/CONTRAT_API.md` § 3.16 du back (« `operation_appliquee` »). Exigence EX-02.
Suite de `2026-12-30-temps-reel-participants-design.md`.

## Ce que voit l'utilisateur

- Une table, une colonne ou une relation ajoutée, modifiée ou supprimée par quelqu'un d'autre apparaît sans recharger.
- Un import de dump fait par quelqu'un d'autre recharge le schéma.
- Une notification seulement quand quelqu'un d'autre supprime une table ou importe un dump.

## Suivi des numéros

Chaque opération du serveur a un numéro. `local` est le dernier appliqué, d'abord celui du `GET` d'ouverture.

| Numéro reçu | Réaction |
|---|---|
| `<= local` | ignoré |
| `local + 1` | appliqué, puis les opérations en attente qui suivent |
| plus grand | gardé ; le projet est relu si le trou dure 2 s |

- Les réponses HTTP de l'éditeur passent par la **même porte** : une réponse lente n'écrase pas une opération plus
  récente, et l'écho de sa propre modification est ignoré.
- `recharger: true`, un import ou une opération inconnue : relecture immédiate.
- `auth_ok` avec un numéro plus grand que `local` (ouverture, reconnexion) : relecture.
- Relecture en échec : nouvel essai après 2 s, 4 s… 30 s au plus.
- Le numéro vit en mémoire, par onglet : `localStorage` est partagé entre les onglets.

## Fusion : contenu du serveur, présentation locale

L'éditeur n'envoie pas tout au serveur. Pour une table déjà affichée, seuls son nom et ses colonnes viennent du serveur.
Restent locaux : position, largeur, couleur, schéma, commentaire, zone, contraintes CHECK, ordre des colonnes, et pour
une colonne `isArray`, `collation`, `comments`, `check`. Les index restent locaux tant que leurs colonnes existent. Une
table inconnue est prise telle quelle.

À la relecture, zones, notes et types personnalisés restent locaux, sauf si plus aucune table n'est commune (import) :
le projet du serveur remplace alors tout. Si l'éditeur n'avait aucune table, ses zones et notes restent, avec celles du serveur.

## Annulation

`Ctrl+Z` remet un état complet des tables : il effacerait l'ajout d'un autre. L'historique est vidé à chaque opération
du serveur, **y compris les siennes** : annuler un déplacement fait avant un renommage défaisait déjà le renommage à
l'écran sans le défaire sur le serveur.

## Pause

Le schéma en direct s'arrête, avec un message, quand l'éditeur montre autre chose que le serveur : copie locale gardée ou
ouverte faute de serveur, modifications DBML validées (elles ne partent pas au serveur). Il reprend à la prochaine
ouverture. L'état est rappelé dans la bulle des personnes en ligne.

Pendant un **aperçu** DBML, les opérations sont gardées et appliquées à la fin. L'édition DBML remet un état
d'avant l'aperçu : le projet est alors relu, pour ne pas perdre ce qui est arrivé entre-temps.

## Approches

| Sujet | Retenu | Écarté |
|---|---|---|
| Appliquer | l'état complet joint à l'opération | relire le projet à chaque opération : simple, mais lourd et saute à l'écran |
| Ses propres écritures | même porte que le canal | ignorer les messages dont on est l'auteur : faux avec deux onglets |
| Conflit | la dernière écriture gagne (cours 4.10) | fusion automatique du texte : hors de proportion |

## Hors périmètre

Déplacements, curseurs, sélection (étape 3). Zones, notes, index : pas de route. `relation` / `modification` est traitée
dès maintenant, pour le jour où le back aura cette route (DRAFTDB-84).
