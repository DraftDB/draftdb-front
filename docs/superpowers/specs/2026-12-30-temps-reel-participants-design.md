# Temps réel, étape 1 : connexion et participants

Approuvé le 30 décembre 2026. Contrat : `docs/CONTRAT_API.md` § 3.16 du back. Exigence EX-02.

## Intention

Voir qui travaille sur le projet, et voir sans recharger les changements de participants faits par d'autres. Cette
étape pose aussi le canal dont les étapes 2 (schéma) et 3 (déplacements, curseurs) auront besoin.

Principe, celui du back et du cours R5A5 (4.10) : **REST écrit, WebSocket diffuse**. Le front n'envoie sur le canal que
son authentification.

## Ce que voit l'utilisateur

- Barre du haut : une pastille par personne en ligne (plusieurs onglets = une pastille), l'état « En direct » ou
  « Reconnexion… », et au clic la liste des noms et des rôles.
- Boîte Participants ouverte : invitations, rôles, transmission et retraits des autres apparaissent seuls.
- Ses propres droits changés par quelqu'un d'autre : une notification.
- Retiré du projet, ou projet disparu : retour à « Mes projets » avec un message.
- Mode local, ou diagramme sans UUID : rien ne change, aucun canal.

## Approches

| Sujet | Retenu | Écarté |
|---|---|---|
| Canal | `WebSocket` natif, environ 150 lignes | Socket.IO : protocole différent, incompatible avec le back |
| Liste des participants | relue par `GET` à chaque annonce : toujours celle du serveur, code existant | appliquer chaque message à la main : plus rapide, fausse si un message se perd |
| Personnes en ligne | tirées des messages : aucune route ne les donne | |

## Architecture

1. `src/lib/temps-reel/` (sans React) : `messages.ts` valide et traduit les messages (zod), `connectes.ts` calcule la
   liste des connexions (fonctions pures), `canal.ts` ouvre le WebSocket, s'authentifie et se reconnecte.
2. `src/context/temps-reel-context/` : un canal par projet ouvert, fermé quand on quitte l'éditeur, change de projet
   ou de compte.
3. `src/pages/editor-page/top-navbar/personnes-en-ligne.tsx` et la boîte Participants : ne connaissent pas le canal.

## Règles du canal

- Premier message envoyé : `{"type": "auth", "jeton_acces"}`. Le jeton n'est jamais dans l'URL ni dans un journal.
- Rien n'est traité avant `auth_ok`. Sans `auth_ok` au bout de 10 s, la tentative est abandonnée.
- Message illisible ou de type inconnu : ignoré.

| Fermeture | Réaction |
|---|---|
| 4401 | rafraîchir le jeton, se reconnecter aussitôt, une seule fois ; ensuite, délai normal |
| 4401 et session finie | arrêt ; la garde des routes mène à la connexion |
| 4403, 4404 | arrêt ; retour à « Mes projets » |
| autre | reconnexion après 1, 2, 4… 30 s au plus |

- Chaque délai est tiré au hasard entre la moitié et la totalité de sa valeur (cours 4.11 : éviter que tous les clients
  reviennent ensemble après un redémarrage).
- Le délai ne repart de 1 s qu'après une connexion restée ouverte 10 s.
- `online` et `offline` du navigateur : la connexion est refaite, car elle peut être morte sans le dire.
- Après chaque `auth_ok`, la liste des participants ouverte est relue : les annonces de la coupure sont perdues.

## Hors périmètre

Schéma (étape 2), déplacements, curseurs et sélection (étape 3), prise de main, masquage des commandes interdites à un
relecteur. Côté back, dans une autre PR : contrôle de l'`Origin`, fermeture des canaux après un changement de mot de
passe.
