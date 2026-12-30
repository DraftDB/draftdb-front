# Boîte « Participants » : spec

CU 1.2 à 1.4, tickets DRAFTDB-9 et DRAFTDB-10. Approche validée le 30 décembre 2026.

## But

Le responsable d'un projet gère son équipe depuis l'éditeur. Le back propose déjà toutes les routes
(`draftdb-back/docs/CONTRAT_API.md`, § 3.14, 3.15 et 3.18 à 3.20) ; le front ne sait qu'inviter, dans la PR 49.

## Comportement

- Menu **Actions → « Participants… »**, à la place de « Inviter un participant… ». Visible en mode API pour un projet
  du serveur.
- À l'ouverture, la boîte charge la liste : le responsable d'abord, puis les autres, dans l'ordre du serveur. La ligne
  du compte connecté porte « (vous) ».
- **Responsable** : formulaire d'invitation, cases Concepteur et Relecteur sur chaque ligne, y compris la sienne, et
  menu « ⋯ » (transmettre le rôle, retirer) sur les lignes des autres.
- **Autres participants** : même liste avec les rôles en badges, sans aucune commande.
- **Rôles** : un clic sur une case enregistre aussitôt. La dernière case cochée d'une ligne est bloquée (RG-06) : pour
  échanger deux rôles, on coche le nouveau avant de décocher l'ancien.
- **Retirer** et **transmettre** demandent une confirmation qui nomme la personne. Celle de la transmission précise que
  l'on perd la gestion du projet et que l'on reste concepteur.
- Après chaque écriture, réussie ou non, la liste est relue : l'écran montre toujours l'état du serveur. Après une
  transmission, l'ancien responsable passe donc en lecture seule.
- Une seule écriture à la fois ; la boîte ne se ferme pas pendant une écriture.
- Une erreur s'affiche dans la boîte. Si la liste ne charge pas, un bouton « Réessayer » est proposé.

## Hors périmètre

- Temps réel : le front n'écoute pas encore le WebSocket. Une personne retirée le voit à sa prochaine action passant
  par le serveur, et une liste déjà ouverte ailleurs ne se met pas à jour seule.
- Quitter soi-même un projet : le back ne le permet pas.
- Masquer le reste de l'éditeur selon le rôle.

## Approches envisagées

1. **Une boîte unique (retenue)** : tout au même endroit, et la liste donne le contexte de chaque action.
2. Une boîte par action : plus simple à coder, mais il faut rechoisir la personne à chaque fois.

## Choix techniques

- La branche part de celle de la PR 49, dont on garde le formulaire, le hook et la gestion d'erreurs.
- Transmission : la confirmation est faite par le front, puis un seul appel part avec `confirme_transmission: true`. Le
  premier appel du contrat (409) n'apporterait rien que la boîte ne sache déjà.
- Aucune nouvelle dépendance.
