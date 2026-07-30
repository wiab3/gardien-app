---
baseline_commit: e1dcce22ed7dafda6a2e85c9f1f5ad185c327910
---

# Story 2.3: Correction d'une Obligation extraite (FR3)

Status: done

## Story

En tant que Gestionnaire,
Je veux corriger le libellé, la périodicité, l'échéance ou le prestataire d'une Obligation,
Afin de rattraper les erreurs d'extraction avant approbation.

## Acceptance Criteria

1. **Given** une Obligation « à valider » sur un Immeuble auquel j'ai accès, **When** je modifie ses champs, **Then** les modifications sont enregistrées.
2. **Given** un utilisateur sans accès, **When** il tente de modifier, **Then** l'action est refusée.

[Source: _bmad-output/planning-artifacts/epics.md#Story 2.3]

## Tasks / Subtasks

- [x] **Task 1 — Fermer un trou d'autorisation dans `updateObligation` (AC: 1, 2)**
  - [x] **Lire entièrement `src/lib/actions.ts` avant de modifier** — état actuel de `updateObligation(obligationId, buildingId, formData)` (US-003, brownfield) : appelle `requireBuildingAccess(buildingId)` avec le **paramètre `buildingId` fourni par l'appelant**, puis met à jour `obligations` filtré uniquement par `obligationId` (`where(eq(obligations.id, obligationId))`) — **sans jamais vérifier que cette Obligation appartient réellement à ce `buildingId`**.
  - [x] **Le trou concret** : la page `/buildings/[id]/review` lie toujours le bon `buildingId` (extrait de l'URL), donc le flux UI normal est sûr — mais le Server Action est directement invocable (pattern "deux couches de protection" établi Story 1.5 : la page n'est que du confort, le Server Action est la vraie garantie). Un Gestionnaire assigné à l'Immeuble A pourrait appeler `updateObligation(<id d'une Obligation de l'Immeuble B>, <id de l'Immeuble A>, formData)` : `requireBuildingAccess` validerait l'accès à l'Immeuble A (légitime), mais la mise à jour s'appliquerait à une Obligation de l'Immeuble B auquel il n'a pas accès — contournement direct de l'AC 2 pour la vraie ressource modifiée.
  - [x] **Corriger en dérivant `buildingId` de la ressource, pas du paramètre client** : recharger l'Obligation en premier (`const [obligation] = await db.select().from(obligations).where(eq(obligations.id, obligationId));`), lever une erreur si absente, puis appeler `requireBuildingAccess(obligation.buildingId)` avec la valeur **rechargée depuis Drizzle** — jamais celle passée par l'appelant.
  - [x] **Retirer le paramètre `buildingId` de la signature** de `updateObligation` (devient `updateObligation(obligationId: number, formData: FormData)`) — il ne sert plus à rien une fois `obligation.buildingId` disponible ; le garder non utilisé pour l'autorisation serait un paramètre fantôme trompeur. `revalidatePath` utilise `obligation.buildingId` (rechargé), pas un paramètre.
  - [x] **Mettre à jour l'appelant** : `src/app/buildings/[id]/review/page.tsx`, `const update = updateObligation.bind(null, o.id, buildingId);` → `const update = updateObligation.bind(null, o.id);`.
  - [x] **Hors scope, mais à signaler** : `approveObligation` et `discardObligation` (`src/lib/actions.ts`) partagent exactement le même trou (même pattern `requireBuildingAccess(buildingId)` + `where(eq(obligations.id, ...))` sans vérifier l'appartenance réelle) — ce n'est pas cette story qui les corrige (FR4/FR5, Story 2.4), mais la Story 2.4 devra appliquer le même correctif.

- [x] **Task 2 — Garde de statut : seule une Obligation « à valider » est modifiable (AC: 1)**
  - [x] Après le rechargement de l'Obligation (Task 1), vérifier `obligation.status === "pending_review"` — si non (ex. déjà `approved`), lever une erreur (`throw new Error("Seules les Obligations à valider peuvent être modifiées")`). Correspond au texte littéral de l'AC 1 ("Obligation « à valider »") et au pattern "deux couches de protection" déjà établi : la page `/review` n'affiche déjà que les Obligations `pending_review` (donc l'UI ne peut pas produire ce cas), mais le Server Action doit refuser explicitement un appel direct sur une Obligation déjà approuvée.
  - [x] Ne pas introduire de nouveau statut ni toucher à l'enum `obligations.status` — ce statut existe déjà (`pending_review` / `approved`), cette story ne fait que le lire en garde, pas l'étendre (le rejet, FR5, est Story 2.4).

- [x] **Task 3 — Validation minimale des champs requis (AC: 1)**
  - [x] **Lire le formulaire actuel** (`src/app/buildings/[id]/review/page.tsx`) : `label`, `periodicity`, `nextDueDate` (input `type="date"`) et `provider` (optionnel) sont soumis tels quels, sans validation serveur — contrairement à `createBuilding` qui valide déjà ses champs requis (`if (!name || !address || !postalCode) throw new Error(...)`).
  - [x] Ajouter la même validation manuelle (pas de zod, cf. convention du projet) dans `updateObligation` : `if (!label || !periodicity || !nextDueDate) throw new Error("Libellé, périodicité et échéance sont requis");` **avant** l'`UPDATE` Drizzle. Sans elle, un `nextDueDate` vidé (champ `date` HTML vidable au clavier, ou appel direct du Server Action) enverrait une chaîne vide à une colonne Postgres `date` (`obligations.next_due_date`), provoquant une erreur de cast **non gérée** qui remonterait comme une exception brute côté Server Action.
  - [x] `provider` reste optionnel, comportement inchangé (`provider: provider || null`).

- [x] **Task 4 — Vérifier la non-régression et le comportement réel (AC: 1, 2)**
  - [x] `npm run typecheck` passe
  - [x] `npm run build` passe
  - [x] Test manuel réel (navigateur, contre Supabase) :
    - `gestionnaire3@cabinet-test.fr` (assigné à `Immeuble Test Brownfield` id=1) modifie le libellé d'une Obligation `pending_review` via `/buildings/1/review` → enregistré, visible après rechargement complet de la page
    - Soumission avec le champ échéance vidé → erreur claire `"Libellé, périodicité et échéance sont requis"` renvoyée (visible dans la console, pas de trace Postgres brute), et l'Obligation reste inchangée en base après rechargement (pas de corruption)
    - `admin2@cabinet-test.fr` (Cabinet 2, aucun Immeuble, donc aucun accès à `Immeuble Test Brownfield` id=1, Cabinet 1) → navigation directe vers `/buildings/1/review` redirige silencieusement vers `/` (garde de page inchangée, toujours basée sur `requireBuildingAccess`)
    - **Écart assumé sur le test direct du Server Action** : `updateObligation` n'a désormais plus de paramètre `buildingId` à falsifier (Task 1) — la seule façon de reproduire l'ancienne attaque (accès légitime à un Immeuble A, ciblage d'une Obligation de l'Immeuble B) serait de forger une requête RSC brute vers l'endpoint Server Action, non pratique à reproduire de façon fiable en test manuel. Vérifié à la place par lecture de code : `requireBuildingAccess` reçoit désormais uniquement `obligation.buildingId`, rechargé depuis Drizzle — il n'existe plus de valeur "buildingId" fournie par l'appelant sur laquelle mentir.
    - Aucune erreur console inattendue pendant la session de test (seule l'erreur de validation volontairement déclenchée ci-dessus)

## Dev Notes

- **`updateObligation` existe déjà** (ancien flux US-003, brownfield) et fonctionne déjà pour le cas nominal (Gestionnaire assigné modifiant les bons champs) — le vrai travail de cette story est de **fermer un trou d'autorisation existant**, pas de construire la fonctionnalité depuis zéro.
- **Le trou concret (Task 1)** : `requireBuildingAccess(buildingId)` vérifie l'accès à l'Immeuble **passé en paramètre**, jamais que l'Obligation ciblée par `obligationId` appartient réellement à cet Immeuble. Le flux UI est sûr aujourd'hui (le `buildingId` vient toujours de l'URL de la page `/review`), mais le Server Action reste directement invocable — c'est exactement le point que Story 1.5 a établi comme "la vraie garantie, pas la page". Corriger en dérivant `buildingId` de la ressource rechargée, pas du paramètre — et retirer le paramètre plutôt que de le garder comme faux-semblant.
- **Ce trou existait aussi dans `approveObligation`/`discardObligation`** (même fichier) — initialement laissé hors scope (FR4/FR5, Story 2.4), **puis corrigé dans cette même story suite à la revue de code** (décision utilisateur : la fenêtre d'exploitation en production a été jugée trop risquée pour attendre la Story 2.4). Voir la section Review Findings et le Dev Agent Record pour le détail du correctif (helper partagé `loadOwnedObligation`).
- **Garde de statut (Task 2)** nouvelle — l'ancien code ne vérifiait jamais `status` avant modification. Cohérent avec le pattern "deux couches de protection" (Story 1.3/1.4/1.5) : la page cache déjà les Obligations non `pending_review`, le Server Action doit aussi refuser.
- **Validation des champs (Task 3)** : absente aujourd'hui, alignée sur le pattern déjà utilisé par `createBuilding` (validation manuelle, message d'erreur en français, pas de zod — cf. `project-context.md`). Motivée par un vrai risque de crash (colonne `date` Postgres recevant une chaîne vide), pas par principe.
- **Tests** : toujours aucune infrastructure de test dans le repo — valider par `typecheck` + `build` + test manuel réel, comme toutes les Stories précédentes.
- **Ce que cette story NE fait PAS** : ne touche pas `approveObligation`/`discardObligation` (Story 2.4), ne touche pas l'enum `obligations.status` (pas de nouveau statut de rejet, FR5), aucune migration Drizzle, aucune nouvelle UI (le formulaire de `/review` existe déjà et n'a pas besoin de changement visuel).
- **`gardien-site/`** (répertoire racine, dépôt git distinct) n'a aucun rapport avec cette story.

### Project Structure Notes

- Fichiers **modifiés** : `src/lib/actions.ts` (`updateObligation` : signature sans `buildingId`, rechargement de l'Obligation, `requireBuildingAccess(obligation.buildingId)`, garde de statut, validation des champs requis), `src/app/buildings/[id]/review/page.tsx` (binding de `updateObligation` sans `buildingId`).
- Aucun fichier nouveau, aucune migration de schéma.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Epic 2: Suivi des obligations / Story 2.3]
- [Source: _bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md#AD-6 (toute lecture/écriture scopée à un Immeuble appelle requireBuildingAccess avant d'exécuter la requête)]
- [Source: _bmad-output/implementation-artifacts/1-5-acces-scope-par-role.md — pattern "deux couches de protection" (page = confort, Server Action = vraie garantie), `requireBuildingAccess` déjà appliqué mais pas encore à la bonne source de vérité pour les Obligations]
- [Source: src/lib/actions.ts, src/lib/access.ts, src/db/schema.ts, src/app/buildings/[id]/review/page.tsx — état actuel du code]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 5 (bmad-dev-story)

### Debug Log References

- Aucun problème d'outillage rencontré. `npm run typecheck`/`npm run build` sans écart cette fois (contrairement aux Stories 2.1/2.2 qui avaient dû exporter `DATABASE_URL` manuellement pour des scripts `tsx` — non nécessaire ici, aucun script `tsx` impliqué).

### Completion Notes List

- `updateObligation` (`src/lib/actions.ts`) : signature réduite à `(obligationId: number, formData: FormData)` — le paramètre `buildingId` fourni par l'appelant est retiré. La fonction recharge désormais l'Obligation par id en premier, dérive `buildingId` de cette ligne rechargée, et appelle `requireBuildingAccess(obligation.buildingId)` — fermant un trou où un Gestionnaire aurait pu prouver un accès légitime à un Immeuble A tout en ciblant une Obligation d'un Immeuble B via l'ancien paramètre non vérifié.
- Garde de statut ajoutée : `obligation.status !== "pending_review"` lève désormais une erreur — seule une Obligation « à valider » est modifiable (AC 1 littéral), cohérent avec le pattern "deux couches de protection" déjà établi.
- Validation des champs requis ajoutée (`label`, `periodicity`, `nextDueDate` non vides) — empêche un `nextDueDate` vidé de provoquer une erreur de cast Postgres brute sur la colonne `date` ; message clair en français à la place.
- `src/app/buildings/[id]/review/page.tsx` : binding `updateObligation.bind(null, o.id)` (retrait de `buildingId`, devenu inutile).
- `npm run typecheck` et `npm run build` passent sans erreur.
- **Vérification end-to-end réelle par navigateur (Playwright) contre Supabase** : `gestionnaire3@cabinet-test.fr` modifie une Obligation `pending_review` existante → enregistré et persistant après rechargement complet. Soumission avec échéance vidée → erreur claire `"Libellé, périodicité et échéance sont requis"`, aucune corruption de la ligne en base (revérifiée après rechargement). `admin2@cabinet-test.fr` (Cabinet 2, zéro Immeuble) → navigation directe vers `/buildings/1/review` (Cabinet 1) toujours redirigée silencieusement vers `/`, garde de page non régressée.
- **Écart assumé** : le vecteur d'attaque originel (buildingId légitime + obligationId d'un autre Immeuble) n'est plus reproductible en test manuel car le paramètre exploité a été supprimé, pas seulement validé — il n'existe plus de valeur à falsifier. Vérifié par lecture de code que `requireBuildingAccess` ne reçoit plus que la valeur rechargée depuis Drizzle.
- Aucune régression observée sur les flux existants (dépôt de contrat, extraction). Aucune erreur console inattendue.
- Toujours aucune infrastructure de test dans le repo — validé par `typecheck` + `build` + test manuel réel, comme toutes les Stories précédentes.

**Post-review (patches + décision appliqués après `code-review`) :**

- **Décision utilisateur : le trou d'IDOR d'`approveObligation`/`discardObligation` a été corrigé maintenant plutôt que différé à la Story 2.4.** Extraction d'un helper partagé `loadOwnedObligation(obligationId)` dans `src/lib/actions.ts` : recharge l'Obligation, dérive `buildingId` de la ligne rechargée, appelle `requireBuildingAccess`, et renvoie un message d'erreur **identique** ("Obligation introuvable ou accès refusé") que l'Obligation n'existe pas ou que l'accès soit refusé — ferme aussi l'oracle d'énumération. `approveObligation`/`discardObligation` perdent leur paramètre `buildingId` (même traitement qu'`updateObligation`), utilisent désormais ce helper, et n'autorisent l'action que sur une Obligation `pending_review` (garde de statut ajoutée aux deux, absente avant).
- L'`UPDATE`/`DELETE` final des trois fonctions revérifie désormais `status = 'pending_review'` **dans la clause `WHERE`** elle-même (avec `.returning()`), pas seulement dans une lecture préalable séparée — ferme la fenêtre de course où l'Obligation aurait pu changer de statut entre le rechargement et l'écriture ; zéro ligne retournée déclenche une erreur explicite au lieu d'un succès silencieux.
- `obligationId` validé comme entier (`Number.isInteger`) dans `loadOwnedObligation`, partagé par les trois fonctions.
- Validation de `nextDueDate` étendue : `Number.isNaN(Date.parse(nextDueDate))` rejette désormais une date non vide mais malformée (ex. `"not-a-date"`), pas seulement une valeur vide — message ajusté en `"Libellé, périodicité et échéance (date valide) sont requis"`.
- `src/app/buildings/[id]/review/page.tsx` : bindings `approveObligation.bind(null, o.id)` et `discardObligation.bind(null, o.id)` (retrait de `buildingId`, même traitement qu'`updateObligation`).
- Re-vérifié après patches : `typecheck` + `build` passent. Test navigateur réel : soumission d'une échéance malformée (`"not-a-date"`, en changeant temporairement le type de l'`<input>` via JS pour contourner la validation native du navigateur) → erreur claire, aucune corruption de la ligne. Approbation d'une Obligation via `/buildings/1/review` → disparaît de la liste "à valider" et apparaît dans le Registre (`/buildings/1`). Suppression d'une autre Obligation → disparaît sans erreur. Aucune erreur console inattendue sur l'ensemble du parcours.
- **Écart assumé (inchangé après les patches)** : le vecteur d'attaque IDOR original (buildingId légitime + obligationId d'un autre Immeuble) n'est reproductible pour aucune des trois fonctions désormais, car le paramètre exploité a été supprimé partout, pas seulement validé.
- Toutes les décisions/patches de cette revue sont détaillés dans la section Review Findings ci-dessous.

### File List

- `src/lib/actions.ts` (modifié, puis re-modifié post-review — `updateObligation`/`approveObligation`/`discardObligation` : helper partagé `loadOwnedObligation`, signatures sans `buildingId`, garde de statut atomique via `.returning()`, validation de date, message d'erreur uniforme)
- `src/app/buildings/[id]/review/page.tsx` (modifié, puis re-modifié post-review — bindings des trois actions sans `buildingId`)
- `_bmad-output/implementation-artifacts/deferred-work.md` (modifié — nouveaux items différés de cette revue)

### Review Findings

- [x] [Review][Decision] `approveObligation` et `discardObligation` partagent exactement le même trou d'IDOR que `updateObligation` avait avant cette story — un Gestionnaire ayant accès à l'Immeuble A pourrait approuver/supprimer une Obligation de l'Immeuble B en passant un `buildingId` légitime (A) avec un `obligationId` d'un autre Immeuble (B). De plus, `discardObligation` n'a **aucune** garde de statut (peut supprimer une Obligation déjà `approved`, donc déjà dans le Registre officiel) et `approveObligation` non plus. La story a explicitement différé ce correctif à la Story 2.4 (FR4/FR5) — mais cela laisse une fenêtre d'exploitation réelle et actuelle en production entre maintenant et la livraison de 2.4. Le correctif est sans ambiguïté (reproduire exactement le pattern de `updateObligation`), mais élargir le périmètre de cette story est un choix pour l'utilisateur. [src/lib/actions.ts]
- [x] [Review][Patch] La validation de `nextDueDate` ne rejette que les valeurs vides, pas les valeurs malformées (ex. `"not-a-date"`) — une chaîne non vide mais invalide atteint directement la colonne Postgres `date` et provoque exactement l'erreur de cast brute que la Task 3 visait à éviter. [src/lib/actions.ts — updateObligation]
- [x] [Review][Patch] Aucune vérification du nombre de lignes affectées entre le rechargement de l'Obligation et l'`UPDATE` final — si l'Obligation est approuvée/supprimée/modifiée par une autre requête entre les deux, l'`UPDATE` peut silencieusement ne toucher aucune ligne (ou écraser un changement de statut concurrent) sans qu'aucune erreur ne remonte à l'appelant. [src/lib/actions.ts — updateObligation]
- [x] [Review][Patch] `obligationId` non validé comme entier avant la requête Drizzle — une valeur malformée/NaN issue d'un appel forgé pourrait remonter comme une erreur brute du driver plutôt qu'un message clair. [src/lib/actions.ts — updateObligation]
- [x] [Review][Patch] Oracle d'énumération : les messages d'erreur "Obligation introuvable" et "Accès refusé à cet Immeuble" sont distinguables, permettant à un appelant non autorisé de déduire si un `obligationId` donné existe. [src/lib/actions.ts — updateObligation]
- [x] [Review][Defer] Aucune limite de longueur ni contrainte sur `label`/`periodicity`/`provider`, et `periodicity` accepte n'importe quelle chaîne libre plutôt qu'un vocabulaire validé — deferred, pre-existing (comportement du code brownfield déjà en place avant cette story, non introduit ni aggravé ici) [src/lib/actions.ts]
- [x] [Review][Defer] Aucune infrastructure de test automatisé pour `updateObligation` — deferred, pre-existing (même lacune projet-wide qu'à chaque story précédente) [src/lib/actions.ts]
- [x] [Review][Defer] Absence de `error.tsx`/`global-error.tsx` dans `src/app` — en production, un `throw new Error(...)` dans un Server Action est remplacé par la page d'erreur générique de Next.js (digest), pas le message français voulu. Concerne **toutes** les actions du projet depuis la Story 1.1 (`createBuilding` y compris), pas seulement celles de cette story — hors périmètre d'une story isolée, nécessiterait une story dédiée (`error.tsx` + probable migration vers `useActionState`). [src/app/**]
