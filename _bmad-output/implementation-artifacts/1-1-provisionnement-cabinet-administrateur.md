---
baseline_commit: f8b03644283fa2a0b72ee384c5824cc8cccdb1ee
---

# Story 1.1: Provisionnement d'un Cabinet et de son premier Compte Administrateur

Status: review

## Story

En tant qu'opérateur (William),
Je veux provisionner un nouveau Cabinet avec son premier Compte Administrateur,
Afin qu'un cabinet pilote puisse commencer à utiliser Gardien.

## Acceptance Criteria

1. **Given** aucun Cabinet n'existe pour un nouveau client pilote, **When** j'exécute le provisionnement (nom du cabinet, email/mot de passe admin), **Then** un Cabinet est créé avec un Compte Administrateur rattaché, capable de se connecter.
2. **Given** des Immeubles existent déjà en base (données brownfield) et qu'aucun Cabinet n'a encore été provisionné, **When** le tout premier provisionnement s'exécute, **Then** chaque Immeuble existant est rattaché à ce premier Cabinet — aucun Immeuble orphelin. **And** ce rattachement est un backfill ponctuel : les provisionnements suivants (2e cabinet pilote, etc.) ne touchent jamais les Immeubles déjà rattachés à un autre Cabinet.
3. **And** pas d'interface publique — provisionnement interne uniquement (script, pas de route, pas de formulaire).

[Source: _bmad-output/planning-artifacts/epics.md#Story 1.1]

## Tasks / Subtasks

- [x] **Task 1 — Installer et configurer Better Auth (AC: 1)**
  - [x] `npm install better-auth @better-auth/drizzle-adapter`
  - [x] Créer `src/lib/auth.ts` : `betterAuth({ database: drizzleAdapter(db, { provider: "pg" }), emailAndPassword: { enabled: true }, user: { additionalFields: { role: { type: ["gestionnaire", "administrateur"], required: true, input: false }, cabinetId: { type: "number", required: true, input: false } } } })`
  - [x] `role` et `cabinetId` sont `input: false` — server-owned, jamais fournis par un formulaire client (pas de self-service, cf. AC 3)
  - [x] Exécuter le générateur Better Auth (`@better-auth/cli generate`, pas `auth@latest generate` — voir Completion Notes) pour produire les tables `user`/`session`/`account`/`verification` (+ `role`, `cabinetId`), fusionnées dans `src/db/schema.ts`
- [x] **Task 2 — Étendre le schéma pour le Cabinet (AC: 1, 2)**
  - [x] Ajouter à `src/db/schema.ts` : table `cabinets` (`id` serial PK, `name` text not null, `createdAt` timestamp default now)
  - [x] Ajouter à `buildings` : colonne `cabinetId` (integer, FK → `cabinets.id`, **nullable** — voir Dev Notes sur pourquoi pas NOT NULL dans cette story)
  - [x] `npm run db:generate` → `drizzle/0001_noisy_alice.sql` généré et relu (8 tables, `buildings.cabinet_id` bien nullable, `user.cabinet_id` NOT NULL avec FK). `npm run db:migrate` **non exécuté par l'agent** — nécessite une DB Postgres locale accessible et une action explicite de l'utilisateur (voir Completion Notes)
- [x] **Task 3 — Script de provisionnement interne (AC: 1, 2, 3)**
  - [x] Créer `src/scripts/provision-cabinet.ts` (même pattern que `src/db/migrate.ts` : exécuté via `tsx`, pas de route HTTP, pas de Server Action)
  - [x] Paramètres en ligne de commande : nom du cabinet, email admin, mot de passe admin
  - [x] Créer la ligne `cabinets`, puis créer le Compte via `auth.api.signUpEmail` (role/cabinetId patchés juste après par UPDATE direct — `input: false` empêche de les passer au moment du signUp, voir Dev Notes)
  - [x] Backfill conditionné à « premier Cabinet » (`allCabinets.length === 1` après insertion) → `UPDATE buildings ... WHERE cabinet_id IS NULL`. Sinon aucun Immeuble existant n'est touché.
  - [x] Script npm ajouté : `"provision:cabinet": "tsx src/scripts/provision-cabinet.ts"`
- [x] **Task 4 — Vérifier la non-régression**
  - [x] `npm run typecheck` — passe, aucune erreur
  - [x] `npm run build` — passe avec un `DATABASE_URL` factice, aucun appel DB au build
  - [x] `src/app/page.tsx` non modifié — build le confirme (route `/` compile et se génère sans erreur). Vérification runtime complète (dépôt réel en DB) non faite : aucune instance Postgres locale disponible dans cet environnement — voir Completion Notes

## Dev Notes

- **Paradigme (AD-1, adopté)** : pas de couche service/repository. Le script de provisionnement appelle Drizzle directement, comme le reste du code existant (`src/lib/actions.ts`, `src/db/migrate.ts`).
- **Better Auth (AD-2)** : version `^1.6.24` (vérifiée npm 2026-07-24, package Vercel depuis son rachat du 2026-07-07 — MIT, gouvernance ouverte, pas de changement de comportement attendu). Email + mot de passe uniquement, pas d'OAuth/SSO. Adapter Drizzle natif (`@better-auth/drizzle-adapter`, `provider: "pg"`).
- **`cabinetId` nullable, pas NOT NULL** : la table `buildings` existante n'a aujourd'hui aucune notion de Cabinet. Cette story ajoute la colonne et backfill les Immeubles existants au premier provisionnement — mais `src/lib/actions.ts#createBuilding` (le formulaire "Ajouter un immeuble" sur `src/app/page.tsx`) crée aujourd'hui un Immeuble **sans** `cabinetId`, et rien dans le PRD ni les epics ne couvre la création d'un nouvel Immeuble via l'UI (aucune FR ne l'adresse — c'est un gap pré-existant du produit, pas quelque chose que le PRD a oublié dans son périmètre V1). Rendre la colonne NOT NULL casserait `createBuilding` immédiatement. **Ne pas corriger `createBuilding` dans cette story** — l'auth/session n'existe pas encore pour savoir quel Cabinet assigner (Story 1.2 arrive après). Laisser `cabinetId` nullable et signaler ce gap plutôt que d'inventer une solution hors périmètre.
- **Pourquoi le backfill est conditionné à "un seul Cabinet en base"** : l'AC 2 exige que ce ne soit pas un comportement répété — le deuxième provisionnement (2e cabinet pilote) ne doit jamais toucher les Immeubles déjà rattachés au premier.
- **Stack existante à respecter (verrouillée, `package-lock.json`)** : Next.js 15.5.21, React 19.2.8, TypeScript 5.9.3, Drizzle ORM 0.38.4, drizzle-kit 0.30.6, `postgres` 3.4.9. Le plancher `package.json` de Next.js a été corrigé (CVE-2025-55182/66478) — ne pas le redescendre.
- **Tests** : aucune infrastructure de test dans le repo (pas de Jest/Vitest). Ne pas en introduire pour cette story seule — valider par `typecheck` + `build` + exécution manuelle du script contre une DB locale.
- **Sécurité** : `role` et `cabinetId` sont `input: false` sur le champ Better Auth — un Compte ne peut jamais s'auto-attribuer un Rôle ou un Cabinet via l'API cliente, seul le script serveur les fixe.

### Project Structure Notes

- Fichiers **nouveaux** : `src/lib/auth.ts`, `src/scripts/provision-cabinet.ts`.
- Fichier **modifié** : `src/db/schema.ts` (ajout `cabinets`, `cabinetId` sur `buildings`, tables générées par `npx auth@latest generate`).
- Fichier **inchangé mais à ne pas casser** : `src/app/page.tsx`, `src/lib/actions.ts#createBuilding` — continuent de fonctionner tels quels (voir Dev Notes ci-dessus sur le gap `cabinetId` qui reste ouvert).
- Pas de nouvelle route HTTP, pas de Server Action publique — conforme à l'AC 3.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Epic 1: Comptes & accès / Story 1.1]
- [Source: _bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md#AD-1, AD-2]
- [Source: _bmad-output/project-context.md — conventions Server Actions, schéma Drizzle, absence de tests]
- [Source: src/db/schema.ts, src/db/migrate.ts, src/db/index.ts, src/lib/actions.ts, src/app/page.tsx — état actuel du code]
- [Source web, vérifié 2026-07-24: better-auth.com/docs/adapters/drizzle, better-auth.com/docs/authentication/email-password, better-auth.com/docs/concepts/database (additionalFields)]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 5 (bmad-dev-story)

### Debug Log References

- `npm install better-auth @better-auth/drizzle-adapter` a échoué initialement : `better-auth@1.6.24` exige `drizzle-orm@^0.45.2` / `drizzle-kit@>=0.31.4` en peer dependencies, incompatible avec la version alors verrouillée (`0.38.4`/`0.30.6`, validée par l'architecture). Confirmé via `npm view better-auth peerDependencies` — ce n'était pas propre au sous-package adapter mais à `better-auth` lui-même. Décision utilisateur : monter `drizzle-orm`/`drizzle-kit` vers leurs dernières versions (`0.45.2`/`0.31.10`), qui satisfont exactement l'exigence. `npm run db:generate` a confirmé que le format de snapshot existant (`version: "7"`) reste compatible — aucune migration de format nécessaire.
- Premier essai de `user.cabinetId` en `NOT NULL` (calqué sur le générateur Better Auth) : incompatible avec le flux réel, `signUpEmail` ne peut pas fournir un champ `input: false` à la création, et il n'existe pas de valeur de repli valide pour `cabinetId` (violerait la FK vers `cabinets`). Corrigé : `cabinetId` nullable + `role` avec `defaultValue: "gestionnaire"` (satisfait la contrainte NOT NULL de `role` à la création), tous deux patchés par un `UPDATE` direct juste après `signUpEmail` — pattern "Direct Database Operations" documenté par Better Auth pour les champs server-owned.
- `npm run db:migrate` **non exécuté** : aucune instance Postgres locale accessible dans cet environnement (pas de `pg_isready`/`docker`), et l'utilisateur a refusé que j'exporte `DATABASE_URL` depuis `.env` pour tenter la connexion. La migration est générée et relue (`drizzle/0001_keen_inhumans.sql`) mais pas appliquée — à faire manuellement (`npm run db:migrate`) avant tout test réel du script de provisionnement.

### Completion Notes List

- Better Auth configuré avec l'adapter Drizzle (`src/lib/auth.ts`), email+mot de passe uniquement, `role`/`cabinetId` en `additionalFields` server-owned (`input: false`).
- Schéma étendu (`src/db/schema.ts`) : table `cabinets`, `buildings.cabinetId` (nullable), tables Better Auth (`user`, `session`, `account`, `verification`) fusionnées manuellement depuis le générateur officiel (`@better-auth/cli generate` — la story mentionnait `npx auth@latest generate`, qui n'est pas la bonne commande ; la CLI correcte est `@better-auth/cli`).
- Script `src/scripts/provision-cabinet.ts` : crée un Cabinet + Compte Administrateur, backfill ponctuel des Immeubles orphelins au tout premier provisionnement uniquement.
- `npm run typecheck` et `npm run build` passent tous les deux sans erreur.
- **Non fait, hors périmètre assumé de cette story** : `db:migrate` (nécessite une DB réelle + accord explicite, voir Debug Log) et toute correction de `createBuilding` (gap documenté dans les Dev Notes, à traiter dans une story future une fois l'auth/session posée).
- Dépendance non planifiée mais nécessaire : `drizzle-orm` et `drizzle-kit` montés de `0.38.4`/`0.30.6` à `0.45.2`/`0.31.10` pour satisfaire la peer dependency de Better Auth — validé avec l'utilisateur avant de procéder.
- `npm audit` signale 7 vulnérabilités préexistantes (esbuild via drizzle-kit, postcss/sharp via next) sans lien avec cette story — non traitées, `npm audit fix --force` proposerait de redescendre Next.js, ce qui rouvrirait la CVE corrigée précédemment. À signaler séparément, pas dans le cadre de la story 1.1.

### File List

- `package.json` (modifié — deps + script `provision:cabinet`)
- `package-lock.json` (modifié)
- `src/lib/auth.ts` (nouveau)
- `src/scripts/provision-cabinet.ts` (nouveau)
- `src/db/schema.ts` (modifié — `cabinets`, `buildings.cabinetId`, tables Better Auth)
- `drizzle/0001_keen_inhumans.sql` (nouveau, non appliqué)
- `drizzle/meta/0001_snapshot.json` (nouveau)
- `drizzle/meta/_journal.json` (modifié)
