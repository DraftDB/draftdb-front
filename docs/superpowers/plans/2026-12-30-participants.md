# Boîte « Participants » : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lister, inviter, modifier et retirer les participants d'un projet, et transmettre le rôle de responsable, dans une seule boîte de l'éditeur.

**Architecture:** `participants-api.ts` parle au back, le hook `useParticipants` tient la liste et sérialise les écritures, et `ParticipantsDialog` assemble le formulaire d'invitation existant et la liste. Le droit d'agir vient de la liste elle-même (`estResponsable` de la ligne du compte connecté).

**Tech Stack:** React 18, TypeScript, zod, shadcn/ui, i18next, Vitest, Playwright. Aucune dépendance ajoutée.

**Spec:** `docs/superpowers/specs/2026-12-30-participants-design.md`

## Global Constraints

- Branche `feature/DRAFTDB-10-gerer-participants`, partie de `feature/DRAFTDB-9-Inviter-un-participant` (PR 49).
- Tout texte passe par i18next, dans `en.ts` (référence) et `fr.ts`.
- Imports `@/`, `import type` pour les types, Prettier à 4 espaces, fichiers en kebab-case.
- Écritures : délai de 15 s (`TIMEOUT_MS` existant), identifiants encodés avec `encodeURIComponent`.
- Commits signés, courts, en français, préfixés `DRAFTDB-10`.
- `npm run lint` et `npm run test:ci` passent à la fin de chaque tâche.

## Review Focus

1. Droits perdus pendant que la boîte est ouverte (403) : l'erreur s'affiche et la liste relue passe en lecture seule. → tâche 4
2. Double clic sur une case ou deux actions rapprochées : une seule requête part. → tâche 2
3. Boîte fermée puis rouverte pendant un chargement : la réponse périmée est ignorée. → tâche 2
4. Écriture réussie mais relecture en échec : pas de liste périmée, « Réessayer » s'affiche. → tâche 2
5. Navigation au clavier : le focus reste sur la case après un changement de rôle. → tâche 4

---

### Task 1: Appels API

**Files:**
- Modify: `src/lib/api/participants-api.ts`
- Test: `src/lib/api/__tests__/participants-api.test.ts`

**Interfaces:**
- Produces:

```ts
export interface RolesParticipant { estConcepteur: boolean; estRelecteur: boolean }
export interface Participant extends RolesParticipant { id: string; login: string; estResponsable: boolean }
export const listerParticipants: (idProjet: string, options?: { signal?: AbortSignal }) => Promise<Participant[]>;
export const modifierRoles: (idProjet: string, idUtilisateur: string, roles: RolesParticipant) => Promise<void>;
export const retirerParticipant: (idProjet: string, idUtilisateur: string) => Promise<void>;
export const transmettreResponsable: (idProjet: string, idUtilisateur: string) => Promise<void>;
export type ParticipantsApiErrorKind =
    | 'unauthenticated' | 'forbidden' | 'participant_introuvable' | 'responsable_non_retirable'
    | 'not_found' | 'validation' | 'network' | 'unknown';
export interface ParticipantsApiErrorDescription {
    kind: ParticipantsApiErrorKind;
    descriptionKey: `participants_dialog.errors.${ParticipantsApiErrorKind}`;
    serverMessage?: string; // seulement pour `validation`
}
export const describeParticipantsApiError: (error: unknown) => ParticipantsApiErrorDescription;
```

- [ ] **Step 1: Écrire les tests**, avec les helpers `repond` et `metier` du fichier :
  - `listerParticipants` : GET `/api/projets/${PROJET}/participants` ; la réponse du § 3.15 du contrat devient des `Participant` dans le même ordre ; un corps sans `participants` rejette la promesse.
  - Écritures, table `it.each` :

| Appel | Méthode et chemin | Corps |
|---|---|---|
| `modifierRoles(PROJET, 'u2', { estConcepteur: false, estRelecteur: true })` | PATCH `…/participants/u2` | `{ est_concepteur: false, est_relecteur: true }` |
| `retirerParticipant(PROJET, 'u2')` | DELETE `…/participants/u2` | aucun |
| `transmettreResponsable(PROJET, 'u2')` | PUT `…/responsable` | `{ id_utilisateur: 'u2', confirme_transmission: true }` |

  - Pour chaque écriture : `init.signal` est un `AbortSignal`, et un identifiant `a/../b` est encodé quand il est dans le chemin.
  - `describeParticipantsApiError` : 401 → `unauthenticated` ; 403 → `forbidden` ; 404 `PARTICIPANT_INTROUVABLE` et 422 `NON_PARTICIPANT` → `participant_introuvable` ; autre 404 → `not_found` ; 409 `RESPONSABLE_NON_RETIRABLE` → `responsable_non_retirable` ; autre 422 → `validation` avec le motif du serveur ; 0, 502, 503, 504 → `network` ; 500, autre 409 et erreur zod → `unknown`.
- [ ] **Step 2:** `npx vitest run src/lib/api/__tests__/participants-api.test.ts` → échec (exports absents).
- [ ] **Step 3: Implémenter** les signatures ci-dessus. Valider la liste avec zod, comme `projetResumeSchema` ; réutiliser `getMotif`. Corriger le commentaire d'en-tête : le format du 201 est connu, et son corps n'est pas lu parce que la liste est relue ensuite.
- [ ] **Step 4:** même commande → succès.
- [ ] **Step 5: Commit** `DRAFTDB-10 ajoute les appels de gestion des participants`

### Task 2: Hook `useParticipants`

**Files:**
- Create: `src/hooks/use-participants.ts`
- Test: `src/hooks/__tests__/use-participants.test.tsx`

**Interfaces:**
- Consumes: les fonctions et types de la tâche 1.
- Produces:

```ts
export type EtatParticipants =
    | { statut: 'chargement' }
    | { statut: 'erreur'; error: ParticipantsApiErrorDescription }
    | { statut: 'pret'; participants: Participant[] };
export type ActionParticipantOutcome =
    | { status: 'done' }
    | { status: 'failed'; error: ParticipantsApiErrorDescription }
    | { status: 'busy' };
export function useParticipants(projectId: string, actif: boolean): {
    etat: EtatParticipants;
    isPending: boolean; // écriture, puis relecture qui la suit
    recharger: () => Promise<void>;
    modifierRoles: (idUtilisateur: string, roles: RolesParticipant) => Promise<ActionParticipantOutcome>;
    retirer: (idUtilisateur: string) => Promise<ActionParticipantOutcome>;
    transmettre: (idUtilisateur: string) => Promise<ActionParticipantOutcome>;
};
```

- [ ] **Step 1: Écrire les tests** (`renderHook`, API simulée) :
  - `actif = false` : aucun appel ; passage à `true` : `chargement` puis `pret`.
  - chargement en échec : `erreur` ; `recharger()` réussi : `pret`.
  - chacune des trois écritures réussies : `{ status: 'done' }` et liste relue une fois.
  - écriture en 403 : `{ status: 'failed' }` avec `kind: 'forbidden'`, et liste relue quand même.
  - deux écritures lancées ensemble : la seconde rend `{ status: 'busy' }`, une seule requête part.
  - écriture réussie puis relecture en échec : `{ status: 'done' }` et état `erreur`.
  - fermeture puis réouverture avant la première réponse : cette réponse ne modifie pas l'état.
  - pendant une relecture, la liste précédente reste affichée (pas de retour à `chargement`).
- [ ] **Step 2:** `npx vitest run src/hooks/__tests__/use-participants.test.tsx` → échec.
- [ ] **Step 3: Implémenter.** Verrou d'écriture par `useRef`, comme `useInviteParticipant` ; un `AbortController` par lecture, annulé par la lecture suivante, la fermeture ou un changement de projet. Une écriture partie n'est jamais annulée.
- [ ] **Step 4:** même commande → succès.
- [ ] **Step 5: Commit** `DRAFTDB-10 ajoute le hook des participants`

### Task 3: Boîte, liste en lecture et formulaire d'invitation

**Files:**
- Create: `src/dialogs/participants-dialog/participants-dialog.tsx`, `invite-participant-form.tsx`, `participants-list.tsx` (même dossier)
- Delete: `src/dialogs/invite-participant-dialog/` (formulaire et tests déplacés)
- Modify: `src/context/dialog-context/dialog-context.tsx`, `dialog-provider.tsx`, `src/pages/editor-page/top-navbar/menu/menu.tsx`, `src/i18n/types.ts`, `src/i18n/locales/en.ts`, `src/i18n/locales/fr.ts`
- Test: `src/dialogs/participants-dialog/__tests__/participants-dialog.test.tsx`, `src/i18n/__tests__/participants-keys.test.ts`, et `menu-invite-participant.test.tsx` renommé `menu-participants.test.tsx`

**Interfaces:**
- Consumes: `useParticipants` (tâche 2), `useInviteParticipant` (inchangé), `useAuth().compte`.
- Produces: `openParticipantsDialog` et `closeParticipantsDialog`, qui remplacent `open/closeInviteParticipantDialog`, et :

```ts
export interface ParticipantsDialogProps { dialog: { open: boolean } }
export interface InviteParticipantFormProps {
    isPending: boolean;
    submit: (form: InvitationForm) => Promise<InviteParticipantOutcome>;
    onInvited: () => void;
}
export interface ParticipantsListProps {
    participants: Participant[];
    idCompte: string | undefined;
}
```

**Textes** : section `participants_dialog`, facultative dans `types.ts`. `invite_participant_dialog` garde les clés du formulaire et perd `menu_item`, `title`, `close` et `added_title`.

| Clé | fr | en |
|---|---|---|
| `menu_item` | Participants… | Participants… |
| `title` | Participants | Participants |
| `description` | Les personnes qui ont accès à ce projet. | The people who have access to this project. |
| `vous` | (vous) | (you) |
| `loading` | Chargement des participants… | Loading participants… |
| `retry` | Réessayer | Try again |
| `close` | Fermer | Close |
| `errors.unauthenticated` | Votre session a expiré. Reconnectez-vous. | Your session has expired. Sign in again. |
| `errors.forbidden` | Vous n'avez pas ou plus les droits nécessaires sur ce projet. | You don't have, or no longer have, the required rights on this project. |
| `errors.participant_introuvable` | Cette personne ne participe plus au projet. | This person is no longer a participant in the project. |
| `errors.responsable_non_retirable` | Le responsable ne peut pas être retiré : transmettez d'abord son rôle. | The owner can't be removed: transfer the role first. |
| `errors.not_found` | Le projet est introuvable. | The project could not be found. |
| `errors.validation` | Le serveur a refusé cette modification. | The server rejected this change. |
| `errors.network` | Le serveur n'a pas répondu. Vérifiez la liste avant de réessayer. | The server didn't respond. Check the list before trying again. |
| `errors.unknown` | Une erreur inattendue s'est produite. Réessayez. | An unexpected error occurred. Try again. |

- [ ] **Step 1: Écrire les tests**
  - Compte responsable : formulaire présent, liste dans l'ordre reçu, « (vous) » sur sa seule ligne.
  - Compte simple participant : liste et badges de rôles, ni formulaire, ni case, ni menu.
  - Chargement en échec : message et bouton `retry`, qui relance la lecture.
  - Invitation réussie : formulaire vidé, focus sur le login, liste relue.
  - Fermeture ignorée pendant un envoi ; login contenant du HTML affiché comme du texte ; reprise des tests d'erreur du formulaire existant.
  - Menu : tests existants, avec `participants_dialog.menu_item` et `openParticipantsDialog`.
  - Traductions : mêmes clés non vides en `en` et `fr`, et une traduction par `ParticipantsApiErrorKind`.
- [ ] **Step 2:** `npx vitest run src/dialogs/participants-dialog src/i18n src/pages/editor-page/top-navbar/menu` → échec.
- [ ] **Step 3: Implémenter.** Déplacer le formulaire avec `git mv`, retirer sa liste « Ajoutés » et garder l'annonce `role="status"`. Badges : `projets_page.roles.*`. Logins en `break-all`, liste défilante.
- [ ] **Step 4:** même commande, puis `npm run lint` → succès. `grep -rn "InviteParticipantDialog" src` ne rend rien.
- [ ] **Step 5: Commit** `DRAFTDB-10 remplace la boîte d'invitation par la boîte Participants`

### Task 4: Modifier, retirer, transmettre

**Files:**
- Modify: `participants-list.tsx`, `participants-dialog.tsx`, `en.ts`, `fr.ts`
- Create: `src/dialogs/participants-dialog/participant-actions-menu.tsx`
- Test: `participants-dialog.test.tsx`

**Interfaces:**
- Consumes: `modifierRoles`, `retirer`, `transmettre`, `isPending` (tâche 2) ; `useAlert().showAlert`.
- Produces: `ParticipantsListProps` gagne

```ts
gestion?: { // absent : lecture seule
    isPending: boolean;
    onModifierRoles: (participant: Participant, roles: RolesParticipant) => void;
    onRetirer: (participant: Participant) => void;
    onTransmettre: (participant: Participant) => void;
};
```

**Textes** (`participants_dialog`) :

| Clé | fr | en |
|---|---|---|
| `role_de` | {{role}} : {{login}} | {{role}}: {{login}} |
| `dernier_role` | Il faut au moins un rôle. | At least one role is required. |
| `actions_de` | Actions pour {{login}} | Actions for {{login}} |
| `cancel` | Annuler | Cancel |
| `retirer.action` | Retirer du projet | Remove from project |
| `retirer.title` | Retirer {{login}} du projet ? | Remove {{login}} from the project? |
| `retirer.description` | Cette personne perdra aussitôt l'accès au projet. Ses contributions sont conservées, et vous pourrez l'inviter de nouveau. | This person will immediately lose access to the project. Their contributions are kept, and you can invite them again. |
| `transmettre.action` | Transmettre le rôle de responsable | Transfer ownership |
| `transmettre.title` | Transmettre le rôle de responsable à {{login}} ? | Transfer ownership to {{login}}? |
| `transmettre.description` | Vous ne pourrez plus gérer les participants ni créer de version. Vous resterez concepteur du projet. | You will no longer be able to manage participants or create versions. You will remain a designer on the project. |

- [ ] **Step 1: Écrire les tests**
  - Cocher Relecteur sur une ligne « concepteur » : `modifierRoles(id, { estConcepteur: true, estRelecteur: true })`, et le focus reste sur la case.
  - Seul rôle coché : case `aria-disabled`, aide `dernier_role`, aucun appel au clic.
  - Pas de menu « ⋯ » sur la ligne du responsable, mais ses cases sont actives.
  - Retirer et transmettre : `showAlert` reçoit le bon titre ; rien n'est appelé avant `onAction` ; ensuite un seul appel, avec l'identifiant de la personne.
  - Après la transmission, la liste relue désigne un autre responsable : formulaire et commandes disparaissent.
  - 403 sur une écriture : erreur affichée en `role="alert"`, et liste relue en lecture seule.
  - Une nouvelle action efface l'erreur précédente ; la boîte ne se ferme pas tant que `isPending` est vrai.
- [ ] **Step 2:** `npx vitest run src/dialogs/participants-dialog` → échec.
- [ ] **Step 3: Implémenter.** Pendant une écriture, les commandes sont en `aria-disabled` et ignorent le clic : `disabled` ferait perdre le focus. Les cases montrent l'état du serveur, sans mise à jour anticipée. Après un retrait, le focus va au titre de la boîte.
- [ ] **Step 4:** même commande, `npm run lint` et `npm run test:ci` → succès.
- [ ] **Step 5: Commit** `DRAFTDB-10 permet de modifier, retirer et transmettre`

### Task 5: Parcours complet et documentation

**Files:**
- Create: `e2e/participants.spec.ts`
- Modify: `README.md`

- [ ] **Step 1: Écrire le test E2E** sur le vrai back (`test.skip(!process.env.E2E_BACK, …)`, comme `full-stack.spec.ts`). `RESPONSABLE` crée un projet, invite `relecteur` comme relecteur, lui ajoute Concepteur, ferme et rouvre la boîte (les deux cases sont cochées), puis lui transmet le rôle : la boîte passe en lecture seule. Dans un second contexte, `RELECTEUR` ouvre le projet et retire `responsable`, qui obtient ensuite « Vous ne participez pas à ce projet. » en rechargeant la page.
- [ ] **Step 2:** back démarré selon l'en-tête de `full-stack.spec.ts`, puis `E2E_BACK=1 npx playwright test e2e/participants.spec.ts` → succès.
- [ ] **Step 3: README** : remplacer la section « Inviter un participant » par « Gérer les participants (CU 1.2 à 1.4) » selon la spec, retirer les mentions « à confirmer par le back », compléter le tableau des routes, et supprimer des limites connues celle sur la liste des participants et le CU 1.3. Y ajouter l'absence de temps réel.
- [ ] **Step 4:** `npm run build` et `npm run test:ci` → succès.
- [ ] **Step 5: Commit** `DRAFTDB-10 teste de bout en bout et documente les participants`
