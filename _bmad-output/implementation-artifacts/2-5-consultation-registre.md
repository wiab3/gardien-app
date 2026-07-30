---
baseline_commit: e1dcce22ed7dafda6a2e85c9f1f5ad185c327910
---

# Story 2.5: Consultation du Registre (FR9)

Status: done

## Story

En tant qu'utilisateur avec accès à un Immeuble,
Je veux consulter son Registre,
Afin d'avoir une vue claire de ce qui est suivi.

## Acceptance Criteria

1. **Given** des Obligations approuvées sur un Immeuble auquel j'ai accès, **When** je consulte le Registre, **Then** je vois la liste triée par échéance croissante.
2. **Given** une Obligation « à valider » ou rejetée, **When** je consulte le Registre, **Then** elle n'y apparaît pas.
3. **Given** un utilisateur sans accès, **When** il tente de consulter, **Then** l'accès est refusé.

[Source: _bmad-output/planning-artifacts/epics.md#Story 2.5]

## Tasks / Subtasks

- [x] **Task 1 — Confirmer que les 3 AC sont déjà satisfaites par le code existant (AC: 1, 2, 3)**
  - [x] **Lire entièrement `src/app/buildings/[id]/page.tsx` avant toute chose.** État actuel (déjà en place, ancien flux "US-004", brownfield) :
    ```ts
    const registry = await db
      .select()
      .from(obligations)
      .where(and(eq(obligations.buildingId, buildingId), eq(obligations.status, "approved")))
      .orderBy(asc(obligations.nextDueDate));
    ```
    — `eq(obligations.status, "approved")` exclut déjà `"pending_review"` **et** `"rejected"` (statut ajouté par la Story 2.4) sans aucun changement requis : le filtre est déjà strictement "approved uniquement", pas une liste d'exclusions à mettre à jour à chaque nouveau statut. **Satisfait déjà l'AC 2 littéralement, y compris pour le statut de rejet introduit après l'écriture de cette page.**
  - [x] `.orderBy(asc(obligations.nextDueDate))` trie déjà par échéance croissante. **Satisfait déjà l'AC 1.**
  - [x] `await requireBuildingAccess(buildingId)` est déjà appelé en tout premier, avec `redirect("/")` en cas d'échec (pattern établi Story 1.5). **Satisfait déjà l'AC 3.**
  - [x] **Conclusion : aucune des 3 AC ne nécessite de changement de code.** Cette story est une story de **vérification**, pas d'implémentation — confirmer par un test réel plutôt que supposer, car le tri/filtre n'a jamais été exercé avec plusieurs Obligations à des échéances différentes ni avec une Obligation rejetée dans le même Immeuble qu'une approuvée (les deux n'existaient pas encore en même temps avant la Story 2.4).

- [x] **Task 2 — Vérifier la non-régression et le comportement réel (AC: 1, 2, 3)**
  - [x] `npm run typecheck` passe
  - [x] `npm run build` passe
  - [x] Test manuel réel (navigateur, contre Supabase) sur l'Immeuble `Test Brownfield` (id=1, Cabinet 1) : l'Immeuble ne portait qu'une seule Obligation `approved` (id=2, échéance 2026-08-25) et deux `rejected` (id=1, id=4) au démarrage de cette story — insuffisant pour vérifier un vrai tri. Déposé un nouveau contrat (worker lancé en parallèle) → nouvelle Obligation `pending_review` créée (échéance 2026-08-27, différente des dates existantes) → approuvée via `/buildings/1/review`.
    - `/buildings/1` (Registre) affiche **exactement 2 lignes** (les deux `approved`), triées par `nextDueDate` croissante : `2026-08-25` puis `2026-08-27` — **AC 1 confirmé avec un vrai tri sur deux dates différentes**, pas seulement une liste à un seul élément.
    - Les deux Obligations `rejected` (id=1, id=4) **n'apparaissent pas** dans le Registre — **AC 2 confirmé**, y compris pour le statut de rejet introduit par la Story 2.4.
    - `admin2@cabinet-test.fr` (Cabinet 2, aucun Immeuble) → navigation directe vers `/buildings/1` (Cabinet 1) → redirection silencieuse vers `/` — **AC 3 confirmé, non régressé**.
    - Aucune erreur console inattendue (seul un 404 `favicon.ico` préexistant et sans rapport).
  - [x] **Aucun écart découvert** — les 3 AC étaient déjà satisfaites par le code existant, confirmé par test réel plutôt que par simple lecture de code. Aucune correction nécessaire.

## Dev Notes

- **Cette story est déjà entièrement implémentée** par le code brownfield existant (`src/app/buildings/[id]/page.tsx`, commenté "US-004" dans le code) et par les retrofits des Stories 1.5 (accès scopé) et 2.4 (statut de rejet exclu automatiquement par le même filtre `status = "approved"`, sans modification requise). **Aucune modification de code n'est attendue** pour satisfaire les 3 AC — le travail de cette story est de le prouver par un test réel, pas de le supposer.
- **Pourquoi un test réel malgré tout** : le filtre `status = "approved"` et le tri par échéance existent depuis le début, mais n'avaient jamais été testés avec les trois statuts (`pending_review`, `approved`, `rejected`) coexistant sur le même Immeuble — ce cas de figure n'existait qu'à partir de la fin de la Story 2.4. C'est l'occasion de le vérifier pour de vrai plutôt que de clore la story sur la seule lecture de code.
- **Si le test réel confirme tout sans écart** : ne pas chercher à "améliorer" le code pour justifier la story (pas de refactor, pas de nouvelle fonctionnalité non demandée — ex. pas de pagination, pas de filtre supplémentaire, pas d'export). Consigner simplement la vérification dans le Dev Agent Record.
- **Comptes et données de test disponibles** (Stories 1.5/2.1–2.4) : Immeuble `Test Brownfield` (id=1, Cabinet 1) porte actuellement au moins une Obligation `approved` (id=2) et deux `rejected` (id=1, id=4) suite aux tests des Stories précédentes — état de départ utile pour vérifier l'AC 2 sans avoir à recréer de données. `admin2@cabinet-test.fr` (Cabinet 2, aucun Immeuble) pour le test d'accès refusé (AC 3).
- **Tests** : toujours aucune infrastructure de test dans le repo — valider par `typecheck` + `build` + test manuel réel, comme toutes les Stories précédentes.
- **Ce que cette story NE fait PAS** : aucune nouvelle UI, aucune pagination, aucun filtre/tri additionnel non demandé par l'AC, aucune modification de schéma.
- **`gardien-site/`** (répertoire racine, dépôt git distinct) n'a aucun rapport avec cette story.

### Project Structure Notes

- **Aucun fichier modifié a priori** — cette story est une vérification. Si le test réel révèle un écart, le(s) fichier(s) concerné(s) seront `src/app/buildings/[id]/page.tsx` et/ou `src/lib/access.ts` selon la nature de l'écart.
- Aucune migration, aucun fichier nouveau.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Epic 2: Suivi des obligations / Story 2.5]
- [Source: _bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md#FR-9 Registre (Capability → Architecture Map) : `src/app/buildings/[id]/page.tsx`, AD-1, AD-6]
- [Source: _bmad-output/implementation-artifacts/2-4-approbation-rejet-obligation.md — introduction du statut `rejected`, confirmé exclu du Registre par le filtre existant sans modification]
- [Source: src/app/buildings/[id]/page.tsx, src/lib/access.ts, src/db/schema.ts — état actuel du code]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 5 (bmad-dev-story)

### Debug Log References

- Un premier appel `mcp__playwright__browser_navigate` a échoué (`Target page, context or browser has been closed`), transitoire — une seconde tentative immédiate a réussi. Non lié au code de cette story, même type d'aléa déjà rencontré à la Story 2.2.

### Completion Notes List

- **Aucune modification de code** — confirmé par lecture (Task 1) que les 3 AC étaient déjà satisfaites par `src/app/buildings/[id]/page.tsx` (filtre `status = "approved"`, tri `orderBy(asc(nextDueDate))`, `requireBuildingAccess` en garde), puis par test réel (Task 2) que cette lecture était correcte.
- `npm run typecheck` et `npm run build` passent sans erreur.
- **Vérification end-to-end réelle par navigateur (Playwright) contre Supabase**, avec un cas de test plus exigeant que le simple constat : l'Immeuble de test ne portait qu'une seule Obligation `approved` avant cette story (insuffisant pour prouver un tri) — déposé un nouveau contrat, laissé le worker le traiter, approuvé la nouvelle Obligation (échéance différente des Obligations existantes) pour obtenir deux lignes `approved` à des dates distinctes. Résultat : `/buildings/1` affiche les deux lignes triées par échéance croissante (AC 1), aucune des deux Obligations `rejected` de l'Immeuble n'apparaît (AC 2 — confirme au passage que le statut `rejected` introduit par la Story 2.4 est bien exclu sans qu'aucune modification de cette page n'ait été nécessaire), et `admin2@cabinet-test.fr` (autre Cabinet) reste redirigé loin de la page (AC 3).
- Aucune régression, aucune erreur console inattendue (seul un 404 `favicon.ico` préexistant, sans rapport).
- Toujours aucune infrastructure de test dans le repo — validé par `typecheck` + `build` + test manuel réel, comme toutes les Stories précédentes.
- **Ce que cette story ne fait délibérément pas** : aucune nouvelle UI, aucune pagination, aucun filtre/tri additionnel, aucune modification de schéma — le périmètre était entièrement de la vérification.
- Données de test conservées : Immeuble id=1 porte désormais 2 Obligations `approved` (id=2, échéance 2026-08-25 ; nouvelle, échéance 2026-08-27) et 2 `rejected` (id=1, id=4).

### File List

Aucun fichier modifié — story de vérification pure, aucun écart trouvé entre le comportement attendu et le comportement réel.
