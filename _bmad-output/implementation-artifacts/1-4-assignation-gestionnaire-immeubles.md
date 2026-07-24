---
baseline_commit: 3eb66fb0c9108dcfdadb5602be6bc95f90f997be
---

# Story 1.4: Assignation d'un Gestionnaire à des Immeubles (FR7)

Status: review

## Story

En tant qu'Administrateur,
Je veux assigner un ou plusieurs Immeubles à un Compte Gestionnaire,
Afin qu'il ne gère que son portefeuille.

## Acceptance Criteria

1. **Given** un Compte Gestionnaire et des Immeubles de mon Cabinet, **When** j'assigne un ou plusieurs Immeubles, **Then** l'assignation est enregistrée.
2. **Given** une assignation existante, **When** je retire un Immeuble, **Then** l'accès disparaît.
3. **And** seul un Administrateur peut assigner/désassigner.

[Source: _bmad-output/planning-artifacts/epics.md#Story 1.4]

## Tasks / Subtasks

- [x] **Task 1 — Table `assignments` (Compte ↔ Immeuble) (AC: 1, 2)**
  - [x] Ajouter à `src/db/schema.ts` : table `assignments` — `id` serial PK, `userId` (text, FK → `user.id`, `onDelete: "cascade"`), `buildingId` (integer, FK → `buildings.id`, `onDelete: "cascade"`), `createdAt` timestamp default now. Contrainte unique sur `(userId, buildingId)` (`uniqueIndex` Drizzle) — empêche une double assignation du même Immeuble au même Compte
  - [x] C'est la table `ASSIGNATION` déjà prévue dans l'ERD de `ARCHITECTURE-SPINE.md` (« Compte ↔ Immeuble, Gestionnaire only »)
  - [x] `npm run db:generate` (`drizzle/0002_aspiring_harrier.sql`) puis `npm run db:migrate` appliqué avec succès contre l'instance Supabase existante
- [x] **Task 2 — Server Actions d'assignation (AC: 1, 2, 3)**
  - [x] Ajouter à `src/lib/actions.ts` : `assignBuildingToGestionnaire(gestionnaireId: string, buildingId: number)` et `unassignBuildingFromGestionnaire(gestionnaireId: string, buildingId: number)` — même style que `approveObligation`/`discardObligation` (arguments liés via `.bind()`, pas de `FormData`)
  - [x] Les deux appellent `requireAdministrateur()` en premier (AC 3)
  - [x] Les deux **vérifient l'appartenance au Cabinet de l'appelant** avant d'agir : le Compte cible doit être un Gestionnaire (`role: "gestionnaire"`) avec `cabinetId` égal à celui de l'Administrateur, ET l'Immeuble cible doit avoir le même `cabinetId` — sinon `throw new Error(...)`. C'est ce qui garantit littéralement l'AC 1 (« des Immeubles de mon Cabinet »), pas une simple bonne pratique
  - [x] `assignBuildingToGestionnaire` : `insert` dans `assignments`, `.onConflictDoNothing()` (idempotent si déjà assigné)
  - [x] `unassignBuildingFromGestionnaire` : `delete` de la ligne correspondante
  - [x] `revalidatePath("/administration")` dans les deux
- [x] **Task 3 — UI d'assignation sur `/administration` (AC: 1, 2)**
  - [x] Modifier `src/app/administration/page.tsx` : pour chaque Compte Gestionnaire listé, afficher la liste des Immeubles du Cabinet courant (`where(eq(buildings.cabinetId, cabinetId))`) avec un bouton **Assigner** ou **Retirer** selon l'état actuel (déterminé par une requête sur `assignments` par Gestionnaire)
  - [x] Chaque bouton est son propre `<form>` avec l'action liée (`assignBuildingToGestionnaire.bind(null, g.id, b.id)` ou l'inverse), pas de sélecteur multi-choix ni de composant client — voir Dev Notes sur l'écart avec `EXPERIENCE.md`
- [x] **Task 4 — Vérifier la non-régression et le comportement réel**
  - [x] `npm run typecheck` passe
  - [x] `npm run build` passe
  - [x] Test manuel réel (navigateur) contre l'instance Supabase existante : assignation de l'Immeuble Test Brownfield au Gestionnaire `gestionnaire1@cabinet-test.fr` (Story 1.3) → ligne créée en base ; retrait → ligne supprimée ; tentative avec le 2e Administrateur (Cabinet 2, aucun Immeuble) → aucun Immeuble à assigner ne lui est proposé (cohérent avec l'isolation déjà vérifiée en Story 1.3)

## Dev Notes

- **Paradigme (AD-1)** : Server Actions dans `src/lib/actions.ts`, pas de nouveau fichier. `requireAdministrateur()` (Story 1.3, `src/lib/access.ts`) réutilisé tel quel, sans modification.
- **Écart assumé avec `EXPERIENCE.md`** : le Component Pattern « Sélecteur d'Immeuble assignés » suppose un multi-sélecteur shadcn (`Combobox`/`Command`, voir `DESIGN.md`). **shadcn/ui n'est pas installé dans le code** (toujours du Tailwind brut à ce stade — ni la Story 1.2 ni la 1.3 ne l'ont introduit). Installer shadcn maintenant pour une seule liste de boutons serait disproportionné. Cette story implémente l'intention fonctionnelle (choisir quels Immeubles sont assignés à quel Gestionnaire) avec des boutons Assigner/Retirer individuels, dans le style déjà établi par `approveObligation`/`discardObligation` — pas un multi-select. Si shadcn est adopté plus tard, cet écran sera un candidat naturel à migrer.
- **Vérification d'appartenance au Cabinet — le vrai cœur de cette story.** L'AC 1 dit « des Immeubles de **mon** Cabinet » : sans le double contrôle (Gestionnaire cible ET Immeuble cible dans le même Cabinet que l'appelant), un Administrateur pourrait en théorie assigner un Immeuble d'un autre Cabinet, ou assigner un Immeuble à un Gestionnaire d'un autre Cabinet. Les deux Server Actions doivent vérifier ça avant d'écrire quoi que ce soit.
- **`assignments` est un nouveau concept, distinct de `requireBuildingAccess` (AD-6, Story 1.5)** : cette story ne fait que gérer les lignes d'assignation. Rien ne consomme encore cette table pour restreindre l'accès au Portefeuille — c'est explicitement le rôle de la Story 1.5. Ne pas anticiper le filtrage du Portefeuille ici.
- **Comptes de test disponibles** (Stories 1.1/1.3) : `admin@cabinet-test.fr` (Cabinet 1, a l'Immeuble Test Brownfield et le Gestionnaire `gestionnaire1@cabinet-test.fr`), `admin2@cabinet-test.fr` (Cabinet 2, aucun Immeuble ni Gestionnaire).
- **Tests** : toujours aucune infrastructure de test — valider par `typecheck` + `build` + test manuel réel, comme les Stories précédentes.

### Project Structure Notes

- Fichier **modifié** : `src/db/schema.ts` (table `assignments`), `src/lib/actions.ts` (2 nouvelles actions), `src/app/administration/page.tsx` (UI d'assignation ajoutée à l'existant de la Story 1.3).
- Aucun fichier nouveau — tout s'ajoute aux fichiers déjà en place depuis les Stories 1.1-1.3.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Epic 1: Comptes & accès / Story 1.4]
- [Source: _bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md#AD-1, AD-6, Structural Seed (ERD, table ASSIGNATION), Capability → Architecture Map]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-gardien-app-2026-07-24/DESIGN.md#Components (sélecteur multi-immeubles, shadcn), EXPERIENCE.md#Component Patterns (Sélecteur d'Immeuble assignés), Key Flows (Flow 3 — intégration d'un Gestionnaire)]
- [Source: _bmad-output/implementation-artifacts/1-3-creation-compte-gestionnaire.md — `requireAdministrateur()`, comptes de test, pattern de vérification par Cabinet]
- [Source: src/lib/actions.ts (pattern `.bind()` dans `review/page.tsx`), src/app/administration/page.tsx, src/db/schema.ts — état actuel du code]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 5 (bmad-dev-story)

### Debug Log References

- Aucun problème de typage rencontré (contrairement à la Story 1.3) : `assertSameCabinet` reçoit `adminSession.user.cabinetId` seulement après un garde explicite `== null`, donc jamais `undefined` au moment de l'appel — pas besoin d'assertion non-null.

### Completion Notes List

- Table `assignments` ajoutée à `src/db/schema.ts` (`assignments_user_building_idx` unique sur `(userId, buildingId)`), migration `drizzle/0002_aspiring_harrier.sql` générée et appliquée avec succès contre l'instance Supabase existante.
- `assignBuildingToGestionnaire` / `unassignBuildingFromGestionnaire` ajoutées à `src/lib/actions.ts`, avec un helper interne `assertSameCabinet` partagé par les deux (évite la duplication de la double vérification Gestionnaire+Immeuble décrite dans les Dev Notes). Les deux appellent `requireAdministrateur()` en premier — même pattern « deux couches de protection » que la Story 1.3.
- UI `/administration` étendue : chaque Gestionnaire liste les Immeubles de son Cabinet avec un bouton Assigner/Retirer par `<form>` individuel (pas de multi-select shadcn — écart assumé documenté dans les Dev Notes du story file).
- `npm run typecheck` et `npm run build` (avec `DATABASE_URL`/`BETTER_AUTH_SECRET` factices) passent sans erreur.
- **Vérification end-to-end réelle par navigateur (Playwright) contre Supabase** : connecté en `admin@cabinet-test.fr`, assignation de l'Immeuble Test Brownfield à `gestionnaire1@cabinet-test.fr` → bouton passe à "Retirer", ligne confirmée en base (`select` direct sur `assignments`) ; clic sur "Retirer" → bouton repasse à "Assigner", ligne confirmée supprimée en base (`count = 0`). Reconnecté avec `admin2@cabinet-test.fr` (Cabinet 2, sans Immeuble) : page Administration affiche "Aucun Gestionnaire pour le moment." (isolation déjà connue depuis la Story 1.3) ; création d'un Gestionnaire de test (`gestionnaire2@cabinet-test.fr`) pour exercer explicitement le nouveau chemin de code "aucun Immeuble à assigner" → message "Aucun Immeuble à assigner dans ce Cabinet." confirmé à l'écran, prouvant que le filtrage par Cabinet fonctionne aussi côté UI d'assignation et pas seulement côté liste des Gestionnaires.
- Aucune régression observée sur les flux existants (connexion, portefeuille, création de Compte Gestionnaire).
- Toujours aucune infrastructure de test dans le repo — validé par `typecheck` + `build` + test manuel réel, comme les Stories précédentes.
- Comptes de test conservés en base (pattern établi depuis la Story 1.1) : `gestionnaire2@cabinet-test.fr` / `MotDePasse789!` s'ajoute aux comptes existants.

### File List

- `src/db/schema.ts` (modifié — table `assignments`)
- `drizzle/0002_aspiring_harrier.sql` (nouveau — migration)
- `src/lib/actions.ts` (modifié — `assignBuildingToGestionnaire`, `unassignBuildingFromGestionnaire`, helper `assertSameCabinet`)
- `src/app/administration/page.tsx` (modifié — UI d'assignation par Gestionnaire)
