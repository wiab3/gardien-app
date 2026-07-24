---
baseline_commit: 3cca975494975d5912bb3ce74c40cc730705302e
---

# Story 1.3: Création d'un Compte Gestionnaire

Status: review

## Story

En tant qu'Administrateur,
Je veux créer un Compte Gestionnaire pour un membre de mon équipe,
Afin qu'il accède à Gardien sous sa propre identité.

## Acceptance Criteria

1. **Given** je suis connecté en tant qu'Administrateur, **When** je crée un Compte Gestionnaire, **Then** il est rattaché à mon Cabinet avec le Rôle Gestionnaire.
2. **Given** je ne suis pas Administrateur, **When** je tente de créer un Compte, **Then** l'action est refusée.

[Source: _bmad-output/planning-artifacts/epics.md#Story 1.3]

## Tasks / Subtasks

- [x] **Task 1 — Helper d'autorisation `requireAdministrateur` (AC: 1, 2)**
  - [x] Créer `src/lib/access.ts` (nouveau fichier — l'architecture le prévoit déjà, `FR-6/7/8` sont mappées sur `src/lib/access.ts` dans `ARCHITECTURE-SPINE.md`, même si AD-6/`requireBuildingAccess` n'arrive qu'en Story 1.5). Exporter `requireAdministrateur()` : lit la session (`auth.api.getSession({ headers: await headers() })`), lève une erreur si absente ou si `session.user.role !== "administrateur"`, sinon retourne la session (pour lire `session.user.cabinetId` côté appelant)
  - [x] Ce helper sera réutilisé tel quel par la Story 1.4 — ne pas le coupler à la création de compte spécifiquement
- [x] **Task 2 — Server Action `createGestionnaireAccount` (AC: 1, 2)**
  - [x] Ajouter à `src/lib/actions.ts` (même fichier que les autres actions, AD-1) : `createGestionnaireAccount(formData: FormData)`
  - [x] Appelle `requireAdministrateur()` en premier — si ça lève, l'action s'arrête là (AC 2)
  - [x] Valide email + mot de passe (pattern `String(formData.get(...) ?? "").trim()`, `throw new Error(...)` si vide — cohérent avec `createBuilding`)
  - [x] Crée le Compte via `auth.api.signUpEmail({ body: { name: email, email, password } })`, puis patch direct `role: "gestionnaire"` et `cabinetId: <cabinetId de l'Administrateur appelant>` sur la table `user` (même pattern que `provision-cabinet.ts` en Story 1.1 — `input: false` empêche de les passer au moment du `signUpEmail`)
  - [x] `revalidatePath("/administration")` après création
- [x] **Task 3 — Page `/administration` (AC: 1, 2)**
  - [x] Créer `src/app/administration/page.tsx` (Server Component) : lit la session directement ; si absente, `role !== "administrateur"`, ou `cabinetId` absent → `redirect("/")` (silencieux, pas de page d'erreur — cohérent avec le pattern « accès refusé = redirection silencieuse » de `EXPERIENCE.md`). Le garde sur `cabinetId` n'était pas prévu explicitement mais requis par le typage (`additionalField` nullable) — voir Debug Log
  - [x] Section liste : Comptes Gestionnaire du Cabinet courant, état vide « Aucun Gestionnaire pour le moment. » si liste vide (repris tel quel de `EXPERIENCE.md` State Patterns)
  - [x] Section formulaire : email + mot de passe initial, `action={createGestionnaireAccount}`
- [x] **Task 4 — Lien vers l'Administration (AC: 1)**
  - [x] Dans `src/app/page.tsx`, à côté de « Connecté en tant que… », lien vers `/administration` **visible uniquement si `session.user.role === "administrateur"`** — cohérent avec l'IA `EXPERIENCE.md` (« Administration | Menu (Administrateur uniquement) »)
- [x] **Task 5 — Vérifier la non-régression et le comportement réel**
  - [x] `npm run typecheck` passe
  - [x] `npm run build` passe
  - [x] Test manuel réel (navigateur, Playwright) contre l'instance Supabase existante : connecté en Administrateur (`admin@cabinet-test.fr`) → lien Administration visible, création de `gestionnaire1@cabinet-test.fr` réussie, apparaît dans la liste ; vérifié en base (`role=gestionnaire`, `cabinet_id=1`) ; reconnecté avec `admin2@cabinet-test.fr` (Cabinet 2) → page Administration affiche « Aucun Gestionnaire pour le moment. », le Gestionnaire du Cabinet 1 n'apparaît pas (isolation confirmée)

## Dev Notes

- **Paradigme (AD-1)** : Server Action dans `src/lib/actions.ts`, pas de nouveau fichier d'actions. `src/lib/access.ts` est le seul fichier nouveau côté logique — et il est déjà prévu par l'architecture (Capability Map : `FR-6/7/8 → src/lib/auth.ts, src/lib/access.ts`).
- **Pourquoi `requireAdministrateur` et pas `requireBuildingAccess` (AD-6)** : AD-6 est scopé à l'accès à un Immeuble précis (`requireBuildingAccess(compte, buildingId)`), et n'arrive qu'en Story 1.5. Cette story a besoin d'une vérification différente — « suis-je Administrateur ? », sans notion d'Immeuble — d'où un helper distinct dans le même fichier. La Story 1.5 ajoutera `requireBuildingAccess` à côté, sans toucher `requireAdministrateur`.
- **Pattern de création de Compte identique à la Story 1.1** (`provision-cabinet.ts`) : `signUpEmail` ne peut pas recevoir `role`/`cabinetId` (`input: false`, voir `src/lib/auth.ts`) — création via `signUpEmail`, puis `UPDATE` direct sur la table `user` juste après. **Différence avec la Story 1.1** : ici `cabinetId` ne vient pas d'un Cabinet fraîchement créé mais de `session.user.cabinetId` de l'Administrateur appelant — c'est lui qui détermine à quel Cabinet le nouveau Gestionnaire est rattaché, jamais un choix libre du formulaire.
- **`user` est à la fois le nom de la table Drizzle et une propriété de session (`session.user`)** — importer la table sous un alias dans `actions.ts` pour la lisibilité : `import { user as userTable } from "@/db/schema"`.
- **Deux couches de protection, pas une seule** : la page `/administration` redirige silencieusement un non-Administrateur (UX), mais `createGestionnaireAccount` doit *aussi* appeler `requireAdministrateur()` en premier — c'est la vraie garantie de l'AC 2, la redirection de page n'est qu'un confort d'interface, pas une protection en soi (un appel direct au Server Action doit être refusé même si l'UI ne le propose pas).
- **Comptes de test disponibles** (Story 1.1) : `admin@cabinet-test.fr` / `MotDePasse123!` (Cabinet 1, avec l'Immeuble Test Brownfield) et `admin2@cabinet-test.fr` / `MotDePasse456!` (Cabinet 2, sans immeuble) — utiles pour vérifier l'isolation par Cabinet dans la Task 5.
- **Tests** : toujours aucune infrastructure de test dans le repo — valider par `typecheck` + `build` + test manuel réel en navigateur, comme les Stories 1.1 et 1.2.
- **Ce que cette story NE fait PAS** : pas d'assignation d'Immeubles au Gestionnaire créé (Story 1.4), pas de filtrage du Portefeuille par Rôle (Story 1.5, `requireBuildingAccess`).

### Project Structure Notes

- Fichier **nouveau** : `src/lib/access.ts`, `src/app/administration/page.tsx`.
- Fichier **modifié** : `src/lib/actions.ts` (ajout `createGestionnaireAccount`), `src/app/page.tsx` (lien conditionnel vers `/administration`).
- Fichiers **réutilisés sans modification** : `src/lib/auth.ts`, `src/lib/auth-client.ts` (pas besoin ici, formulaire server action classique comme `createBuilding`, pas un appel client `authClient`).

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Epic 1: Comptes & accès / Story 1.3]
- [Source: _bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md#AD-1, AD-2, AD-6, Capability → Architecture Map]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-gardien-app-2026-07-24/EXPERIENCE.md#Information Architecture (Administration), State Patterns (Aucun Compte Gestionnaire, Accès refusé, Création de Compte refusée)]
- [Source: _bmad-output/implementation-artifacts/1-1-provisionnement-cabinet-administrateur.md — pattern `signUpEmail` + patch direct `role`/`cabinetId`]
- [Source: _bmad-output/implementation-artifacts/1-2-connexion-compte.md — pattern session `auth.api.getSession`, comptes de test disponibles]
- [Source: src/lib/actions.ts, src/app/page.tsx, src/lib/auth.ts, src/db/schema.ts — état actuel du code]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 5 (bmad-dev-story)

### Debug Log References

- `session.user.cabinetId` est typé `number | null | undefined` (l'`additionalField` Better Auth est `required: false`, voir Story 1.1), alors que la colonne Drizzle `user.cabinetId` attend `number | SQLWrapper` dans un `eq()`. Le typecheck a rejeté `eq(userTable.cabinetId, session.user.cabinetId)` telle quelle dans `administration/page.tsx`. Corrigé par un garde explicite (`session.user.cabinetId == null → redirect("/")`) suivi d'une variable locale non-nullable, plutôt qu'une assertion `!` — cohérent avec le reste du code qui n'utilise pas d'assertions non-null. Pas de problème équivalent dans `actions.ts` : `.set()` accepte `undefined` (signifie "ne pas changer"), seul `eq()` est strict.

### Completion Notes List

- `requireAdministrateur()` créé dans `src/lib/access.ts` — fichier prévu par l'architecture (Capability Map `FR-6/7/8`), distinct de `requireBuildingAccess` (AD-6, Story 1.5 à venir).
- `createGestionnaireAccount` dans `actions.ts` : même pattern `signUpEmail` + patch direct que `provision-cabinet.ts`, mais `cabinetId` vient de la session de l'Administrateur appelant, pas d'un Cabinet nouvellement créé.
- Page `/administration` : liste des Gestionnaires du Cabinet courant + formulaire de création, redirection silencieuse si non-Administrateur.
- Lien « Administration » sur la page d'accueil, visible uniquement pour un Administrateur.
- `npm run typecheck` et `npm run build` passent sans erreur.
- **Vérification end-to-end réelle par navigateur** : les deux AC confirmées, plus l'isolation par Cabinet testée explicitement (un Administrateur d'un Cabinet ne voit jamais les Gestionnaires d'un autre Cabinet) — pas demandé littéralement par l'AC mais découle directement du filtrage par `cabinetId`, donc vérifié pour être sûr que le filtre fonctionne vraiment et pas par coïncidence (un seul Cabinet en base n'aurait pas suffi à le prouver).
- Aucune régression sur le flux existant (connexion, portefeuille) — confirmé visuellement.
- Toujours aucune infrastructure de test — validé par `typecheck` + `build` + test manuel réel, comme les Stories 1.1 et 1.2.

### File List

- `src/lib/access.ts` (nouveau)
- `src/app/administration/page.tsx` (nouveau)
- `src/lib/actions.ts` (modifié — `createGestionnaireAccount`)
- `src/app/page.tsx` (modifié — lien Administration conditionnel)
