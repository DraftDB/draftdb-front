# Temps réel, étape 3 : déplacements, curseurs et sélections

Approuvé le 30 décembre 2026. Contrat : `docs/CONTRAT_API.md` § 3.16 (messages éphémères, fin d'un déplacement) et
§ 3.17 (`PATCH …/disposition`) du back. Exigence EX-02. Suite de `2026-12-30-temps-reel-schema-design.md`.

## Ce que voit l'utilisateur

- Une table glissée par quelqu'un d'autre bouge pendant le geste.
- Position, largeur et couleur sont enregistrées sur le serveur : elles sont communes à tous et retrouvées à la
  réouverture. « Organiser automatiquement » déplace donc les tables pour tout le monde.
- Le curseur de chaque autre personne, avec son nom et sa couleur ; il disparaît après 5 s sans bouger ou à son départ.
- La table sélectionnée par quelqu'un d'autre est entourée de sa couleur, avec son nom.
- Enregistrement refusé : la table revient à sa place, avec un message.
- Un relecteur ne peut plus glisser ni élargir une table. Une zone qui contient des tables est dans le même cas.

## Deux positions par table

L'**enregistrée** vient du serveur (`GET`, `apres`, `disposition`). Par-dessus :

| Position | Où | Fin |
|---|---|---|
| la mienne, envoyée mais pas encore confirmée | état de l'éditeur | opération appliquée, ou refus |
| celle du geste d'un autre | nœuds du canevas seulement | opération `disposition` appliquée, 5 s sans message, connexion fermée |

- Une opération reçue pendant l'envoi (renommage par un autre, par exemple) ne fait pas sauter la table.
- La mienne est abandonnée quand le numéro de sa réponse est atteint, pas à la réception de la réponse : un numéro peut
  manquer entre les deux.
- Un `deplacement` est ignoré si son numéro est inférieur à celui de la dernière `disposition` de la table.
- Pendant mon propre geste, seule ma souris compte.

## Écriture

- Au relâchement, un `PATCH …/disposition` avec les seules propriétés changées. Un seul à la fois : ce qui change pendant
  l'attente part ensemble dans le suivant. Largeur et couleur attendent 400 ms de calme (redimensionner émet à chaque pixel).
- 500 tables au plus par requête ; au-delà, plusieurs.
- 404 `TABLE_INTROUVABLE` : la requête repart sans les tables disparues. Autre refus : retour à l'enregistrée, message.
  Réseau : de plus, relecture du projet, car le serveur a pu écrire.
- En pause, en mode local et pendant un aperçu DBML, rien n'est envoyé.

## Annulation

Avec le schéma en direct, un déplacement s'empile sous la forme des **seules propriétés changées**. L'annuler renvoie les
anciennes valeurs, sans toucher au reste. Ces entrées, et celles des zones et des notes, restent annulables après une
opération du serveur ; les autres sont toujours vidées. Une relecture du projet vide tout.

## Envoi par le canal

Une file par connexion : un message toutes les 50 ms au plus (le serveur ignore au-delà de 30 par seconde), déplacement
et curseur à tour de rôle, 50 tables par message. La dernière valeur remplace la précédente. Geste immobile : renvoi
toutes les 2 s. Déplacements et curseurs ne partent pas quand personne d'autre n'est en ligne.

Ces messages ne passent pas par l'état React de l'éditeur : 20 par seconde et par personne le feraient recalculer en
entier. Trois petits magasins (gestes, curseurs, sélections) préviennent seulement ce qui les affiche.

## Approches

| Sujet | Retenu | Écarté |
|---|---|---|
| Geste d'un autre | position posée sur les nœuds du canevas | état des tables : écrirait la copie locale et l'historique 20 fois par seconde |
| Refus | garder l'enregistrée à côté | relire le projet : lent, vide l'historique |
| Curseur | `pointermove` | `mousemove` : React Flow l'arrête pendant un glisser |

## Limites

Deux personnes sur la même table : le dernier relâchement gagne. Zones et notes restent locales (pas de route).
