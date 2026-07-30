---
baseline_commit: e1dcce22ed7dafda6a2e85c9f1f5ad185c327910
---

# Story 2.2: Extraction automatique et persistance du texte (FR2, AD-7)

Status: done

## Story

En tant que Gestionnaire,
Je veux que Gardien lise automatiquement un document déposé et en extraie les Obligations,
Afin de ne pas avoir à le faire moi-même.

## Acceptance Criteria

1. **Given** un job d'extraction enfilé, **When** le worker le traite, **Then** le texte extrait/OCRisé du Contrat est persisté en base (AD-7).
2. **Given** le texte extrait, **When** des Obligations sont identifiées, **Then** chacune est créée avec libellé, périodicité, échéance, prestataire, et une Confiance (haute si tous les champs sont explicites et non ambigus, basse sinon).
3. **Given** une Obligation à Confiance basse, **When** elle est créée, **Then** son statut est « à valider » — jamais auto-approuvée.
4. **Given** aucune Obligation identifiable (scan illisible), **When** le job se termine, **Then** le Contrat reste déposé sans Obligation créée, sans erreur bloquante.

[Source: _bmad-output/planning-artifacts/epics.md#Story 2.2]

## Tasks / Subtasks

- [x] **Task 1 — Migration Drizzle : champ de texte persisté sur `contracts` (AC: 1, AD-7)**
  - [x] Ajouter à `src/db/schema.ts`, table `contracts` : `extractedText: text("extracted_text")` — **nullable**, pas de `.default(...)` (reste `null` tant qu'aucun job n'a traité le Contrat, et peut rester `null` si l'extraction échoue à lire quoi que ce soit sur un scan illisible, AC 4).
  - [x] `npm run db:generate` (produit un nouveau fichier sous `drizzle/`, suite numérique après `0002_aspiring_harrier.sql`) puis `npm run db:migrate` (applique contre l'instance Supabase réelle, `.env` déjà configuré — pattern établi depuis la Story 1.1).
  - [x] Ne pas toucher `obligations.status` ni son enum — cette story n'ajoute que la persistance du texte, pas de statut de rejet (ça, c'est FR-5 / Story 2.4, cf. note de seed de l'architecture).

- [x] **Task 2 — Adapter le stub d'extraction pour renvoyer aussi le texte brut (AC: 1, 2)**
  - [x] **Lire entièrement `src/lib/extraction.ts` avant de modifier.** État actuel : `extractObligationsFromContract(storagePath): Promise<ExtractedObligation[]>` renvoie un tableau d'Obligations codées en dur, ignore complètement `storagePath` (`void storagePath;`). C'est un stub délibéré (commentaire `TODO(US-002)`), **et ça le reste dans cette story** — le fournisseur LLM/OCR réel est explicitement `Deferred` dans `ARCHITECTURE-SPINE.md` ("non tranché ici, à décider en story/spike"). **Ne pas implémenter de vrai pipeline OCR/LLM ici.**
  - [x] Changer uniquement la **forme du retour** pour inclure le texte brut à côté des obligations, puisque AD-7 exige que ce texte soit persisté et que ce stub est le seul point qui "lit" le Contrat aujourd'hui :
    ```ts
    export type ExtractionResult = {
      text: string;
      obligations: ExtractedObligation[];
    };

    export async function extractObligationsFromContract(
      storagePath: string,
    ): Promise<ExtractionResult> {
      void storagePath;
      return {
        text: "Texte extrait factice (stub US-002) — à remplacer par un pipeline OCR/LLM réel.",
        obligations: [ /* même objet ExtractedObligation codé en dur qu'aujourd'hui */ ],
      };
    }
    ```
  - [x] `ExtractedObligation` (type existant) ne change pas. Seul le type de retour de la fonction change — son seul appelant aujourd'hui est mort (Story 2.1 a retiré l'unique appel dans `actions.ts`), donc ce changement de signature est sans risque de régression ailleurs.

- [x] **Task 3 — Rendre `getBoss()` réutilisable par le worker (AC: 1)**
  - [x] Dans `src/lib/queue.ts` (créé Story 2.1), **exporter** `getBoss` (actuellement une fonction privée du module, non exportée) — le worker en a besoin pour appeler `.work(...)` sur la même instance `PgBoss` configurée (listener `error`, `createQueue`, garde `DATABASE_URL`), sans dupliquer cette logique de démarrage.
  - [x] Ne rien changer d'autre dans `queue.ts` : `EXTRACT_CONTRACT_QUEUE` et `enqueueContractExtraction` restent identiques (toujours utilisés par `uploadContract`, Story 2.1).

- [x] **Task 4 — Handler du job d'extraction (AC: 1, 2, 3, 4)**
  - [x] Créer `src/worker/jobs/extract-contract.ts`, une fonction exportée `handleExtractContract(job: Job<{ contractId: number }>)` (ou signature équivalente prenant directement `contractId: number` si le worker déstructure avant l'appel — au choix, mais garder une seule fonction claire par fichier, cohérent avec la convention "un fichier par job" des Consistency Conventions de l'architecture).
  - [x] **Recharger le Contrat depuis Drizzle par id** (`db.select().from(contracts).where(eq(contracts.id, contractId))`) — le payload du job ne contient que `{ contractId }` (convention AD-3 déjà respectée par Story 2.1), jamais `storagePath` : c'est le handler qui recharge, pas le payload qui le transporte.
  - [x] Appeler `extractObligationsFromContract(contract.storagePath)` (désormais `Promise<ExtractionResult>`, Task 2).
  - [x] **Persister le texte (AC 1, AD-7)** : `db.update(contracts).set({ extractedText: result.text }).where(eq(contracts.id, contractId))`.
  - [x] **Insérer les Obligations (AC 2, 3)** : si `result.obligations.length > 0`, insérer avec exactement le même mapping que l'ancien code synchrone retiré par la Story 2.1 (`src/lib/actions.ts`, avant son passage à l'enfilage) : `contractId`, `buildingId` (du Contrat rechargé), `label`, `periodicity`, `nextDueDate`, `provider`, `confidence`, et **`status: "pending_review"` inconditionnellement** — jamais `"approved"`, quelle que soit la Confiance (invariant non négociable, voir `project-context.md` et Dev Notes ci-dessous).
  - [x] **Aucune Obligation identifiable (AC 4)** : si `result.obligations.length === 0`, ne rien insérer et **ne pas lever d'erreur** — le job doit se terminer normalement (`state: completed` côté pg-boss), le Contrat reste déposé avec `extractedText` persisté (potentiellement vide/factice avec ce stub) et zéro Obligation. Ne faire échouer le job (`throw`) que pour une vraie erreur de traitement (ex. Contrat introuvable en base), jamais pour "rien trouvé".
  - [x] Ne pas appeler `revalidatePath` ici — c'est un concept Next.js (cache de rendu côté web), sans emploi dans le process worker ; la page `/buildings/[id]/review` relit Drizzle à chaque requête (Server Component), donc aucun invalidation de cache n'est nécessaire côté worker.

- [x] **Task 5 — Entrypoint worker (AC: 1)**
  - [x] Créer `src/worker/index.ts` : `const boss = await getBoss(); await boss.work(EXTRACT_CONTRACT_QUEUE, async ([job]) => { await handleExtractContract(job); });` (import `getBoss`, `EXTRACT_CONTRACT_QUEUE` depuis `@/lib/queue`, `handleExtractContract` depuis `./jobs/extract-contract`).
  - [x] **Rappel API pg-boss (vérifié dans `node_modules/pg-boss/dist/types.d.ts`)** : le handler par défaut de `.work()` reçoit un **tableau** de jobs (`(jobs: Job<T>[]) => Promise<...>`), même en l'absence de `batchSize` explicite — d'où la déstructuration `[job]`, pas un job unique en paramètre direct. Piège classique si un agent suppose une signature à un seul job.
  - [x] Le process doit rester vivant après l'appel à `.work()` (ne pas `process.exit()` — `boss.work()` s'exécute en tâche de fond via son propre polling interne, la promesse `await` initiale se résout immédiatement après l'enregistrement du handler, pas après traitement de tous les jobs).
  - [x] Ajouter le script npm `"worker": "tsx src/worker/index.ts"` dans `package.json` (même convention que `db:migrate` : `tsx` exécute du TypeScript directement, déjà une devDependency utilisée ainsi en "production" par ce script).
  - [x] **Hors scope de cette story** (voir Review Findings différés de la Story 2.1, `deferred-work.md`) : pas de hook d'arrêt propre (`boss.stop()` sur SIGTERM), pas de second conteneur Docker dédié (AD-5) — ce sera traité avec le reste du cycle de vie applicatif, pas ici. Se contenter d'un entrypoint qui démarre et travaille.

- [x] **Task 6 — Vérifier la non-régression et le comportement réel (AC: 1, 2, 3, 4)**
  - [x] `npm run typecheck` passe
  - [x] `npm run build` passe
  - [x] `npm run db:generate` puis `npm run db:migrate` appliqués avec succès contre Supabase (colonne `extracted_text` confirmée sur `contracts` par requête `information_schema.columns`)
  - [x] Test manuel réel : `npm run worker` lancé à côté de `npm run dev`, dépôt d'un contrat via `/buildings/1/upload` → confirmé via requête SQL directe que les 3 jobs `extract-contract` (dont les 2 restés `created` depuis les tests de la Story 2.1, avant que le worker n'existe) passent tous à `state: completed`, `contracts.extracted_text` renseigné sur les 3 Contrats, 3 lignes `obligations` créées avec `status = 'pending_review'`, `confidence = 'low'`. `/buildings/1/review` rechargé dans le navigateur → les 3 Obligations stub ("Visite obligatoire ascenseur") apparaissent désormais, **fermant la boucle laissée ouverte par la Story 2.1**.
  - [x] Aucune erreur console/serveur sur l'ensemble du parcours (upload → job → worker → review).
  - [x] **Écart assumé sur l'AC 4 ("aucune Obligation identifiable")** : le stub `extractObligationsFromContract` renvoie toujours exactement 1 Obligation codée en dur — impossible de déclencher organiquement le cas "0 Obligation" via l'UI avec ce stub. Vérifié par lecture de code : le handler n'insère que `if (result.obligations.length > 0)` (identique à l'ancien code synchrone retiré par la Story 2.1) et ne lève jamais d'erreur dans ce cas — la vraie mise à l'épreuve de ce cas viendra avec un pipeline OCR/LLM réel (Deferred, hors scope).

## Dev Notes

- **Ce que cette story fait vs. ce qu'elle NE fait PAS** : elle construit le *pipeline* worker (consommer la queue, recharger depuis Drizzle, persister le texte, insérer les Obligations) — elle n'implémente **aucun** vrai OCR/LLM. Le fournisseur est `Deferred` dans l'architecture ("non tranché ici, à décider en story/spike") ; `extractObligationsFromContract` reste un stub à données codées en dur, juste avec une forme de retour enrichie (texte + obligations). Ne pas céder à la tentation d'intégrer un vrai service d'extraction ici.
- **Invariant non négociable (NFR2, `project-context.md`)** : toute Obligation créée par ce pipeline a `status: "pending_review"`, **jamais** `"approved"`, quelle que soit sa Confiance. C'est déjà ce que faisait l'ancien code synchrone (retiré par la Story 2.1) — cette story se contente de le redéployer dans le worker, pas de le réinventer.
- **Payload du job = référence par id uniquement (AD-3, déjà respecté par la Story 2.1)** : `{ contractId }`. Le handler recharge tout depuis Drizzle (`storagePath`, `buildingId`) — ne jamais faire transiter `storagePath` par le payload.
- **API pg-boss `.work()` — piège de signature** : le handler reçoit toujours un tableau de jobs (`([job]) => ...`), pas un job seul, même sans `batchSize`. Vérifié directement dans `node_modules/pg-boss/dist/types.d.ts` (`WorkHandler<ReqData> { (job: Job<ReqData>[]): Promise<ResData> }`) avant d'écrire cette story.
- **`getBoss()` doit être exporté** depuis `src/lib/queue.ts` (Task 3) — le worker et le web partagent la même logique de démarrage (listener `error`, `createQueue`, garde `DATABASE_URL`) plutôt que de la dupliquer ; chacun instancie son propre `PgBoss` dans son propre process (pg-boss est multi-master, déjà documenté dans les Dev Notes de la Story 2.1).
- **AC 4 ("sans erreur bloquante")** : ne traiter comme échec de job (`throw`, retry/dead-letter côté pg-boss) qu'une vraie erreur de traitement (Contrat introuvable, écriture DB qui échoue). "Aucune Obligation identifiable" est un **succès** avec zéro insertion — ne jamais transformer ce cas en exception.
- **`src/worker/index.ts` doit rester un process vivant** — ne pas `process.exit()` après avoir enregistré le handler ; `boss.work()` tourne en tâche de fond via son propre polling.
- **Tests** : toujours aucune infrastructure de test dans le repo — valider par `typecheck` + `build` + migration réelle + lancement réel du worker + test manuel de bout en bout (upload → job → review), comme toutes les Stories précédentes.
- **Ce que cette story NE fait PAS** : pas de hook d'arrêt propre (`boss.stop()`), pas de second conteneur Docker dédié au worker (AD-5), pas de politique de retry/expiration sur `boss.send()` (déjà différée à cette story par la Story 2.1 mais **non retenue dans son scope** — un `retryLimit`/`expireInHours` raisonnable peut être ajouté ici si le temps le permet, sinon différer à nouveau explicitement dans le Dev Agent Record) ; aucune modification de `obligations.status` (pas de valeur de rejet, FR-5/Story 2.4) ; aucune UI nouvelle (la page `/buildings/[id]/review`, Story 1.x, affiche déjà les Obligations `pending_review` sans modification).
- **`gardien-site/`** (répertoire racine, dépôt git distinct) n'a aucun rapport avec cette story.

### Project Structure Notes

- Fichiers **nouveaux** : `src/worker/index.ts` (entrypoint pg-boss), `src/worker/jobs/extract-contract.ts` (handler du job d'extraction), un nouveau fichier de migration sous `drizzle/` (généré par `db:generate`, suite après `0002_aspiring_harrier.sql`).
- Fichiers **modifiés** : `src/db/schema.ts` (`contracts.extractedText`), `src/lib/extraction.ts` (retour enrichi `{ text, obligations }`), `src/lib/queue.ts` (`getBoss` exporté), `package.json` (script `worker`).
- Arborescence cible conforme à `ARCHITECTURE-SPINE.md` §Structural Seed : `src/worker/index.ts` + `src/worker/jobs/extract-contract.ts` (le fichier `send-weekly-digest.ts` listé dans le même dossier appartient à l'Epic 3, hors scope ici).

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Epic 2: Suivi des obligations / Story 2.2]
- [Source: _bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md#AD-3, AD-7, Consistency Conventions, Structural Seed (arborescence src/worker/), Capability → Architecture Map (FR-2), Deferred (fournisseur LLM/OCR non tranché), note de seed (`contracts` a besoin d'un nouveau champ pour le texte extrait persisté)]
- [Source: _bmad-output/implementation-artifacts/2-1-depot-documents-immeuble.md — `src/lib/queue.ts` (singleton `PgBoss`, `EXTRACT_CONTRACT_QUEUE`, multi-master), logique d'insertion `obligations` retirée de `uploadContract` (à redéployer ici telle quelle dans le worker), invariant `status: "pending_review"` jamais auto-approuvé]
- [Source: src/lib/extraction.ts, src/lib/actions.ts, src/lib/queue.ts, src/db/schema.ts, src/app/buildings/[id]/review/page.tsx, drizzle.config.ts, src/db/migrate.ts — état actuel du code]
- [Source: node_modules/pg-boss/dist/types.d.ts, vérifié 2026-07-24 — signature `WorkHandler` (tableau de jobs), `Job<T>.data`]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 5 (bmad-dev-story)

### Debug Log References

- `npx tsx`/`tsx` (script `db:migrate`, `worker`) ne charge pas automatiquement `.env` — `DATABASE_URL` a dû être exporté manuellement dans le shell avant chaque commande, même limitation déjà notée dans le Dev Agent Record de la Story 2.1.
- Un premier appel `mcp__playwright__browser_navigate` a échoué (`net::ERR_NETWORK_IO_SUSPENDED`), transitoire — une seconde tentative immédiate a réussi. Non lié au code de cette story.

### Completion Notes List

- Migration Drizzle appliquée : `contracts.extracted_text` (text, nullable) — confirmée en base via `information_schema.columns` avant de continuer.
- `src/lib/extraction.ts` : `extractObligationsFromContract` renvoie désormais `Promise<ExtractionResult>` (`{ text, obligations }`) au lieu de `Promise<ExtractedObligation[]>`. Toujours un stub à données codées en dur (aucun vrai OCR/LLM, fournisseur `Deferred`). Vérifié qu'aucun autre appelant n'existait dans le repo avant de changer la signature (son seul appel avait été retiré de `actions.ts` par la Story 2.1).
- `src/lib/queue.ts` : `getBoss` exporté (était privé) pour être réutilisé par le worker sans dupliquer la logique de démarrage (listener `error`, `createQueue`, garde `DATABASE_URL`).
- `src/worker/jobs/extract-contract.ts` (nouveau) : `handleExtractContract(job)` recharge le Contrat par id, persiste `extractedText`, insère les Obligations (`status: "pending_review"` inconditionnel) si `result.obligations.length > 0`, ne lève une erreur que si le Contrat est introuvable — jamais pour "aucune Obligation identifiable" (AC 4).
- `src/worker/index.ts` (nouveau) : entrypoint `getBoss()` + `boss.work<{ contractId: number }>(EXTRACT_CONTRACT_QUEUE, async ([job]) => ...)`. Type explicite sur `.work<...>()` nécessaire — sans lui, `tsc` infère `Job<unknown>` et rejette le passage à `handleExtractContract` (découvert via `npm run typecheck`, corrigé immédiatement).
- `package.json` : script `worker` ajouté (`tsx src/worker/index.ts`), même convention que `db:migrate`.
- `npm run typecheck` et `npm run build` passent sans erreur.
- **Vérification end-to-end réelle** : `npm run worker` lancé à côté de `npm run dev`, contrat déposé via `/buildings/1/upload` (Playwright, contre Supabase réel). Résultat en base : les 3 jobs `extract-contract` existants (les 2 de la Story 2.1, restés `state: created` car aucun worker n'existait alors, plus le nouveau) passent tous à `state: completed` ; `contracts.extracted_text` renseigné sur les 3 Contrats ; 3 lignes `obligations` créées (`status: pending_review`, `confidence: low`). `/buildings/1/review` rechargé dans le navigateur : les 3 Obligations stub apparaissent — la page qui affichait "Rien à valider pour le moment." depuis la Story 2.1 montre enfin une vraie liste. Aucune erreur console/serveur.
- AC 4 ("aucune Obligation identifiable") vérifié par lecture de code uniquement, pas par déclenchement réel — le stub renvoie toujours 1 Obligation, voir Task 6 pour le détail de cet écart assumé.
- Toujours aucune infrastructure de test dans le repo — validé par `typecheck` + `build` + migration réelle + lancement réel du worker + test manuel de bout en bout, comme toutes les Stories précédentes.
- **Ce que cette story ne fait délibérément pas** : aucun vrai pipeline OCR/LLM, aucun hook d'arrêt propre (`boss.stop()`), aucun second conteneur Docker worker (AD-5), aucune politique de retry/expiration sur `boss.send()` (différée par la Story 2.1, toujours différée ici faute de worker réel à tester dessus) — tout explicitement noté hors scope dans les Dev Notes.
- Données de test conservées : Contrats id=1,2,3 sur l'Immeuble `Test Brownfield` (id=1), tous avec `extracted_text` et une Obligation `pending_review` chacun (3 au lieu d'1, les uploads de test des Stories 2.1/2.2 s'accumulant sur le même Immeuble — pattern déjà établi de ne pas nettoyer les données de test entre stories).

**Post-review (patches appliqués après `code-review`) :**

- `src/worker/jobs/extract-contract.ts` : `job.data.contractId` validé (`Number.isInteger`) avant toute requête Drizzle — lève une erreur claire plutôt qu'un échec silencieux/cryptique si un job malformé arrivait par un autre chemin que `enqueueContractExtraction`. La persistance de `extractedText` et l'insertion des `obligations` sont désormais dans un unique `db.transaction(...)`, avec une garde d'idempotence (vérifie qu'aucune `obligation` n'existe déjà pour ce `contractId` avant d'insérer) — un retry pg-boss (livraison at-least-once) ou une redélivrance d'un job déjà traité ne duplique plus les Obligations.
- `src/worker/index.ts` : `batchSize: 1` fixé explicitement sur `.work()`, pour que la destructuration `[job]` du handler reste correcte et ne dépende plus d'un défaut implicite si le batching est un jour ajusté.
- `deferred-work.md` mis à jour (fait pendant la triage, avant même l'application des patches) : le point "aucun worker" marqué résolu par cette story ; le hook d'arrêt propre et la politique de retry, tous deux re-différés par cette même revue, sont désormais marqués explicitement "toujours ouvert après la Story 2.2" pour éviter toute confusion future ; ajout du marqueur stub différé (décision utilisateur) et de l'absence de couverture de test du handler.
- Décisions utilisateur actées pendant la revue : `getBoss()` gardé exporté tel quel (cohérent avec AD-1, pas de wrapper d'encapsulation ajouté) ; marqueur distinguant le texte stub d'un futur vrai texte OCR/LLM différé (forme dépendante d'un choix de fournisseur encore non tranché).
- Re-vérifié après patches : `typecheck` + `build` passent ; nouveau test navigateur réel (4e contrat déposé) → job traité, Obligation créée sans doublon, aucune régression sur le flux existant. **Garde d'idempotence testée directement** : rejeu manuel de `handleExtractContract` avec le `contractId` d'un job déjà traité (job factice simulant une redélivrance pg-boss) → toujours exactement 1 ligne `obligations` pour ce Contrat après le rejeu, confirmant que la transaction + garde empêche la duplication.

### File List

- `src/db/schema.ts` (modifié — `contracts.extractedText`)
- `drizzle/0003_classy_catseye.sql` (nouveau — migration générée)
- `src/lib/extraction.ts` (modifié — retour `ExtractionResult { text, obligations }`)
- `src/lib/queue.ts` (modifié — `getBoss` exporté)
- `src/worker/jobs/extract-contract.ts` (nouveau, puis modifié post-review — handler du job d'extraction, validation de `contractId`, transaction + garde d'idempotence)
- `src/worker/index.ts` (nouveau, puis modifié post-review — entrypoint worker pg-boss, `batchSize: 1` explicite)
- `package.json` (modifié — script `worker`)
- `_bmad-output/implementation-artifacts/deferred-work.md` (modifié — statut des items différés mis à jour après la Story 2.2, nouveaux items ajoutés)

### Review Findings

- [x] [Review][Dismiss] `getBoss()` exporté rend toute l'instance `PgBoss` publique — décision utilisateur : gardé tel quel, cohérent avec AD-1 (pas de couche d'abstraction non demandée) ; un seul worker existe aujourd'hui, le risque théorique d'un second consommateur concurrent n'est pas jugé suffisant pour justifier un wrapper `registerExtractWorker`. [src/lib/queue.ts]
- [x] [Review][Defer] Le texte factice du stub (`extractedText`) n'a aucun marqueur pour le distinguer d'un futur vrai texte OCR/LLM — décision utilisateur : différé, la forme du marqueur dépend du choix de fournisseur LLM/OCR encore `Deferred` dans l'architecture ; prématuré de figer un schéma maintenant. [src/db/schema.ts, src/lib/extraction.ts]
- [x] [Review][Patch] Aucune transaction/idempotence entre la persistance de `extractedText` et l'insertion des `obligations` dans `handleExtractContract` — un retry pg-boss (livraison at-least-once, `retryLimit` par défaut) après un échec partiel, ou un enfilage concurrent du même `contractId`, peut dupliquer les lignes `obligations` (aucune contrainte unique ne l'empêche) ou laisser le texte persisté sans obligations insérées. [src/worker/jobs/extract-contract.ts]
- [x] [Review][Patch] `job.data.contractId` non validé avant la requête Drizzle — si jamais non numérique/absent (job inséré hors du chemin normal), `eq()` échoue silencieusement ou lève une erreur peu claire. [src/worker/jobs/extract-contract.ts]
- [x] [Review][Patch] `.work()` dépend implicitement du `batchSize` par défaut (1), jamais fixé explicitement dans le code — si un futur changement ajoute `{ batchSize: N }` sans mettre à jour le handler, les jobs 1..N-1 de chaque lot ne seraient jamais traités ni réglés, restant `active` jusqu'à expiration, sans aucun signal du compilateur. [src/worker/index.ts]
- [x] [Review][Patch] `deferred-work.md` n'a pas été mis à jour après la Story 2.2 — le hook d'arrêt propre (`boss.stop()`) et la politique de retry/expiration ont tous deux été re-différés par cette story sans que le fichier ne le reflète ; un lecteur pourrait croire ces points résolus par la Story 2.2. [_bmad-output/implementation-artifacts/deferred-work.md]
- [x] [Review][Defer] Aucune couverture de test pour `handleExtractContract` (logique pure : recharge par id, persistance, insertion conditionnelle, throw uniquement sur vraie panne) — deferred, pre-existing (même lacune projet-wide qu'à chaque story précédente, pas d'infrastructure de test dans le repo ; contrairement aux autres cas c'est réellement testable sans navigateur, mais introduire un framework de test est une décision d'infrastructure globale hors périmètre d'une story isolée) [src/worker/jobs/extract-contract.ts]
- [x] [Review][Defer] `expireInSeconds` non ajusté pour un futur pipeline d'extraction réel plus lent — deferred, pre-existing (regroupé avec la politique de retry déjà différée par la Story 2.1, non pertinent tant que le stub résout instantanément) [src/worker/index.ts]
