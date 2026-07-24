---
name: 'Gardien'
type: architecture-spine
purpose: build-substrate
altitude: initiative
paradigm: 'Server Actions as the unit of mutation, job queue for anything outside the request/response cycle'
scope: 'Gardien V1 — PRD prd-gardien-app-2026-07-23 (FR-1 à FR-12)'
status: final
created: '2026-07-24'
updated: '2026-07-24'
binds: ['FR-1', 'FR-2', 'FR-3', 'FR-4', 'FR-5', 'FR-6', 'FR-7', 'FR-8', 'FR-9', 'FR-10', 'FR-11', 'FR-12']
sources: ['_bmad-output/planning-artifacts/prds/prd-gardien-app-2026-07-23/prd.md', '_bmad-output/planning-artifacts/briefs/brief-gardien-app-2026-07-23/brief.md', 'project-context.md']
companions: []
---

# Architecture Spine — Gardien

## Design Paradigm

**Server Actions as l'unité de mutation** (déjà en place, brownfield) — pas de couche service/repository ; Drizzle appelé directement depuis les Server Components et les Server Actions.

**Job queue pour tout ce qui sort du cycle requête/réponse** (nouveau) — extraction et envoi d'email ne s'exécutent jamais en ligne dans une requête HTTP ; ils passent par un worker pg-boss dédié.

| Couche du paradigme | Répertoire |
| --- | --- |
| UI / Server Components | `src/app/` |
| Mutations (Server Actions) | `src/lib/actions.ts` |
| Auth & accès | `src/lib/auth.ts`, `src/lib/access.ts` |
| Domaine (extraction, Q&A) | `src/lib/extraction.ts`, `src/lib/contracts-qa.ts` |
| Schéma & client DB | `src/db/` |
| Travail asynchrone | `src/worker/` |

## Invariants & Rules

```mermaid
graph TD
  UI["src/app (pages, Server Components)"] --> Actions["src/lib/actions.ts"]
  Actions --> Auth["src/lib/auth.ts (Better Auth)"]
  Actions --> Access["src/lib/access.ts"]
  Actions --> DB["src/db (Drizzle)"]
  Actions -- enqueue only --> Queue[["pg-boss"]]
  Worker["src/worker/*"] --> Queue
  Worker --> DB
  Worker --> Extraction["src/lib/extraction.ts"]
  Worker --> QA["src/lib/contracts-qa.ts"]
  Access --> DB
```

### AD-1 — Server Actions comme unité de mutation, pas de couche service/repository `[ADOPTED]`

- **Binds:** all
- **Prevents:** des mutations qui divergent entre routes API, services et Server Actions selon qui code la story.
- **Rule:** toute mutation passe par une fonction exportée de `src/lib/actions.ts`, fichier `"use server"`, suivie d'un `revalidatePath`. Accès Drizzle direct depuis Server Components/Actions — aucune couche repository/service à introduire.

### AD-2 — Authentification via Better Auth, email + mot de passe uniquement

- **Binds:** FR-6, FR-7, FR-8
- **Prevents:** une auth maison ou une lib différente introduite ponctuellement, qui multiplierait les modèles de session.
- **Rule:** Better Auth (^1.6) gère comptes et sessions via son adapter Drizzle natif. Pas d'OAuth/SSO en V1.

### AD-3 — Travail asynchrone exclusivement via pg-boss

- **Binds:** FR-2, FR-10
- **Prevents:** une extraction ou un envoi d'email exécuté en ligne dans un Server Action — bloquerait la requête et romprait l'UX confirmée (« l'utilisateur peut quitter l'écran de dépôt »).
- **Rule:** toute opération non instantanée (extraction, digest) est enfilée comme job pg-boss depuis le Server Action, qui se contente d'enfiler. Seul `src/worker/*` exécute la logique métier correspondante.

### AD-4 — Interrogation des contrats par contexte complet, pas de RAG vectoriel en V1

- **Binds:** FR-12
- **Prevents:** l'introduction de pgvector/embeddings avant que le volume réel ne le justifie.
- **Rule:** à la question posée, concaténer le texte déjà extrait/OCRisé des Contrats de l'Immeuble ciblé dans le prompt du LLM. Pas de découpage ni d'index vectoriel. Revoir si un Immeuble dépasse la fenêtre de contexte du modèle utilisé (voir Deferred).

### AD-5 — Worker déployé comme second process de la même image Docker

- **Binds:** déploiement
- **Prevents:** l'ajout d'un orchestrateur ou d'une infra distincte pour le worker.
- **Rule:** une seule image Docker buildée. Le conteneur web démarre avec la commande serveur Next.js standard ; un second conteneur démarre avec un point d'entrée worker dédié (`node worker/index.js`). Les deux partagent `DATABASE_URL` et `UPLOAD_DIR`.

### AD-6 — Accès scopé par Rôle centralisé dans un helper unique

- **Binds:** FR-8, tout accès (lecture ou écriture) à un Immeuble
- **Prevents:** une vérification d'accès ad-hoc ou oubliée dans un Server Action/une page, qui laisserait un Gestionnaire accéder à un Immeuble non assigné.
- **Rule:** toute lecture/écriture scopée à un Immeuble — depuis un Server Action ou depuis un Server Component qui lit Drizzle directement — appelle un helper commun (`requireBuildingAccess(compte, buildingId)`) avant d'exécuter la requête. Un Administrateur a accès à tous les Immeubles de son Cabinet par son Rôle seul (pas de ligne d'assignation). Un Gestionnaire n'a accès qu'aux Immeubles portés par une ligne d'assignation (FR-7).

### AD-7 — Le texte extrait d'un Contrat est persisté, jamais recalculé à la volée

- **Binds:** FR-2, FR-12
- **Prevents:** l'extraction (FR-2) qui garde le texte OCRisé en mémoire locale du job sans le persister, alors que l'interrogation des contrats (FR-12, AD-4) suppose pouvoir le relire — les deux resteraient conformes à la lettre d'AD-3/AD-4 mais incompatibles en pratique.
- **Rule:** le job d'extraction écrit le texte brut OCRisé/lu du Contrat en base avant de retourner (nouveau champ sur `contracts`, voir Structural Seed). L'interrogation des contrats (FR-12) lit uniquement ce texte persisté — elle ne relance jamais d'OCR ni de re-parsing.

### AD-8 — PostgreSQL hébergé chez Supabase, région Paris — Postgres managé uniquement

- **Binds:** déploiement, `DATABASE_URL`
- **Prevents:** un fournisseur DB au choix incohérent entre dev/prod, ou l'adoption non voulue d'Auth/Storage Supabase qui entrerait en conflit avec Better Auth (AD-2) et le volume `UPLOAD_DIR` (AD-5).
- **Rule:** `DATABASE_URL` pointe vers une instance Supabase (région Paris) — Postgres standard, aucun changement de code Drizzle/schéma requis. Seul le service Postgres de Supabase est utilisé ; Auth et Storage Supabase restent hors périmètre, Better Auth et le volume `UPLOAD_DIR` continuent de gouverner ces domaines. Répond à la condition d'hébergement France du PRD (§7) pour la résidence physique de la donnée ; Supabase Inc. étant une société américaine, la souveraineté juridique (exposition théorique CLOUD Act) n'est pas résolue par ce choix — acceptée comme compromis pour un side business en phase pilote.

## Consistency Conventions

| Concern | Convention |
| --- | --- |
| Naming (entités, fichiers) | `camelCase` TypeScript / `snake_case` colonnes SQL (Drizzle, existant). Un fichier par job sous `src/worker/jobs/`. |
| Data & formats | Dates d'échéance en chaîne `YYYY-MM-DD` (existant, `extraction.ts`) ; timestamps ISO pour `createdAt`. Enums texte inline avec `.default(...)` explicite (existant, `schema.ts`). |
| State & cross-cutting | Mutations : Server Action + `revalidatePath` (existant). Travail différé : uniquement via job pg-boss (AD-3). Accès à un Immeuble : uniquement via le helper (AD-6). Payload de job pg-boss : référence par id uniquement (ex. `{ contractId }`) — jamais de chemin de fichier ou de données dénormalisées ; le handler recharge depuis Drizzle. |

## Stack

*Versions = ce qui est réellement verrouillé (`package-lock.json`), pas le plancher `package.json` — voir note ci-dessous sur pourquoi ça compte.*

| Name | Version |
| --- | --- |
| Next.js | 15.5.21 (existant, verrouillé) |
| React / React DOM | 19.2.8 (existant, verrouillé) |
| TypeScript | 5.9.3 (existant, verrouillé) |
| Drizzle ORM / drizzle-kit | 0.45.2 / 0.31.10 (verrouillé, monté pendant Story 1.1 — peer dependency de better-auth) |
| PostgreSQL (driver `postgres`) | 3.4.9 (existant, verrouillé) |
| better-auth | ^1.6.24 (vérifié npm, 2026-07-24) |
| pg-boss | ^12.26.1 (vérifié npm, 2026-07-24) |

*Note de sécurité :* le plancher `package.json` de Next.js était `^15.1.0` — cette version exacte porte une CVE critique (CVSS 9.5, RSC, CVE-2025-55182/66478). Le lockfile avait déjà résolu vers 15.5.21 (corrigée), donc l'app n'était pas exposée en pratique, mais le plancher déclaré aurait pu retomber sur une version vulnérable au prochain `npm install` sans lockfile. Corrigé le 2026-07-24 (`package.json` remonté à `^15.5.21`).

## Structural Seed

```mermaid
graph LR
  subgraph "Image Docker unique"
    Web["conteneur web: node server.js"]
    Worker["conteneur worker: node worker/index.js"]
  end
  Web --> PG[("PostgreSQL")]
  Worker --> PG
  Worker --> LLM["fournisseur LLM/OCR (non tranché, voir Deferred)"]
  Web --> Storage[["volume UPLOAD_DIR"]]
  Worker --> Storage
  Worker --> SMTP["fournisseur email (non tranché, voir Deferred)"]
```

```mermaid
erDiagram
  CABINET ||--o{ COMPTE : has
  CABINET ||--o{ IMMEUBLE : manages
  COMPTE ||--o{ ASSIGNATION : "Gestionnaire only"
  ASSIGNATION }o--|| IMMEUBLE : scopes
  IMMEUBLE ||--o{ CONTRAT : has
  CONTRAT ||--o{ OBLIGATION : extracted_into
  IMMEUBLE ||--o{ OBLIGATION : belongs_to
```

*Note de seed :* `obligations.status` (`src/db/schema.ts`) n'a aujourd'hui que `pending_review`/`approved` — FR-5 (Rejet) requiert une migration Drizzle ajoutant une valeur de statut avant implémentation. `ASSIGNATION` (Compte ↔ Immeuble) est une table à créer pour FR-7 ; elle ne concerne que le Rôle Gestionnaire (AD-6). `contracts` a besoin d'un nouveau champ pour le texte extrait persisté (AD-7), lu par l'extraction (FR-2) et l'interrogation (FR-12).

```text
src/
  app/                       # routes, Server Components (UI)
  lib/
    actions.ts               # Server Actions, une fonction par action
    auth.ts                  # config Better Auth (nouveau)
    access.ts                # requireBuildingAccess (nouveau, AD-6)
    extraction.ts            # pipeline d'extraction (appelé uniquement par le worker, AD-3)
    contracts-qa.ts          # interrogation des contrats (nouveau, AD-4)
  db/
    schema.ts
    index.ts
    migrate.ts
  worker/                    # nouveau — entrypoint pg-boss + handlers
    index.ts
    jobs/
      extract-contract.ts
      send-weekly-digest.ts
```

## Capability → Architecture Map

| FR | Lives in | Governed by |
| --- | --- | --- |
| FR-1 Dépôt de documents | `src/lib/actions.ts` (`uploadContract`) | AD-1 |
| FR-2 Extraction automatique | `src/worker/jobs/extract-contract.ts` + `src/lib/extraction.ts` | AD-1, AD-3, AD-7 |
| FR-3/4/5 Correction/Approbation/Rejet | `src/lib/actions.ts` | AD-1 ; FR-5 nécessite migration (voir note de seed) |
| FR-6/7/8 Comptes & accès | `src/lib/auth.ts`, `src/lib/access.ts` | AD-2, AD-6 |
| FR-9 Registre | `src/app/buildings/[id]/page.tsx` | AD-1, AD-6 |
| FR-10 Digest hebdomadaire | `src/worker/jobs/send-weekly-digest.ts` | AD-3 |
| FR-11 Base de PPT | `src/lib/actions.ts` (export) | AD-1, AD-6 |
| FR-12 Interrogation des contrats | `src/lib/contracts-qa.ts` | AD-4, AD-6, AD-7 |

## Deferred

- **RAG vectoriel (pgvector)** pour l'interrogation des contrats — à reconsidérer seulement si un Immeuble dépasse la fenêtre de contexte du modèle utilisé (lié à AD-4).
- **Choix du fournisseur LLM/OCR** pour l'extraction et l'interrogation — non tranché ici, à décider en story/spike (question ouverte du PRD).
- **Fournisseur d'envoi d'email** pour le digest hebdomadaire — non tranché.
- **Montée de version TypeScript** — l'écosystème a déjà avancé à TypeScript 6/7 (réécriture Go, juillet 2026) pendant que ce projet reste sur la lignée 5.x (5.9.3 verrouillé). Pas bloquant pour le V1, mais un coût de migration à anticiper.
- **Vercel a racheté Better Auth (2026-07-07)**, 17 jours avant ce spine. Reste MIT et gouvernance ouverte selon leur annonce — net positif pour AD-2, mais à surveiller si la feuille de route change.
- **Isolation stricte au niveau base (Row-Level Security Postgres)** — V1 s'appuie uniquement sur le helper applicatif (AD-6) ; à reconsidérer si la confiance dans l'isolation applicative devient insuffisante.
- **Inventaire des équipements techniques, relances prestataires, import automatique, note économies** — hors périmètre V1 (voir PRD §5/§6.2), donc hors périmètre de ce spine.
