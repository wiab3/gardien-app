---
baseline_commit: 281b4d3eb7e091f4382f61be7ff6c932c381ae1a
---

# Story 1.5: Accès scopé par Rôle (FR8, AD-6)

Status: review

## Story

En tant que Gestionnaire,
Je ne vois que mes Immeubles assignés ; en tant qu'Administrateur, je vois tous les Immeubles du Cabinet,
Afin que chacun n'accède qu'à son périmètre.

## Acceptance Criteria

1. **Given** un Gestionnaire assigné à 2 Immeubles sur 5, **When** il consulte la liste, **Then** il ne voit que ses 2 Immeubles.
2. **Given** un Administrateur, **When** il consulte la liste, **Then** il voit les 5 Immeubles du Cabinet (jamais ceux d'un autre Cabinet).

[Source: _bmad-output/planning-artifacts/epics.md#Story 1.5]

## Tasks / Subtasks

- [x] **Task 1 — Helper d'autorisation `requireBuildingAccess` (AC: 1, 2)**
  - [x] Ajouter à `src/lib/access.ts` (à côté de `requireAdministrateur`, sans le modifier) : `requireBuildingAccess(buildingId: number)`
  - [x] Lit la session comme `requireAdministrateur` (`auth.api.getSession({ headers: await headers() })`), lève une erreur si absente. **Écart assumé avec la signature `requireBuildingAccess(compte, buildingId)` d'`ARCHITECTURE-SPINE.md` (AD-6)** : ce codebase a déjà établi, avec `requireAdministrateur()`, la convention de lire la session en interne plutôt que de la recevoir en paramètre — appliquer la même convention ici pour rester cohérent avec le code existant plutôt qu'avec la formulation abstraite du spine
  - [x] Charge l'Immeuble ciblé (`db.select().from(buildings).where(eq(buildings.id, buildingId))`) ; si absent OU si `building.cabinetId !== session.user.cabinetId` → `throw new Error(...)` (couvre à la fois "Immeuble inexistant" et "Immeuble d'un autre Cabinet", pour l'Administrateur ET le Gestionnaire)
  - [x] Si `session.user.role === "administrateur"` → accès autorisé dès que le contrôle de Cabinet ci-dessus passe (pas de ligne d'assignation nécessaire, cf. AD-6 : "un Administrateur a accès à tous les Immeubles de son Cabinet par son Rôle seul")
  - [x] Si `session.user.role === "gestionnaire"` → vérifier en plus qu'une ligne existe dans `assignments` pour `(userId: session.user.id, buildingId)` (`db.select().from(assignments).where(and(eq(assignments.userId, session.user.id), eq(assignments.buildingId, buildingId)))`) ; absente → `throw new Error(...)`
  - [x] Retourne la session (même pattern que `requireAdministrateur`, pour que l'appelant puisse réutiliser `session.user` sans un second appel)

- [x] **Task 2 — Portefeuille scopé par Rôle sur `/` (AC: 1, 2)**
  - [x] **Lire entièrement `src/app/page.tsx` avant de modifier** — état actuel : `const allBuildings = await db.select().from(buildings)` est **totalement non scopé**, montre tous les Immeubles de tous les Cabinets à tout le monde (confirmé par test manuel Story 1.4 : `admin2@cabinet-test.fr`, Cabinet 2, voit "Immeuble Test Brownfield" qui appartient au Cabinet 1). C'est précisément le trou que cette story ferme.
  - [x] Remplacer la requête par une version scopée par Rôle :
    - Si `session.user.role === "administrateur"` : `db.select().from(buildings).where(eq(buildings.cabinetId, session.user.cabinetId))`
    - Si `session.user.role === "gestionnaire"` : jointure `buildings` ↔ `assignments` filtrée sur `assignments.userId = session.user.id` (`db.select({...}).from(buildings).innerJoin(assignments, eq(assignments.buildingId, buildings.id)).where(eq(assignments.userId, session.user.id))`)
  - [x] Garde défensive sur `session.user.cabinetId == null` avant la requête Administrateur (même pattern que `administration/page.tsx`, Story 1.3) — variable locale non-nullable après le garde, pas d'assertion `!`
  - [x] **Correctif nécessaire et lié, pas du scope creep** : `createBuilding` (`src/lib/actions.ts`) ne fixe aujourd'hui aucun `cabinetId` (`await db.insert(buildings).values({ name, address, postalCode })`) et ne vérifie même pas de session. Une fois le Portefeuille filtré par `cabinetId`, tout nouvel Immeuble créé resterait `cabinetId: null` et **disparaîtrait immédiatement de la vue de tout le monde** (ni l'Administrateur ni aucun Gestionnaire ne le verrait) — le formulaire "Ajouter un immeuble" casserait silencieusement. Corriger `createBuilding` pour qu'il lise la session (`auth.api.getSession`), lève une erreur si absente, et fixe `cabinetId: session.user.cabinetId` à l'insertion — sans quoi cette story laisse le système cassé de bout en bout, ce que le workflow dev-story interdit explicitement
  - [x] Un Gestionnaire peut-il créer un Immeuble ? Rien dans le PRD/epics ne le restreint à l'Administrateur (contrairement à `createGestionnaireAccount`, explicitement AC "seul un Administrateur peut...") — garder `createBuilding` accessible aux deux Rôles, juste avec une session valide

- [x] **Task 3 — Appliquer `requireBuildingAccess` en lecture sur les pages scopées à un Immeuble (AC: 1, 2)**
  - [x] `src/app/buildings/[id]/page.tsx` (Registre, FR9) — **aujourd'hui aucune vérification de session ni d'accès** (lu directement en Drizzle sans même vérifier qu'un utilisateur est connecté). Appeler `requireBuildingAccess(buildingId)` en premier ; si ça lève, `redirect("/")` (silencieux, même pattern que `administration/page.tsx`)
  - [x] `src/app/buildings/[id]/upload/page.tsx` — même vérification, même redirection
  - [x] `src/app/buildings/[id]/review/page.tsx` — même vérification, même redirection

- [x] **Task 4 — Appliquer `requireBuildingAccess` en écriture sur les Server Actions scopées à un Immeuble (AC: 1, 2 — la vraie protection, pas la page)**
  - [x] **Lire entièrement `src/lib/actions.ts` avant de modifier** — état actuel : `uploadContract`, `updateObligation`, `approveObligation`, `discardObligation` n'ont **aucune vérification d'accès**, contrairement à `createGestionnaireAccount`/`assignBuildingToGestionnaire` (Stories 1.3/1.4) qui appellent déjà `requireAdministrateur()`. C'est le trou concret qu'AD-6 est censé fermer : "toute lecture/écriture scopée à un Immeuble — depuis un Server Action ... — appelle `requireBuildingAccess` avant d'exécuter la requête"
  - [x] `uploadContract(buildingId, formData)` : appeler `requireBuildingAccess(buildingId)` en tout premier, avant `mkdir`/`writeFile`
  - [x] `updateObligation(obligationId, buildingId, formData)` : appeler `requireBuildingAccess(buildingId)` en premier
  - [x] `approveObligation(obligationId, buildingId)` : appeler `requireBuildingAccess(buildingId)` en premier
  - [x] `discardObligation(obligationId, buildingId)` : appeler `requireBuildingAccess(buildingId)` en premier
  - [x] Ne pas toucher `createBuilding` ici au-delà de la Task 2 (pas de notion d'Immeuble existant à vérifier — c'est une création, pas un accès à un Immeuble déjà scopé)

- [x] **Task 5 — Vérifier la non-régression et le comportement réel**
  - [x] `npm run typecheck` passe
  - [x] `npm run build` passe
  - [x] Test manuel réel (navigateur, Playwright) contre l'instance Supabase existante — **écart assumé** : le mot de passe de `gestionnaire1@cabinet-test.fr` (créé pendant la Story 1.3) n'a pas été noté dans les Dev Agent Records précédents et est irrécupérable (haché par Better Auth) ; un nouveau Compte de test `gestionnaire3@cabinet-test.fr` / `MotDePasseGestion3!` a été créé dans le Cabinet 1 pour porter la vérification Gestionnaire, `gestionnaire1` restant inchangé (toujours assigné à `Immeuble Test Brownfield`) :
    - État de départ en base (vérifié) : `Immeuble Test Brownfield` (id=1) a `cabinet_id = 1` ; `admin@cabinet-test.fr` Cabinet 1, `admin2@cabinet-test.fr` Cabinet 2 ; table `assignments` vide (nettoyée à la fin de la Story 1.4)
    - `admin2@cabinet-test.fr` (Cabinet 2) : Portefeuille affiche désormais "Aucun immeuble pour le moment." — **régression confirmée corrigée** (avant cette story, `Immeuble Test Brownfield` y apparaissait, observé pendant le test manuel de la Story 1.4)
    - `admin@cabinet-test.fr` (Cabinet 1) : Portefeuille affiche `Immeuble Test Brownfield`. Créé un 2e Immeuble de test (`Immeuble Test Second`, id=2) via le formulaire "Ajouter un immeuble" → apparaît immédiatement dans le Portefeuille de l'Administrateur et vérifié en base avec `cabinet_id = 1` (confirme le correctif `createBuilding` de la Task 2 — sans lui, il serait resté `cabinet_id = null` et invisible)
    - Assigné `Immeuble Test Brownfield` (id=1) à `gestionnaire1@cabinet-test.fr` via `/administration` (Story 1.4), `Immeuble Test Second` (id=2) laissé non assigné à quiconque
    - Créé `gestionnaire3@cabinet-test.fr` (Cabinet 1, non assigné) : Portefeuille vide bien que son Cabinet ait 2 Immeubles → prouve que l'accès Gestionnaire dépend de l'assignation, pas seulement du Cabinet. Navigation directe vers `/buildings/1`, `/buildings/1/upload`, `/buildings/1/review` → redirection silencieuse vers `/` dans les trois cas (Immeuble de son Cabinet mais non assigné)
    - Assigné `Immeuble Test Brownfield` (id=1) à `gestionnaire3@cabinet-test.fr` également (assignation multiple au même Immeuble) → reconnecté, son Portefeuille affiche désormais exactement `Immeuble Test Brownfield` (1 Immeuble sur 2 disponibles dans le Cabinet — la forme exacte de l'AC 1) et **pas** `Immeuble Test Second`. Navigation directe vers `/buildings/1` → accès autorisé. Navigation directe vers `/buildings/2` (même Cabinet, non assigné) → redirigé silencieusement vers `/`
    - Aucune erreur console pendant toute la session de test
    - Laisser les données de test en l'état à la fin (pattern établi depuis la Story 1.1 — ne pas nettoyer)

## Dev Notes

- **Paradigme (AD-1, AD-6)** : `requireBuildingAccess` dans `src/lib/access.ts`, à côté de `requireAdministrateur` (Story 1.3), sans le modifier — deux helpers distincts pour deux vérifications distinctes (Rôle seul vs Rôle + Immeuble). C'est exactement la distinction déjà anticipée dans les Dev Notes de la Story 1.3.
- **Le vrai périmètre de cette story, au-delà de l'AC littéral** : l'AC ne parle que de la liste (`/`), mais AD-6 est explicite — *toute* lecture/écriture scopée à un Immeuble doit passer par le helper, pas seulement la page de listing. Sans les Tasks 3 et 4, un Gestionnaire non assigné pourrait deviner l'URL `/buildings/3` (ou soumettre directement le Server Action `approveObligation(3, ...)`) et agir sur un Immeuble qu'il ne voit même pas dans sa liste — la faille béante que Story 1.4 avait explicitement mise de côté ("rien ne consomme encore cette table pour restreindre l'accès — c'est le rôle de la Story 1.5").
- **Deux couches de protection, pas une seule** (pattern établi Story 1.3, réutilisé Story 1.4) : les pages `buildings/[id]/*` redirigent silencieusement (`redirect("/")`) si `requireBuildingAccess` lève — confort d'interface. Mais chaque Server Action correspondante doit **aussi** appeler `requireBuildingAccess` en premier — c'est la vraie garantie des AC, un appel direct au Server Action (sans passer par la page) doit être refusé.
- **Le correctif `createBuilding` (Task 2) n'est pas une extension de scope** : c'est une conséquence directe et nécessaire du filtrage introduit par cette story, documentée dans les Dev Notes de la Story 1.1 comme un trou déjà connu ("`createBuilding` still lacking `cabinetId` scoping"). Cette story est le moment logique de le fermer, sinon le Portefeuille scopé casse le flux de création existant.
- **`requireBuildingAccess` ne prend qu'un paramètre (`buildingId`)**, pas `(compte, buildingId)` comme la formulation abstraite du spine — voir Task 1 pour la justification (cohérence avec `requireAdministrateur()` déjà en place).
- **Isolation stricte niveau base (RLS Postgres) explicitement hors scope** — `ARCHITECTURE-SPINE.md` §Deferred le liste comme reconsidération future ; V1 s'appuie uniquement sur ce helper applicatif.
- **Comptes et données de test disponibles** (Stories 1.1/1.3/1.4) : `admin@cabinet-test.fr` / `MotDePasse123!` (Cabinet 1, `Immeuble Test Brownfield` id=1), `admin2@cabinet-test.fr` / `MotDePasse456!` (Cabinet 2, aucun Immeuble), `gestionnaire1@cabinet-test.fr` / `MotDePasse123!` (Cabinet 1, non assigné), `gestionnaire2@cabinet-test.fr` / `MotDePasse789!` (Cabinet 2, non assigné, créé pendant le test manuel de la Story 1.4). Table `assignments` vide au démarrage de cette story.
- **Tests** : toujours aucune infrastructure de test dans le repo — valider par `typecheck` + `build` + test manuel réel en navigateur, comme toutes les Stories précédentes de cet Epic.
- **Ce que cette story NE fait PAS** : pas de RLS Postgres, pas de scoping de `/administration` (déjà scopé par Cabinet depuis la Story 1.3, indépendamment de ce helper), pas de nouvelle UI — uniquement du filtrage et de l'autorisation sur de l'existant.

### Project Structure Notes

- Fichier **modifié** : `src/lib/access.ts` (nouveau helper `requireBuildingAccess`), `src/app/page.tsx` (Portefeuille scopé), `src/lib/actions.ts` (`createBuilding` fixe `cabinetId` ; `uploadContract`/`updateObligation`/`approveObligation`/`discardObligation` appellent `requireBuildingAccess`), `src/app/buildings/[id]/page.tsx`, `src/app/buildings/[id]/upload/page.tsx`, `src/app/buildings/[id]/review/page.tsx` (garde d'accès + redirection silencieuse).
- Aucun fichier nouveau, aucune migration de schéma — uniquement de la logique d'autorisation sur des tables déjà en place (`buildings`, `assignments`, Story 1.4).

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Epic 1: Comptes & accès / Story 1.5]
- [Source: _bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md#AD-6, Consistency Conventions (State & cross-cutting), Capability → Architecture Map (FR-6/7/8, FR-9)]
- [Source: _bmad-output/implementation-artifacts/1-3-creation-compte-gestionnaire.md — pattern `requireAdministrateur`, "deux couches de protection", garde `cabinetId == null`]
- [Source: _bmad-output/implementation-artifacts/1-4-assignation-gestionnaire-immeubles.md — table `assignments`, notes explicites "rien ne consomme encore cette table — c'est le rôle de la Story 1.5", comptes de test]
- [Source: src/app/page.tsx, src/app/buildings/[id]/page.tsx, src/app/buildings/[id]/upload/page.tsx, src/app/buildings/[id]/review/page.tsx, src/lib/actions.ts, src/lib/access.ts, src/db/schema.ts — état actuel du code]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 5 (bmad-dev-story)

### Debug Log References

- Le mot de passe de `gestionnaire1@cabinet-test.fr` (créé Story 1.3) s'est avéré irrécupérable — jamais consigné dans un Dev Agent Record précédent, et haché côté Better Auth (pas de reset possible sans flux d'email, hors scope). Contourné en créant `gestionnaire3@cabinet-test.fr` dans le même Cabinet pour porter la vérification manuelle ; `gestionnaire1` reste un Compte valide et assigné, juste non utilisé pour se connecter pendant ce test. Noter les mots de passe de test dans le Dev Agent Record de chaque story à l'avenir pour éviter de reproduire ce problème.

### Completion Notes List

- `requireBuildingAccess(buildingId)` ajouté à `src/lib/access.ts`, à côté de `requireAdministrateur` (Story 1.3) sans le modifier : vérifie que l'Immeuble appartient au Cabinet de l'appelant (Administrateur ou Gestionnaire), puis, pour un Gestionnaire uniquement, qu'une ligne `assignments` existe. Signature à un seul paramètre (`buildingId`, session lue en interne) pour rester cohérent avec `requireAdministrateur()` plutôt qu'avec la signature abstraite `(compte, buildingId)` du spine.
- `src/app/page.tsx` : Portefeuille désormais scopé par Rôle (Administrateur → tous les Immeubles du Cabinet, Gestionnaire → jointure sur `assignments`), fermant une fuite cross-Cabinet réelle et déjà observée (Story 1.4).
- `createBuilding` (`src/lib/actions.ts`) fixe maintenant `cabinetId` depuis la session de l'appelant — correctif nécessaire et directement lié au filtrage introduit par cette story (documenté dans le story file comme non-scope-creep), sans quoi tout nouvel Immeuble créé aurait immédiatement disparu de toutes les vues.
- `requireBuildingAccess` appelé en lecture (avec redirection silencieuse vers `/` si refus) dans `buildings/[id]/page.tsx`, `buildings/[id]/upload/page.tsx`, `buildings/[id]/review/page.tsx` — ces trois pages n'avaient auparavant aucune vérification d'accès.
- `requireBuildingAccess` appelé en premier (la vraie protection, pas la page) dans `uploadContract`, `updateObligation`, `approveObligation`, `discardObligation` — ces quatre Server Actions n'avaient auparavant aucune vérification d'accès, contrairement aux actions Administrateur des Stories 1.3/1.4.
- `npm run typecheck` et `npm run build` (avec `DATABASE_URL`/`BETTER_AUTH_SECRET` factices) passent sans erreur.
- **Vérification end-to-end réelle par navigateur (Playwright) contre Supabase**, résumée dans la Task 5 ci-dessus : régression cross-Cabinet du Portefeuille confirmée corrigée (`admin2` ne voit plus l'Immeuble du Cabinet 1) ; correctif `createBuilding` confirmé en base ; accès Gestionnaire prouvé dépendant de l'assignation et non du seul Cabinet, à la fois côté Portefeuille et côté navigation directe d'URL (`/buildings/[id]`, `/upload`, `/review`) sur les trois pages concernées. Aucune erreur console.
- Aucune régression observée sur les flux existants (connexion, création de Compte Gestionnaire, assignation).
- Toujours aucune infrastructure de test dans le repo — validé par `typecheck` + `build` + test manuel réel, comme toutes les Stories précédentes.
- Comptes et données de test conservés en base : `Immeuble Test Second` (id=2, Cabinet 1, non assigné), `gestionnaire3@cabinet-test.fr` / `MotDePasseGestion3!` (Cabinet 1, assigné à `Immeuble Test Brownfield` uniquement).

### File List

- `src/lib/access.ts` (modifié — `requireBuildingAccess`)
- `src/app/page.tsx` (modifié — Portefeuille scopé par Rôle)
- `src/lib/actions.ts` (modifié — `createBuilding` fixe `cabinetId` ; `uploadContract`/`updateObligation`/`approveObligation`/`discardObligation` appellent `requireBuildingAccess`)
- `src/app/buildings/[id]/page.tsx` (modifié — garde d'accès)
- `src/app/buildings/[id]/upload/page.tsx` (modifié — garde d'accès)
- `src/app/buildings/[id]/review/page.tsx` (modifié — garde d'accès)
