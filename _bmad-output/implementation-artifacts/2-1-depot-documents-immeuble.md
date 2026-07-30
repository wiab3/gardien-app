---
baseline_commit: e1dcce22ed7dafda6a2e85c9f1f5ad185c327910
---

# Story 2.1: Dépôt de documents pour un Immeuble (FR1, AD-3, NFR3)

Status: done

## Story

En tant que Gestionnaire,
Je veux déposer un document pour un Immeuble,
Afin que Gardien puisse en extraire les obligations.

## Acceptance Criteria

1. **Given** j'ai accès à un Immeuble, **When** je dépose un fichier (PDF, scan, Excel), **Then** il est stocké et associé à l'Immeuble.
2. **Given** un dépôt réussi, **When** le fichier est enregistré, **Then** un job d'extraction est enfilé (AD-3) — pas d'extraction en ligne dans la requête.
3. **Given** un utilisateur sans accès à l'Immeuble, **When** il tente de déposer un fichier, **Then** l'action est refusée (AD-6).

[Source: _bmad-output/planning-artifacts/epics.md#Story 2.1]

## Tasks / Subtasks

- [x] **Task 1 — Ajouter `pg-boss` et un client de queue partagé (AC: 2)**
  - [x] `npm install pg-boss` (^12.26.1, vérifié npm 2026-07-24 par l'architecture — voir `ARCHITECTURE-SPINE.md` §Stack). Aucune autre dépendance de queue n'existe dans le repo.
  - [x] Créer `src/lib/queue.ts` (nouveau, même famille que `access.ts`/`auth.ts` — un module lib focalisé, pas une couche service) :
    - **Import nommé, pas défaut** : `import { PgBoss } from "pg-boss";` — pg-boss a supprimé son export par défaut en v10 ; avec `esModuleInterop` activé (`tsconfig.json`), `import PgBoss from "pg-boss"` compilerait mais importerait l'objet `exports` entier (pas la classe), un piège classique à ne pas reproduire.
    - Singleton paresseux au niveau module : `let bossPromise: Promise<PgBoss> | null = null;` et une fonction `getBoss()` qui crée `new PgBoss(process.env.DATABASE_URL!)`, appelle `.start()`, puis `.createQueue(EXTRACT_CONTRACT_QUEUE)` — **`createQueue` doit être appelé avant tout `send`**, pg-boss ≥10.8 a retiré la création automatique de queue à l'envoi (échec silencieux/erreur sinon). Cache la `Promise` pour ne créer qu'une seule instance par process.
    - Exporter la constante `EXTRACT_CONTRACT_QUEUE = "extract-contract"` — Story 2.2 réutilisera ce nom exact pour enregistrer son `boss.work(...)` côté worker ; ne pas le redéfinir ailleurs.
    - Exporter `enqueueContractExtraction(contractId: number)` → `(await getBoss()).send(EXTRACT_CONTRACT_QUEUE, { contractId })`. Payload **par id uniquement**, jamais de `storagePath` ni de données dénormalisées (Consistency Conventions, `ARCHITECTURE-SPINE.md` : "le handler recharge depuis Drizzle").
  - [x] Ne pas créer `src/worker/*` dans cette story — c'est le périmètre de la Story 2.2 (FR-2, AD-7). Cette story ne fait qu'enfiler ; personne ne consomme encore la queue, et c'est attendu.

- [x] **Task 2 — Assainir le nom de fichier déposé avant construction du chemin de stockage (AC: 1, NFR3)**
  - [x] **Lire entièrement `src/lib/actions.ts` avant de modifier** — état actuel de `uploadContract` (ligne ~48-85) : `path.join(UPLOAD_DIR, \`${Date.now()}-${file.name}\`)` utilise `file.name` **brut, non assaini**, fourni par le client. Un nom de fichier du type `../../etc/cron.d/x` ou contenant des séparateurs de chemin peut faire sortir `path.join` du dossier `UPLOAD_DIR` prévu (traversée de chemin) — c'est exactement le trou documenté dans le contexte projet, à corriger ici et pas ailleurs.
  - [x] Corriger uniquement la construction du **chemin de stockage** : `const safeName = path.basename(file.name).replace(/[^a-zA-Z0-9._-]/g, "_");` puis `path.join(UPLOAD_DIR, \`${Date.now()}-${safeName}\`)`. `path.basename` élimine tout composant de répertoire (`/`, `..`) avant que `path.join` ne s'exécute ; le `replace` retire le reste des caractères non sûrs pour un nom de fichier.
  - [x] **Ne pas** modifier la colonne `filename` insérée en base (`filename: file.name`, ligne ~63) — c'est un texte d'affichage lu par Drizzle en paramètre lié (pas de risque d'injection), la sanitization ne concerne que le chemin disque.

- [x] **Task 3 — Découpler l'extraction du chemin de requête via pg-boss (AC: 2)**
  - [x] Dans `uploadContract`, après l'insertion de la ligne `contracts` (`const [contract] = await db.insert(contracts).values(...).returning();`), **retirer** l'appel `await extractObligationsFromContract(storagePath)` et la boucle d'insertion `obligations` qui suit (lignes ~66-81) — cette logique était le comportement temporaire de l'ancien flux synchrone (US-002 stub) ; AD-3 interdit désormais toute extraction en ligne dans un Server Action.
  - [x] Remplacer par `await enqueueContractExtraction(contract.id);` (import depuis `@/lib/queue`).
  - [x] Garder inchangés : `requireBuildingAccess(buildingId)` en tout premier (déjà en place depuis la Story 1.5, ne pas y toucher), `revalidatePath(\`/buildings/${buildingId}\`)`, et le `redirect(\`/buildings/${buildingId}/review\`)`.
  - [x] **Ne pas toucher** `src/lib/extraction.ts` (stub US-002, reste en place tel quel) — son intégration au worker est le périmètre de la Story 2.2.
  - [x] Conséquence attendue et acceptée : juste après cette story, `/buildings/[id]/review` affichera "Rien à valider pour le moment." pour tout nouveau dépôt tant que la Story 2.2 (worker + persistance) n'est pas livrée — la page gère déjà cet état vide (`src/app/buildings/[id]/review/page.tsx`, `pending.length === 0`), ce n'est pas une régression à corriger dans cette story.

- [x] **Task 4 — Vérifier la non-régression et le comportement réel (AC: 1, 2, 3)**
  - [x] `npm run typecheck` passe
  - [x] `npm run build` passe (avec `DATABASE_URL` réel de l'instance Supabase existante, déjà présent dans `.env` — pattern établi depuis la Story 1.1)
  - [x] Test manuel réel (navigateur Playwright, contre l'instance Supabase existante) :
    - Dépôt d'un fichier normal (`contrat-test-story-2.1.pdf`) sur l'Immeuble `Test Brownfield` (id=1) en tant que `gestionnaire3@cabinet-test.fr` (assigné, Story 1.5) → fichier stocké dans `storage/contracts/` sous le nom `{timestamp}-contrat-test-story-2.1.pdf`, ligne `contracts` créée (id=1), redirection vers `/buildings/1/review` affichant "Rien à valider pour le moment." (état vide attendu — voir Task 3)
    - Vérifié directement en base (requête SQL réelle contre `pgboss.job`) : un job existe avec `name = 'extract-contract'`, `state = 'created'`, `data = { "contractId": 1 }` — preuve concrète de l'AC 2
    - **Écart assumé sur la méthode de test de la sanitization** : un input `<file>` de navigateur ne peut pas produire un nom de fichier contenant `/` (contrainte du système de fichiers de l'OS, pas du formulaire) — le vecteur réel serait une requête multipart forgée à la main. Vérifié à la place par un script Node isolé reproduisant exactement `path.basename(...).replace(...)` de `uploadContract` avec des entrées malveillantes (`../../etc/cron.d/evil`, `../../../etc/passwd`, `..%2f..%2fetc%2fpasswd`) et des entrées normales (accents, espaces) : toutes les sorties restent à l'intérieur de `UPLOAD_DIR`, aucune n'y échappe
    - Utilisateur sans accès à l'Immeuble : `gestionnaire3@cabinet-test.fr` (assigné uniquement à l'Immeuble id=1) navigue directement vers `/buildings/2/upload` (même Cabinet, non assigné) → redirigé silencieusement vers `/`, comportement de la Story 1.5 non régressé
    - Aucune erreur console pendant toute la session de test

## Dev Notes

- **Ce que cette story fait vs. ce qu'elle NE fait PAS** : elle ferme uniquement l'écart AD-3 sur le chemin de dépôt (enfiler au lieu d'exécuter en ligne) et l'écart NFR3 (nom de fichier non assaini). Elle ne touche ni à `extraction.ts`, ni à un quelconque `src/worker/*`, ni au schéma `contracts`/`obligations` — tout cela est le périmètre explicite de la Story 2.2 (FR-2, AD-7, qui ajoute aussi le champ de texte persisté sur `contracts`).
- **`uploadContract` existe déjà** (ancien flux US-001/US-002, brownfield) et appelle déjà `requireBuildingAccess(buildingId)` en premier depuis la Story 1.5 — l'AC 3 de cette story est donc déjà satisfaite par le code existant, à ne pas retoucher, juste à revérifier en Task 4.
- **pg-boss — piège d'import** : export nommé depuis la v10 (`import { PgBoss } from "pg-boss"`), pas d'export par défaut. Voir Task 1 pour le détail du risque avec `esModuleInterop`.
- **pg-boss — `createQueue` avant `send`** : obligatoire depuis pg-boss ≥10.8 (plus de création automatique implicite). Le singleton dans `queue.ts` doit appeler `createQueue` une seule fois après `start()`, avant tout `send`.
- **Multi-master, pas de coordination requise** : pg-boss est documenté "multi-master compatible" — le conteneur web (cette story) et le futur conteneur worker (Story 2.2, AD-5) instancieront chacun leur propre `PgBoss` connecté à la même Postgres et appelleront chacun `.start()` indépendamment ; ce n'est pas une condition de course à gérer, c'est le fonctionnement prévu par la lib.
- **Payload de job = référence par id uniquement** (Consistency Conventions, `ARCHITECTURE-SPINE.md`) : `{ contractId }`, jamais `storagePath` ni filename — le futur handler (Story 2.2) recharge tout depuis Drizzle à partir de l'id.
- **Sanitization ciblée** : uniquement la partie du nom de fichier utilisée pour construire un chemin disque (`path.basename` + regex de caractères sûrs). La colonne `filename` en base reste le nom original tel quel — c'est du texte affiché, lié en paramètre Drizzle, aucun risque d'injection ni de traversée à ce niveau.
- **Tests** : toujours aucune infrastructure de test dans le repo (pas de Jest/Vitest) — valider par `typecheck` + `build` + test manuel réel en navigateur/base, comme toutes les Stories de l'Epic 1.
- **`gardien-site/`** (répertoire à la racine, dépôt git distinct) n'a aucun rapport avec cette story — ne pas y toucher.

### Project Structure Notes

- Fichier **nouveau** : `src/lib/queue.ts` (client pg-boss partagé, singleton + `enqueueContractExtraction`).
- Fichiers **modifiés** : `package.json`/`package-lock.json` (dépendance `pg-boss`), `src/lib/actions.ts` (`uploadContract` : sanitization du nom de fichier pour le chemin de stockage, remplacement de l'extraction en ligne par `enqueueContractExtraction`).
- Aucune migration Drizzle dans cette story (`db:generate`/`db:migrate` non requis) — le schéma `contracts`/`obligations` n'est pas touché ; pg-boss gère son propre schéma Postgres (`pgboss.*`) via `boss.start()`, indépendant de Drizzle.
- Aucun nouveau fichier sous `src/worker/` — réservé à la Story 2.2 (voir `ARCHITECTURE-SPINE.md` §Structural Seed pour l'arborescence cible `src/worker/index.ts` + `src/worker/jobs/extract-contract.ts`).

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Epic 2: Suivi des obligations / Story 2.1]
- [Source: _bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md#AD-3 (Travail asynchrone exclusivement via pg-boss), AD-6, Consistency Conventions (State & cross-cutting), Stack (pg-boss ^12.26.1), Structural Seed (arborescence src/worker/), Capability → Architecture Map (FR-1, FR-2)]
- [Source: _bmad-output/project-context.md — piège path traversal `uploadContract`/`file.name` déjà identifié comme dette à corriger]
- [Source: _bmad-output/implementation-artifacts/1-5-acces-scope-par-role.md — `requireBuildingAccess` déjà appliqué à `uploadContract`, comptes de test disponibles]
- [Source: src/lib/actions.ts, src/lib/access.ts, src/lib/extraction.ts, src/db/schema.ts, src/app/buildings/[id]/upload/page.tsx, src/app/buildings/[id]/review/page.tsx — état actuel du code]
- [Source: pg-boss README (github.com/timgit/pg-boss, vérifié 2026-07-24) — export nommé `PgBoss`, `createQueue` requis avant `send`, compatibilité multi-master]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 5 (bmad-dev-story)

### Debug Log References

- `npx tsx` ne charge pas automatiquement `.env` (pas de `dotenv` dans le repo) — les scripts de vérification ponctuels ont dû exporter `DATABASE_URL` manuellement dans le shell avant exécution. Non bloquant, scripts jetables supprimés après usage, aucun fichier ajouté au repo.

### Completion Notes List

- `pg-boss` ajouté (`^12.26.2` installé, satisfait `^12.26.1`). Vérifié dans `node_modules/pg-boss/dist/index.js` avant écriture du code : export nommé `PgBoss` (pas de défaut), `createQueue(name, options)` distinct de `send`, constructeur acceptant une chaîne de connexion brute — confirme les hypothèses du story file.
- `src/lib/queue.ts` créé : singleton `PgBoss` paresseux (`getBoss()`), `EXTRACT_CONTRACT_QUEUE = "extract-contract"`, `enqueueContractExtraction(contractId)` envoyant `{ contractId }` uniquement.
- `uploadContract` (`src/lib/actions.ts`) : nom de fichier assaini (`path.basename` + regex `[^a-zA-Z0-9._-]`) avant construction de `storagePath` ; colonne `filename` en base laissée inchangée (texte d'affichage, paramètre lié) ; appel synchrone à `extractObligationsFromContract` + insertion `obligations` retirés, remplacés par `await enqueueContractExtraction(contract.id)`. `requireBuildingAccess`, `revalidatePath`, `redirect` inchangés.
- `npm run typecheck` et `npm run build` (avec le `DATABASE_URL` réel déjà présent dans `.env`) passent sans erreur.
- **Vérification end-to-end réelle par navigateur (Playwright) contre Supabase** : dépôt d'un contrat sur l'Immeuble `Test Brownfield` (id=1) par `gestionnaire3@cabinet-test.fr` → fichier stocké (`storage/contracts/1784923472523-contrat-test-story-2.1.pdf`), ligne `contracts` id=1 créée, redirection vers `/review` (état vide "Rien à valider pour le moment.", attendu tant que la Story 2.2 n'est pas livrée). Requête SQL directe contre `pgboss.job` : job `extract-contract` présent, `state: "created"`, `data: { contractId: 1 }` — preuve concrète de l'AC 2.
- Sanitization du nom de fichier vérifiée par un script Node isolé reproduisant exactement la logique de `uploadContract` sur des entrées malveillantes (`../../etc/cron.d/evil`, `../../../etc/passwd`, encodage `%2f`) et normales (accents, espaces) : toutes les sorties restent dans `UPLOAD_DIR`. Un input `<file>` de navigateur ne peut pas produire de nom contenant `/` (contrainte OS), d'où ce test isolé plutôt qu'un dépôt navigateur direct.
- Accès refusé reconfirmé non régressé : `gestionnaire3@cabinet-test.fr` (assigné uniquement à l'Immeuble id=1) redirigé silencieusement vers `/` en naviguant directement vers `/buildings/2/upload` (même Cabinet, Immeuble id=2 non assigné).
- Aucune régression observée sur les flux existants (connexion, portefeuille, accès scopé Story 1.5). Aucune erreur console pendant la session de test.
- Toujours aucune infrastructure de test dans le repo — validé par `typecheck` + `build` + test manuel réel + script Node isolé pour la sanitization, comme les Stories précédentes.
- **Ce que cette story ne fait délibérément pas** : aucun fichier sous `src/worker/`, aucune modification de `src/lib/extraction.ts`, aucune migration Drizzle — tout réservé à la Story 2.2 (FR-2, AD-7).
- Comptes de test réutilisés tels quels (Story 1.5), aucune donnée de test supplémentaire créée à part le contrat `contrat-test-story-2.1.pdf` déposé sur l'Immeuble id=1 (`storage/contracts/`, non commité — `UPLOAD_DIR` hors dépôt) et le job pg-boss correspondant (table `pgboss.job`, hors schéma applicatif Drizzle).

**Post-review (patches appliqués après `code-review`) :**

- `src/lib/queue.ts` : ajout d'un listener `boss.on("error", ...)` (évite qu'un évènement d'erreur pg-boss sans listener ne fasse planter tout le process Node) ; `bossPromise` réinitialisé à `null` dans un `.catch()` si `start()`/`createQueue()` échoue, pour permettre une reprise après incident transitoire au lieu de rester bloqué sur une promesse rejetée en cache ; garde explicite sur `DATABASE_URL` manquant (erreur claire au lieu de l'assertion non-null) ; typo d'encodage corrigé dans le commentaire de fin de fichier.
- `src/lib/actions.ts` (`uploadContract`) : sanitization du nom de fichier passée de "suppression des accents" à "translittération" (`normalize("NFD")` + suppression des marques diacritiques `̀-ͯ` avant le filtre de caractères sûrs) — un nom comme `contrat électricité 2026.pdf` devient désormais `contrat_electricite_2026.pdf` au lieu de perdre les caractères accentués ; ajout d'une validation serveur de taille (20 Mo max, aligné sur `bodySizeLimit` de next.config) et d'extension (`ALLOWED_EXTENSIONS`) ; l'échec de `enqueueContractExtraction` est maintenant intercepté et compensé (suppression de la ligne `contracts` orpheline et du fichier déjà écrit) avant de relancer une erreur claire, au lieu de laisser un contrat en base sans job.
- `src/app/buildings/[id]/upload/page.tsx` : `.xlsx`/`.xls`/`.csv` ajoutés à l'attribut `accept`, pour couvrir "Excel" comme le stipule l'AC 1 (trou préexistant de la page brownfield US-001, jamais corrigé jusqu'ici).
- Re-vérifié `typecheck` + `build` + test navigateur réel (dépôt de `contrat électricité 2026.pdf` sur l'Immeuble id=1) après application des patches : fichier stocké en `1784926688610-contrat_electricite_2026.pdf`, 2e job `extract-contract` (`contractId: 2`) confirmé dans `pgboss.job`, aucune erreur console, aucune régression.
- Décisions utilisateur actées pendant la revue : politique de retry/expiration `boss.send()` différée à la Story 2.2 (voir `deferred-work.md`) ; validation MIME/taille et support Excel traités immédiatement (ci-dessus) plutôt que différés.

### File List

- `package.json` / `package-lock.json` (modifiés — dépendance `pg-boss` ^12.26.1)
- `src/lib/queue.ts` (nouveau, puis modifié post-review — client pg-boss partagé, `EXTRACT_CONTRACT_QUEUE`, `enqueueContractExtraction`, listener `error`, singleton résilient, garde `DATABASE_URL`)
- `src/lib/actions.ts` (modifié, puis re-modifié post-review — `uploadContract` : validation taille/extension, sanitization par translittération, extraction en ligne remplacée par l'enfilage pg-boss avec compensation sur échec)
- `src/app/buildings/[id]/upload/page.tsx` (modifié post-review — `accept` étendu aux fichiers Excel)
- `_bmad-output/implementation-artifacts/deferred-work.md` (nouveau — items différés de cette revue)

### Review Findings

- [x] [Review][Patch] Aucune validation de type/taille de fichier côté serveur au-delà de l'attribut `accept` du navigateur (contournable trivialement) — tout fichier, y compris exécutable ou de taille arbitraire, est accepté et sera un jour transmis à un pipeline LLM/OCR. NFR3 ne couvre que le *nom* du fichier, pas son *contenu*. Décision : ajouter un allowlist MIME + plafond de taille dans `uploadContract`. [src/lib/actions.ts]
- [x] [Review][Patch] AC1 mentionne explicitement "PDF, scan, Excel", mais `src/app/buildings/[id]/upload/page.tsx` restreint `accept=".pdf,.jpg,.jpeg,.png"` (aucune extension Excel) — trou préexistant de la page brownfield US-001. Décision : ajouter `.xlsx`/`.xls`/`.csv` à l'attribut `accept` de la page d'upload. [src/app/buildings/[id]/upload/page.tsx]
- [x] [Review][Patch] Aucun listener `error` sur l'instance `PgBoss` — sans `boss.on('error', ...)` (pattern documenté par pg-boss lui-même), un évènement `error` interne émis (ex. perte de la connexion de maintenance) sans listener fait planter tout le process Node, pas seulement la requête en cours. [src/lib/queue.ts]
- [x] [Review][Patch] Singleton `bossPromise` non résilient — si `boss.start()`/`createQueue()` échoue au premier appel (DB temporairement indisponible), la promesse rejetée reste en cache indéfiniment ; tout appel `getBoss()` suivant re-lève la même erreur jusqu'au redémarrage du process, même après le retour de la DB. [src/lib/queue.ts:8-19]
- [x] [Review][Patch] Aucune gestion d'erreur/compensation autour de `enqueueContractExtraction` dans `uploadContract` — la ligne `contracts` est déjà commitée avant l'enfilage ; si l'enfilage échoue (DB, `getBoss()`), le contrat reste en base sans job ni obligations et sans chemin de reprise pour ce contrat précis. Surface d'échec réseau/DB nouvelle par rapport à l'ancien appel synchrone au stub qu'elle remplace. [src/lib/actions.ts — uploadContract]
- [x] [Review][Patch] La regex de sanitization (`[^a-zA-Z0-9._-]`) supprime purement les caractères accentués au lieu de les translittérer — un nom de fichier français légitime (`Contrat électricité 2026.pdf`) devient `Contrat_lectricit_2026.pdf` pour tout dépôt normal, pas seulement malveillant. [src/lib/actions.ts — uploadContract, safeName]
- [x] [Review][Patch] Assertion non-null `process.env.DATABASE_URL!` dans `getBoss()` — reporte une variable d'environnement manquante à la première tentative de dépôt, avec une erreur bas-niveau cryptique venant de pg-boss/`postgres`, plutôt que d'échouer clairement et tôt. [src/lib/queue.ts:13]
- [x] [Review][Patch] Typo d'encodage dans le commentaire de fin de fichier de `src/lib/queue.ts` — un point idéographique pleine chasse ("。") au lieu d'un point ASCII. Cosmétique, à nettoyer. [src/lib/queue.ts]
- [x] [Review][Defer] Aucun worker (`src/worker/*`) ne consomme encore la queue `extract-contract`, et `extractObligationsFromContract` devient temporairement du code mort — deferred, pre-existing (état intermédiaire explicitement documenté et accepté dans les Dev Notes de cette story ; la Story 2.2 livre le consommateur) [src/lib/actions.ts, src/lib/extraction.ts]
- [x] [Review][Defer] Risque de collision de nom de fichier sous `Date.now()` (deux dépôts dans la même milliseconde) — deferred, pre-existing (stratégie de nommage déjà présente avant ce diff, cette story n'a changé que la sanitization de la partie nom, pas l'unicité du préfixe) [src/lib/actions.ts]
- [x] [Review][Defer] Aucun hook d'arrêt propre (`boss.stop()` sur SIGTERM) pour l'instance pg-boss/le pool de connexions, et les rechargements du serveur dev Next.js peuvent créer des instances non fermées — deferred, pre-existing (concerne le cycle de vie du process applicatif dans son ensemble, mieux traité quand la Story 2.2 met en place le second conteneur worker, AD-5) [src/lib/queue.ts]
- [x] [Review][Defer] Aucune politique de retry/expiration sur `boss.send()` (`retryLimit`, `expireInHours`) — décision utilisateur : différée à la Story 2.2, qui définira le vrai contrat d'échec/retry du worker plutôt que de le régler à vide avant que le handler n'existe [src/lib/queue.ts]
