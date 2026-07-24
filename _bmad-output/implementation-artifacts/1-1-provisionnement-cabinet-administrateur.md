# Story 1.1: Provisionnement d'un Cabinet et de son premier Compte Administrateur

Status: ready-for-dev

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

- [ ] **Task 1 — Installer et configurer Better Auth (AC: 1)**
  - [ ] `npm install better-auth @better-auth/drizzle-adapter`
  - [ ] Créer `src/lib/auth.ts` : `betterAuth({ database: drizzleAdapter(db, { provider: "pg" }), emailAndPassword: { enabled: true }, user: { additionalFields: { role: { type: ["gestionnaire", "administrateur"], required: true, input: false }, cabinetId: { type: "number", required: true, input: false } } } })`
  - [ ] `role` et `cabinetId` sont `input: false` — server-owned, jamais fournis par un formulaire client (pas de self-service, cf. AC 3)
  - [ ] Exécuter `npx auth@latest generate` pour produire les tables `user`/`session`/`account`/`verification` (+ `role`, `cabinetId`) dans `src/db/schema.ts`
- [ ] **Task 2 — Étendre le schéma pour le Cabinet (AC: 1, 2)**
  - [ ] Ajouter à `src/db/schema.ts` : table `cabinets` (`id` serial PK, `name` text not null, `createdAt` timestamp default now)
  - [ ] Ajouter à `buildings` : colonne `cabinetId` (integer, FK → `cabinets.id`, **nullable** — voir Dev Notes sur pourquoi pas NOT NULL dans cette story)
  - [ ] `npm run db:generate` puis `npm run db:migrate`
- [ ] **Task 3 — Script de provisionnement interne (AC: 1, 2, 3)**
  - [ ] Créer `src/scripts/provision-cabinet.ts` (même pattern que `src/db/migrate.ts` : exécuté via `tsx`, pas de route HTTP, pas de Server Action)
  - [ ] Paramètres en ligne de commande ou variables d'env : nom du cabinet, email admin, mot de passe admin
  - [ ] Créer la ligne `cabinets`, puis créer le Compte via l'API serveur Better Auth (`auth.api.signUpEmail` ou équivalent) avec `role: "administrateur"` et `cabinetId` pointant vers le Cabinet créé
  - [ ] Backfill : `if ((await db.select().from(cabinets)).length === 1)` (le cabinet qu'on vient de créer est le seul) → `UPDATE buildings SET cabinet_id = ce_cabinet WHERE cabinet_id IS NULL`. Sinon (un Cabinet existait déjà avant ce provisionnement) → ne toucher aucun Immeuble existant, conformément à l'AC 2.
  - [ ] Ajouter un script npm (`package.json`) pointant vers ce fichier, cohérent avec le pattern existant (`"db:migrate": "tsx src/db/migrate.ts"`)
- [ ] **Task 4 — Vérifier la non-régression**
  - [ ] `npm run typecheck` passe
  - [ ] `npm run build` passe (le build Docker utilise un `DATABASE_URL` factice — ne pas ajouter d'appel DB au moment du build)
  - [ ] La page d'accueil (`src/app/page.tsx`, liste des Immeubles) continue de fonctionner sans modification — elle n'a pas encore de notion de Cabinet, ce n'est pas le rôle de cette story de l'y ajouter (voir Dev Notes)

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

_À renseigner par l'agent dev._

### Debug Log References

### Completion Notes List

### File List
