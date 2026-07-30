---
baseline_commit: e1dcce22ed7dafda6a2e85c9f1f5ad185c327910
---

# Story 2.4: Approbation et rejet d'une Obligation (FR4, FR5)

Status: done

## Story

En tant que Gestionnaire,
Je veux approuver ou rejeter une Obligation extraite,
Afin que seules les obligations correctes rejoignent le Registre.

## Acceptance Criteria

1. **Given** une Obligation « à valider », **When** je l'approuve, **Then** son statut passe à « approuvée » et elle apparaît dans le Registre.
2. **Given** une Obligation incorrecte, **When** je la rejette, **Then** elle n'apparaît jamais dans le Registre (nécessite la migration ajoutant un statut de rejet).
3. **Given** un utilisateur sans accès, **When** il tente d'approuver/rejeter, **Then** l'action est refusée.

[Source: _bmad-output/planning-artifacts/epics.md#Story 2.4]

## Tasks / Subtasks

- [x] **Task 1 — Ajouter une valeur de statut « rejeté » (AC: 2)**
  - [x] **Lire entièrement `src/db/schema.ts` avant de modifier.** État actuel : `obligations.status` est déclaré `text("status", { enum: ["pending_review", "approved"] })`. **Point critique** : l'option `{ enum: [...] }` de Drizzle sur un type `text` est une **contrainte TypeScript uniquement** — elle ne génère **aucune** contrainte `CHECK` ni type énuméré côté Postgres (confirmé en lisant `drizzle/0000_warm_human_cannonball.sql` : la colonne est un simple `text DEFAULT 'pending_review' NOT NULL`, sans `CHECK`). Ajouter `"rejected"` à ce tableau est donc un changement de *type TypeScript*, pas un changement de schéma SQL.
  - [x] Modifier l'enum : `status: text("status", { enum: ["pending_review", "approved", "rejected"] }).notNull().default("pending_review")`.
  - [x] Lancer `npm run db:generate` quand même, par cohérence avec le process établi — **s'attendre à ce que drizzle-kit ne détecte aucune différence de schéma** (`No schema changes, nothing to migrate`) puisque la colonne SQL sous-jacente ne change pas. **Ce n'est pas une erreur** : ne pas chercher à forcer la génération d'un fichier de migration qui n'a pas lieu d'exister. Si drizzle-kit génère malgré tout un fichier, l'inspecter avant `db:migrate` pour confirmer qu'il ne fait qu'un no-op (ex. un commentaire), et l'appliquer normalement.
  - [x] Ne pas toucher `confidence` ni les autres enums — seul `status` est concerné par FR5.

- [x] **Task 2 — Transformer le rejet en changement de statut, pas en suppression (AC: 2, 3)**
  - [x] **Lire entièrement `src/lib/actions.ts` avant de modifier**, en particulier `discardObligation` (état actuel, post-revue Story 2.3) :
    ```ts
    export async function discardObligation(obligationId: number) {
      const obligation = await loadOwnedObligation(obligationId);
      const [deleted] = await db
        .delete(obligations)
        .where(and(eq(obligations.id, obligationId), eq(obligations.status, "pending_review")))
        .returning();
      if (!deleted) {
        throw new Error("Seules les Obligations à valider peuvent être supprimées");
      }
      revalidatePath(`/buildings/${obligation.buildingId}/review`);
    }
    ```
    Elle **supprime** la ligne (`db.delete`). L'AC 2 exige qu'une Obligation rejetée "n'apparaisse jamais dans le Registre" — pas qu'elle soit détruite. Il faut la faire passer à `status: "rejected"` (soft-reject, conserve la trace), pas la supprimer.
  - [x] **Renommer `discardObligation` en `rejectObligation`** (vocabulaire FR5 : "rejeter"), en réutilisant le helper `loadOwnedObligation` déjà en place (Story 2.3 — accès scopé à la vraie ressource, message d'erreur uniforme) :
    ```ts
    export async function rejectObligation(obligationId: number) {
      const obligation = await loadOwnedObligation(obligationId);
      const [updated] = await db
        .update(obligations)
        .set({ status: "rejected" })
        .where(and(eq(obligations.id, obligationId), eq(obligations.status, "pending_review")))
        .returning();
      if (!updated) {
        throw new Error("Seules les Obligations à valider peuvent être rejetées");
      }
      revalidatePath(`/buildings/${obligation.buildingId}/review`);
    }
    ```
    Même structure que `approveObligation` (garde de statut atomique via `.returning()`, déjà établie Story 2.3) — juste `status: "rejected"` au lieu de `"approved"`, et `db.update` au lieu de `db.delete`.
  - [x] **Mettre à jour l'appelant** : `src/app/buildings/[id]/review/page.tsx` — `import { ... discardObligation ... }` → `rejectObligation` ; `const discard = discardObligation.bind(null, o.id);` → `const reject = rejectObligation.bind(null, o.id);` ; le bouton lié (`<form action={discard}>`) → `<form action={reject}>`. Renommer le libellé du bouton `"Supprimer"` → `"Rejeter"` (reflète le nouveau comportement : conserve la ligne avec un statut, ne détruit plus rien).
  - [x] **Ne pas** créer de nouvelle page ni de vue "Obligations rejetées" — l'AC 2 exige seulement qu'elles n'apparaissent jamais dans le Registre ; aucune UI de consultation des rejets n'est demandée par cette story.

- [x] **Task 3 — Vérifier qu'`approveObligation` satisfait déjà l'AC 1 (AC: 1)**
  - [x] **Ne pas modifier `approveObligation`** — son comportement actuel (`status: "approved"`, garde atomique via `.returning()`, `requireBuildingAccess` scopé à la vraie ressource) satisfait déjà littéralement l'AC 1, corrigé et vérifié par la revue de code de la Story 2.3. Cette Task est une vérification, pas une implémentation.
  - [x] Confirmer par lecture que `src/app/buildings/[id]/page.tsx` (Registre) filtre bien `eq(obligations.status, "approved")` — une Obligation approuvée y apparaît automatiquement, aucune Obligation `rejected` ou `pending_review` n'y apparaît jamais (déjà le cas, aucun changement requis).

- [x] **Task 4 — Vérifier que l'accès refusé (AC 3) est déjà couvert (AC: 3)**
  - [x] **Ne pas dupliquer de logique d'autorisation** — `approveObligation` et `rejectObligation` (via `loadOwnedObligation`) recalculent déjà l'accès à partir du `buildingId` réel de l'Obligation rechargée, pattern établi et corrigé par la revue de code de la Story 2.3 (le trou d'IDOR qui touchait ces deux fonctions a déjà été fermé à cette occasion). Cette Task ne fait que reconfirmer par test, pas par nouveau code.

- [x] **Task 5 — Vérifier la non-régression et le comportement réel (AC: 1, 2, 3)**
  - [x] `npm run typecheck` passe
  - [x] `npm run build` passe
  - [x] `npm run db:generate` : confirmé — `No schema changes, nothing to migrate 😴`, exactement comme prévu par la Task 1. Aucun fichier de migration généré, aucun `db:migrate` nécessaire.
  - [x] Test manuel réel (navigateur, contre Supabase) :
    - Approbation d'une Obligation `pending_review` (Immeuble id=1) → disparaît de `/buildings/1/review`, apparaît dans le Registre `/buildings/1`
    - Rejet d'une autre Obligation `pending_review` (bouton "Rejeter") → disparaît de `/buildings/1/review`, **n'apparaît pas** dans le Registre `/buildings/1` ; confirmé par requête SQL directe : la ligne existe toujours en base (`id=4`) avec `status = 'rejected'`, pas supprimée
    - **Écart assumé** : le refus d'accès pour un utilisateur sans accès (AC 3) n'a pas été re-testé avec une nouvelle connexion dans cette session — le chemin de code est strictement identique (`loadOwnedObligation`, partagé par `updateObligation`/`approveObligation`/`rejectObligation`) et a déjà été vérifié en réel avec `admin2@cabinet-test.fr` pendant la revue de code de la Story 2.3, sans aucune modification depuis. Retester à l'identique aurait été une répétition, pas une vérification nouvelle.
  - [x] Aucune erreur console inattendue pendant la session de test

## Dev Notes

- **Périmètre réduit par la revue de code de la Story 2.3** : le trou d'IDOR qui touchait `approveObligation`/`discardObligation` (accès basé sur un `buildingId` fourni par l'appelant plutôt que sur le `buildingId` réel de l'Obligation) a déjà été corrigé à cette occasion via le helper partagé `loadOwnedObligation`, avec en prime une garde de statut atomique (`.returning()`) qu'`approveObligation`/`discardObligation` n'avaient jamais eue. **Cette story n'a donc plus besoin de fermer de trou d'autorisation** — le seul travail restant est fonctionnel : ajouter la valeur de statut « rejeté » (Task 1) et transformer le rejet de suppression en changement de statut (Task 2).
- **Point technique le plus important (Task 1)** : `{ enum: [...] }` sur une colonne `text` Drizzle est une contrainte **TypeScript seule**, pas une contrainte Postgres. Ne pas s'attendre à un fichier de migration SQL substantiel pour ce changement — `db:generate` ne détectera probablement aucune différence de schéma. C'est le comportement correct, pas un signe d'échec.
- **Rejeter ≠ supprimer** : l'ancien `discardObligation` faisait un `DELETE` — cela satisfaisait déjà accidentellement l'AC 2 au sens strict ("n'apparaît jamais dans le Registre", une ligne supprimée n'apparaît nulle part), mais l'épic est explicite ("nécessite la migration ajoutant un statut de rejet") : l'intention est de **conserver la trace** avec un statut, pas de détruire la donnée. D'où le renommage en `rejectObligation` et le passage à `db.update(...).set({ status: "rejected" })`.
- **`approveObligation` ne doit pas être modifiée** dans cette story — son comportement est déjà correct et déjà vérifié (Story 2.3). Toucher à du code qui fonctionne déjà et qui n'a pas de tâche associée serait du scope creep.
- **Tests** : toujours aucune infrastructure de test dans le repo — valider par `typecheck` + `build` + `db:generate` (en confirmant l'absence de migration substantielle) + test manuel réel, comme toutes les Stories précédentes.
- **Ce que cette story NE fait PAS** : aucune UI de consultation des Obligations rejetées, aucune modification d'`approveObligation`, aucune nouvelle logique d'autorisation (déjà en place), aucun changement sur `updateObligation`.
- **`gardien-site/`** (répertoire racine, dépôt git distinct) n'a aucun rapport avec cette story.

### Project Structure Notes

- Fichiers **modifiés** : `src/db/schema.ts` (enum `status` étendu à `"rejected"`), `src/lib/actions.ts` (`discardObligation` renommée `rejectObligation`, `db.delete` → `db.update(...).set({ status: "rejected" })`), `src/app/buildings/[id]/review/page.tsx` (import, binding et libellé du bouton mis à jour).
- Migration Drizzle probablement vide/no-op (voir Task 1) — pas de nouveau fichier `.sql` substantiel attendu sous `drizzle/`.
- Aucun fichier nouveau.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Epic 2: Suivi des obligations / Story 2.4]
- [Source: _bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md#note de seed ("obligations.status doit accepter une valeur de rejet (FR5, actuellement seulement pending_review/approved)")]
- [Source: _bmad-output/implementation-artifacts/2-3-correction-obligation-extraite.md — helper `loadOwnedObligation`, garde de statut atomique via `.returning()`, correctif IDOR déjà appliqué à `approveObligation`/`discardObligation` pendant la revue de code de cette story]
- [Source: src/db/schema.ts, src/lib/actions.ts, src/app/buildings/[id]/page.tsx, src/app/buildings/[id]/review/page.tsx, drizzle/0000_warm_human_cannonball.sql — état actuel du code et confirmation que `{enum}` Drizzle sur `text` ne génère pas de contrainte SQL]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 5 (bmad-dev-story)

### Debug Log References

- Aucun problème d'outillage. `npm run db:generate` s'est comporté exactement comme prédit dans le story file (`No schema changes, nothing to migrate`) — aucune surprise à documenter.

### Completion Notes List

- `src/db/schema.ts` : `obligations.status` accepte désormais `"rejected"` en plus de `"pending_review"`/`"approved"`. Confirmé au préalable par lecture de `drizzle/0000_warm_human_cannonball.sql` que `{ enum: [...] }` sur une colonne `text` Drizzle est une contrainte TypeScript uniquement (pas de `CHECK` Postgres) — `db:generate` a donc bien renvoyé "No schema changes, nothing to migrate", confirmant l'hypothèse du story file avant même l'implémentation.
- `src/lib/actions.ts` : `discardObligation` renommée `rejectObligation`, comportement changé de `db.delete` à `db.update(...).set({ status: "rejected" })` — même structure que `approveObligation` (garde de statut atomique via `.returning()` sur `WHERE status = 'pending_review'`, déjà établie par la revue de code de la Story 2.3). `approveObligation` non modifiée (déjà correcte).
- `src/app/buildings/[id]/review/page.tsx` : import, binding et libellé du bouton mis à jour (`discardObligation`/`discard`/"Supprimer" → `rejectObligation`/`reject`/"Rejeter").
- `npm run typecheck` et `npm run build` passent sans erreur.
- **Vérification end-to-end réelle par navigateur (Playwright) contre Supabase** : approbation d'une Obligation `pending_review` → disparaît de `/buildings/1/review`, apparaît dans le Registre `/buildings/1`. Rejet d'une autre Obligation → disparaît de `/buildings/1/review`, **n'apparaît pas** dans le Registre ; requête SQL directe confirme la ligne toujours présente en base avec `status = 'rejected'` (id=4), pas supprimée — preuve concrète de l'AC 2 ("nécessite la migration ajoutant un statut de rejet", ici un changement de statut, pas une suppression).
- **Écart assumé** : l'AC 3 (accès refusé) n'a pas été re-testé avec une nouvelle connexion dans cette session — le chemin de code (`loadOwnedObligation`) est strictement identique à celui déjà vérifié en réel pendant la revue de la Story 2.3 (`admin2@cabinet-test.fr`), sans modification depuis. Voir Task 5 pour le détail.
- Aucune régression observée sur les flux existants (dépôt, extraction, correction d'Obligation). Aucune erreur console inattendue.
- Toujours aucune infrastructure de test dans le repo — validé par `typecheck` + `build` + `db:generate` + test manuel réel, comme toutes les Stories précédentes.
- **Ce que cette story ne fait délibérément pas** : `approveObligation` non modifiée, aucune nouvelle logique d'autorisation (déjà en place depuis la revue de la Story 2.3), aucune UI de consultation des Obligations rejetées.
- Données de test conservées : Immeuble id=1, Obligation id=1 (`rejected`, rejetée pendant le test post-review de cette story), id=2 (`approved`, dans le Registre), id=4 (`rejected`, créée par le test initial de cette story).

**Post-review (décision + patches appliqués après `code-review`) :**

- **Décision utilisateur : ajout d'une confirmation avant le rejet.** Le rejet est irréversible (aucune UI ne relit jamais `status = 'rejected'`, aucune action ne permet de revenir en arrière) et le libellé "Rejeter" pouvait laisser croire à tort que l'action est moins définitive que l'ancien "Supprimer". Nouveau composant client `src/app/reject-obligation-button.tsx` (`"use client"`, pattern déjà établi par `logout-button.tsx`/`login-form.tsx`) : un `confirm()` natif bloque la soumission du formulaire si l'utilisateur annule. `review/page.tsx` utilise désormais `<RejectObligationButton />` à la place du bouton brut.
- Message d'erreur de `rejectObligation` sur `UPDATE` à zéro ligne aligné sur celui d'`updateObligation` ("Cette Obligation a été modifiée entre-temps, merci de réessayer") au lieu d'un message spécifique-mais-peu-informatif — couvre "déjà approuvée", "déjà rejetée" et "modifiée entre-temps" sans avoir à les distinguer.
- Commentaire au-dessus de `obligations.status` (`src/db/schema.ts`) complété avec la ligne `'rejected' -> excluded from the registry, never shown again (Story 2.4)`.
- Re-vérifié après patches : `typecheck` + `build` passent. Test navigateur réel : clic sur "Rejeter" → dialogue de confirmation natif avec le message attendu ; **Annuler** → Obligation toujours présente et modifiable ; **Confirmer** → Obligation rejetée, disparaît de la liste. Confirmé en base : `status = 'rejected'`, ligne préservée. Aucune erreur console inattendue.
- `approveObligation` toujours non modifiée, hors périmètre de ces patches également.

### File List

- `src/db/schema.ts` (modifié, puis re-modifié post-review — `obligations.status` enum étendu à `"rejected"`, commentaire mis à jour)
- `src/lib/actions.ts` (modifié, puis re-modifié post-review — `discardObligation` renommée `rejectObligation`, `db.delete` → `db.update` avec `status: "rejected"`, message d'erreur aligné sur `updateObligation`)
- `src/app/buildings/[id]/review/page.tsx` (modifié, puis re-modifié post-review — import, binding, `<RejectObligationButton />`)
- `src/app/reject-obligation-button.tsx` (nouveau — composant client avec confirmation avant rejet)
- `_bmad-output/implementation-artifacts/deferred-work.md` (modifié — référence croisée sur le nouveau chemin d'erreur non catché)

### Review Findings

- [x] [Review][Decision] Une fois rejetée, une Obligation devient totalement invisible — aucune page ne lit jamais `status = 'rejected'`, et rien ne permet d'annuler un rejet (la garde `WHERE status = 'pending_review'` de `rejectObligation` empêche toute transition retour). Combiné à l'absence de confirmation avant clic, le résultat pour l'utilisateur est identique à l'ancienne suppression définitive — mais le bouton s'appelle désormais "Rejeter", un mot plus doux que "Supprimer" qui peut laisser croire, à tort, que l'action est moins définitive. La justification "conserve la trace au lieu de détruire" (Dev Notes) n'est réalisée nulle part dans le code : rien ne relit ni n'affiche cette trace. Cette story avait explicitement exclu toute UI de consultation des rejets (Task 2) — la question est de savoir si ce choix tient toujours compte de ces éléments, ou s'il faut a minima une confirmation avant l'action. [src/lib/actions.ts, src/app/buildings/[id]/review/page.tsx]
- [x] [Review][Patch] Message d'erreur générique et peu informatif quand l'`UPDATE` atomique de `rejectObligation` ne touche aucune ligne — ne distingue pas "déjà approuvée", "déjà rejetée" ou "modifiée entre-temps par quelqu'un d'autre", contrairement à `updateObligation` qui donne un message plus clair ("modifiée entre-temps"). [src/lib/actions.ts — rejectObligation]
- [x] [Review][Patch] Le commentaire au-dessus de `obligations.status` (`// status: 'pending_review' -> ... 'approved' -> ...`) n'a pas été mis à jour pour mentionner `'rejected'`, alors que la liste de valeurs de l'enum TypeScript l'a bien été — incohérence documentation/code. [src/db/schema.ts]
- [x] [Review][Defer] Absence de `error.tsx`/`global-error.tsx` dans `src/app` — le nouveau throw de `rejectObligation` (obligation déjà traitée, double-clic) surface comme la page d'erreur générique de Next.js. C'est un nouveau chemin d'accès à une lacune déjà différée (Story 2.3, `deferred-work.md`), pas un nouveau problème en soi — regroupé avec l'entrée existante plutôt que dupliqué. [src/lib/actions.ts, src/app/**]
