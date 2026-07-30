---
baseline_commit: e1dcce22ed7dafda6a2e85c9f1f5ad185c327910
---

# Story 3.1: Digest hebdomadaire par email (FR10)

Status: done

## Story

En tant qu'utilisateur,
Je veux recevoir un digest hebdomadaire des obligations à échéance proche sur mes immeubles accessibles,
Afin de ne rien manquer sans avoir à me connecter.

## Acceptance Criteria

1. **Given** des Obligations approuvées échéant dans les 30 prochains jours sur mes Immeubles accessibles, **When** le job cron du lundi matin s'exécute, **Then** je reçois un email récapitulatif.
2. **Given** je suis Administrateur, **When** le digest est généré, **Then** il couvre tous les Immeubles du Cabinet **et** un Gestionnaire ne reçoit que ses Immeubles assignés.
3. **Given** aucune Obligation à échéance proche sur mon périmètre, **When** le job s'exécute, **Then** aucun email n'est envoyé.

[Source: _bmad-output/planning-artifacts/epics.md#Epic 3: Pilotage proactif / Story 3.1]

## Tasks / Subtasks

- [x] **Task 1 — Ajouter la queue `send-weekly-digest` au client pg-boss partagé (AC: 1)**
  - [x] **Lire entièrement `src/lib/queue.ts` avant de modifier** — état actuel (Story 2.1/2.2) : `getBoss()` crée une seule queue `EXTRACT_CONTRACT_QUEUE` (`"extract-contract"`) via `createQueue`. Il faut une **seconde** queue pour le digest, cohérente avec l'arborescence cible de l'architecture (`src/worker/jobs/send-weekly-digest.ts`, `ARCHITECTURE-SPINE.md` §Structural Seed).
  - [x] Exporter une nouvelle constante `SEND_WEEKLY_DIGEST_QUEUE = "send-weekly-digest"` et ajouter `await boss.createQueue(SEND_WEEKLY_DIGEST_QUEUE);` dans la même séquence de démarrage que `EXTRACT_CONTRACT_QUEUE` (après `boss.start()`), pour que les deux queues existent dès le premier démarrage, dans les deux process (web et worker) qui appellent tous deux `getBoss()`.
  - [x] Ne rien changer d'autre dans `queue.ts` : `enqueueContractExtraction`, le listener `error`, la garde `DATABASE_URL`, le singleton résilient restent identiques.

- [x] **Task 2 — Stub d'envoi d'email (AC: 1, 3)**
  - [x] Créer `src/lib/email.ts` (nouveau, même famille que `src/lib/extraction.ts` — un stub délibéré, pas une vraie intégration). **Le fournisseur d'envoi d'email est explicitement `Deferred` dans `ARCHITECTURE-SPINE.md`** ("non tranché"). Ne pas installer de dépendance SMTP/API email réelle (pas de `nodemailer`, pas de SDK Resend/Sendgrid/etc.) — ce choix appartient à une story/spike future, pas à celle-ci.
    ```ts
    export type DigestObligation = {
      buildingName: string;
      label: string;
      periodicity: string;
      nextDueDate: string;
      provider: string | null;
    };

    /**
     * TODO(FR10): remplacer ce stub par un vrai fournisseur d'envoi d'email
     * (SMTP/API — non tranché, voir ARCHITECTURE-SPINE.md §Deferred) une fois
     * choisi. Pour l'instant, journalise ce qui aurait été envoyé.
     */
    export async function sendWeeklyDigestEmail(to: string, obligations: DigestObligation[]) {
      console.log(`[digest stub] Email à ${to} — ${obligations.length} Obligation(s) à échéance proche`, obligations);
    }
    ```
  - [x] `sendWeeklyDigestEmail` ne doit **jamais** être appelée avec une liste vide (AC 3) — c'est au job appelant de filtrer avant, pas à ce stub de décider de ne pas "envoyer".

- [x] **Task 3 — Handler du job digest (AC: 1, 2, 3)**
  - [x] **Lire entièrement `src/app/page.tsx` avant d'écrire ce handler** — il contient déjà, pour la page d'accueil (Story 1.4/1.5), exactement la logique de scoping par Rôle qu'il faut reproduire ici, mais pour un `Compte` donné plutôt que pour la session HTTP courante (le worker n'a pas de session — pas de `headers()`/`auth.api.getSession()`, il itère sur tous les `Compte` de la table `user`) :
    - Si `u.role === "administrateur"` : tous les `buildings` où `cabinetId = u.cabinetId`
    - Si `u.role === "gestionnaire"` : jointure `buildings` ↔ `assignments` filtrée sur `assignments.userId = u.id`
  - [x] Créer `src/worker/jobs/send-weekly-digest.ts`, une fonction exportée `handleSendWeeklyDigest()` (pas de payload — le job cron n'a besoin d'aucune donnée en entrée, il recalcule tout à chaque exécution) :
    - Charger tous les `Compte` (`db.select().from(userTable)`)
    - Pour chaque Compte, calculer ses Immeubles accessibles (règle ci-dessus)
    - Calculer la fenêtre "30 prochains jours" en chaînes `YYYY-MM-DD` (même convention que le reste du code — `nextDueDate` est un `date` Drizzle manipulé comme string partout ailleurs, ex. `extraction.ts`) : `const today = new Date().toISOString().slice(0, 10); const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);`
    - Requêter les Obligations : `status = "approved"` **ET** `buildingId IN (Immeubles accessibles du Compte)` **ET** `nextDueDate` entre `today` et `in30Days` inclus (`and(eq(obligations.status, "approved"), inArray(obligations.buildingId, accessibleBuildingIds), gte(obligations.nextDueDate, today), lte(obligations.nextDueDate, in30Days))`)
    - **Si la liste est vide pour ce Compte** : ne rien envoyer, passer au Compte suivant (AC 3) — pas d'erreur, pas de log bruyant.
    - **Sinon** : appeler `sendWeeklyDigestEmail(u.email, obligations.map(...))` (inclure le nom de l'Immeuble — jointure ou requête `buildings` séparée pour l'affichage, cf. `DigestObligation.buildingName`)
  - [x] Un Compte sans aucun Immeuble accessible (`cabinetId` null, ou Gestionnaire non assigné) a naturellement zéro Obligation → aucun email, sans cas particulier à coder.
  - [x] Ne pas envoyer de job payload par référence ici — contrairement à `extract-contract` (AD-3, `{ contractId }`), ce job n'a pas de ressource ciblée à recharger : il traite tous les Comptes à chaque exécution. Le "reload depuis Drizzle" d'AD-3 s'applique ici au niveau de la liste des Comptes/Obligations, pas d'un id transmis.

- [x] **Task 4 — Déclenchement cron du lundi matin (AC: 1)**
  - [x] **Lire entièrement `src/worker/index.ts` avant de modifier** (Story 2.2) — enregistre aujourd'hui `boss.work(EXTRACT_CONTRACT_QUEUE, ...)`. Ajouter, dans le même fichier :
    ```ts
    await boss.schedule(SEND_WEEKLY_DIGEST_QUEUE, "0 8 * * 1", null, { tz: "Europe/Paris" });
    await boss.work(SEND_WEEKLY_DIGEST_QUEUE, async () => {
      await handleSendWeeklyDigest();
    });
    ```
    — `"0 8 * * 1"` = lundi 08:00. **`tz: "Europe/Paris"` est obligatoire** (API pg-boss vérifiée : `ScheduleOptions.tz`, par défaut UTC sinon) — sans lui, "lundi matin" serait interprété en UTC, soit 9h ou 10h heure française selon l'heure d'été/hiver, pas 8h.
  - [x] **`boss.schedule(...)` est un upsert idempotent** — l'appeler à chaque démarrage du worker ne crée pas de doublons ni d'erreur si le planning existe déjà avec les mêmes paramètres.
  - [x] **Choix délibéré de ne pas désactiver le moniteur de cron côté web** : pg-boss expose une option `{ schedule: false }` au niveau du constructeur pour désactiver le Timekeeper d'une instance — le laisser actif par défaut dans les deux process (web et worker, via `getBoss()` partagé) est intentionnel : pg-boss est multi-master (déjà établi Story 2.2), et différencier la config de `getBoss()` par appelant ajouterait de la complexité pour un gain marginal. Ne pas "optimiser" ceci dans cette story.
  - [x] `.work()` sans payload typé (`async () => {...}`, pas de `[job]` à déstructurer si le handler n'a besoin d'aucune donnée du job) — vérifier la signature réelle acceptée par `boss.work()` pour un handler sans usage de `job.data` avant de fixer la forme exacte (peut nécessiter `async ([_job]) => {...}` selon le typage, cf. piège déjà rencontré Story 2.2 avec `Job<unknown>`).

- [x] **Task 5 — Vérifier la non-régression et le comportement réel (AC: 1, 2, 3)**
  - [x] `npm run typecheck` passe
  - [x] `npm run build` passe
  - [x] Test manuel réel : `npm run worker` lancé, log de démarrage confirme `Worker listening on "send-weekly-digest" (cron: Mon 08:00 Europe/Paris)`. Job déclenché manuellement via `boss.send(SEND_WEEKLY_DIGEST_QUEUE, null)` (script ponctuel, supprimé après usage) sans attendre lundi 8h.
  - [x] Vérifié par requête SQL directe (`select * from pgboss.schedule`) : une seule ligne, `name: "send-weekly-digest"`, `cron: "0 8 * * 1"`, `timezone: "Europe/Paris"` — Task 4 correctement enregistrée.
  - [x] Confirmé dans les logs du worker (stub `console.log`) : `admin@cabinet-test.fr` (Administrateur, Cabinet 1) reçoit un récapitulatif de 2 Obligations sur `Immeuble Test Brownfield` (AC 2, couverture Cabinet) ; `gestionnaire1@cabinet-test.fr` et `gestionnaire3@cabinet-test.fr` (Gestionnaires, Cabinet 1, tous deux assignés à cet Immeuble) reçoivent le même contenu (AC 2, scopé par assignation) ; `admin2@cabinet-test.fr` (Cabinet 2, aucun Immeuble) et `gestionnaire2@cabinet-test.fr` (Cabinet 2, non assigné) **n'apparaissent pas** dans les logs — aucun appel au stub pour eux (AC 3, confirmé par absence).
  - [x] Aucune erreur dans les logs du worker pendant le test.

## Dev Notes

- **Ce que cette story fait vs. ce qu'elle NE fait PAS** : construit le *pipeline* du digest (queue, cron, scoping par Rôle, fenêtre de 30 jours) — n'implémente **aucun** vrai envoi d'email. Le fournisseur est `Deferred` dans l'architecture ; `sendWeeklyDigestEmail` reste un stub qui journalise. Ne pas céder à la tentation d'installer une dépendance SMTP/API "pour de vrai".
- **Le worker n'a pas de session HTTP** — contrairement à `src/app/page.tsx` (Story 1.4/1.5) qui scope par Rôle à partir de `session.user`, ce job itère sur **tous** les Comptes de la table `user` et applique la même règle de scoping en lisant `u.role`/`u.cabinetId`/`u.id` directement depuis la ligne rechargée, pas depuis une session.
- **Fenêtre de 30 jours en chaînes `YYYY-MM-DD`**, cohérent avec la convention déjà établie (`nextDueDate` manipulé comme string partout, jamais casté en objet `Date` côté SQL) — évite d'introduire un pattern de comparaison de dates différent du reste du code.
- **`boss.schedule()` — piège de fuseau horaire** : sans `tz: "Europe/Paris"`, le cron `"0 8 * * 1"` s'exécute à 8h **UTC**, pas 8h heure française — vérifié dans la doc pg-boss (`ScheduleOptions.tz`, "par défaut UTC sinon spécifié").
- **`boss.schedule()` est idempotent** (upsert) — appelé à chaque démarrage du worker sans garde particulière, contrairement à `createQueue` qui a le même comportement idempotent déjà exploité côté `queue.ts`.
- **AD-3 respecté différemment que pour l'extraction** : pas de payload par référence ici (pas de ressource unique à recharger) — le job traite l'ensemble des Comptes/Immeubles/Obligations à chaque exécution, c'est le job lui-même qui est le point d'entrée, pas un id transmis par un Server Action (rien n'enfile ce job depuis le web — il est purement déclenché par le cron).
- **Fiabilité du stub, hors scope** : pas de politique de retry/idempotence sur l'envoi réel (puisqu'il n'y a pas d'envoi réel) — à traiter quand un vrai fournisseur sera choisi, cohérent avec la même dette déjà différée pour `extract-contract` (Story 2.1/2.2, `deferred-work.md`).
- **Tests** : toujours aucune infrastructure de test dans le repo — valider par `typecheck` + `build` + déclenchement manuel du job (sans attendre le vrai lundi) + inspection de `pgboss.schedule`, comme toutes les Stories précédentes.
- **Ce que cette story NE fait PAS** : aucun vrai fournisseur d'email, aucune UI de préférences de notification, aucune désactivation du moniteur cron côté web (choix délibéré, voir Task 4), aucune modification de schéma.
- **`gardien-site/`** (répertoire racine, dépôt git distinct) n'a aucun rapport avec cette story.

### Project Structure Notes

- Fichiers **nouveaux** : `src/lib/email.ts` (stub d'envoi), `src/worker/jobs/send-weekly-digest.ts` (handler du job).
- Fichiers **modifiés** : `src/lib/queue.ts` (nouvelle queue `SEND_WEEKLY_DIGEST_QUEUE`), `src/worker/index.ts` (`.schedule(...)` + `.work(...)` pour la nouvelle queue).
- Aucune migration Drizzle, aucun changement de schéma.
- Arborescence cible conforme à `ARCHITECTURE-SPINE.md` §Structural Seed (`src/worker/jobs/send-weekly-digest.ts` explicitement listé).

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Epic 3: Pilotage proactif / Story 3.1]
- [Source: _bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md#AD-3 (job pg-boss pour tout ce qui sort du cycle requête/réponse, "extraction et envoi d'email"), Structural Seed (`src/worker/jobs/send-weekly-digest.ts`), Capability → Architecture Map (FR-10), Deferred (fournisseur d'envoi d'email non tranché)]
- [Source: _bmad-output/implementation-artifacts/2-2-extraction-automatique-persistance-texte.md — `getBoss()` exporté et réutilisable, piège de signature `.work()` avec `Job<unknown>`, pattern stub (`extraction.ts`)]
- [Source: src/app/page.tsx — logique de scoping par Rôle (Story 1.4/1.5) à reproduire côté Compte plutôt que côté session]
- [Source: src/lib/queue.ts, src/worker/index.ts, src/lib/extraction.ts, src/db/schema.ts — état actuel du code]
- [Source: pg-boss docs (timgit.github.io/pg-boss/api/scheduling, vérifié 2026-07-28) — signature `schedule(name, cron, data, options)`, option `tz`, upsert idempotent, option constructeur `SchedulingOptions.schedule`]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 5 (bmad-dev-story)

### Debug Log References

- Aucun problème d'outillage. `boss.work(SEND_WEEKLY_DIGEST_QUEUE, async () => {...})` sans generic explicite compile sans erreur (`npm run typecheck` propre) — la compatibilité structurelle de TypeScript sur les types fonction accepte un handler déclarant moins de paramètres que le type cible (`WorkHandler<ReqData>`), contrairement au piège de la Story 2.2 qui concernait l'inférence de `job.data`, pas le nombre de paramètres. Pas besoin de `[_job]`.

### Completion Notes List

- `src/lib/queue.ts` : nouvelle constante `SEND_WEEKLY_DIGEST_QUEUE = "send-weekly-digest"`, `createQueue` ajouté dans `getBoss()` juste après celui d'`EXTRACT_CONTRACT_QUEUE`.
- `src/lib/email.ts` (nouveau) : stub `sendWeeklyDigestEmail(to, obligations)` qui journalise, `DigestObligation` type exporté. Aucune dépendance SMTP/API installée (fournisseur `Deferred`).
- `src/worker/jobs/send-weekly-digest.ts` (nouveau) : `handleSendWeeklyDigest()` — itère sur tous les Comptes (`db.select().from(user)`), calcule les Immeubles accessibles par Rôle (même formule que `src/app/page.tsx`, Story 1.4/1.5, mais lue depuis la ligne `user` plutôt qu'une session), filtre les Obligations `approved` dans la fenêtre `[aujourd'hui, +30 jours]` (comparaison de chaînes `YYYY-MM-DD`, cohérent avec le reste du code), passe au Compte suivant si `buildingIds` est vide (évite aussi un `inArray([])` invalide en SQL) ou si la liste d'Obligations est vide (AC 3).
- `src/worker/index.ts` : `boss.schedule(SEND_WEEKLY_DIGEST_QUEUE, "0 8 * * 1", null, { tz: "Europe/Paris" })` + `boss.work(SEND_WEEKLY_DIGEST_QUEUE, ...)` ajoutés à côté de l'enregistrement existant pour `extract-contract`.
- `npm run typecheck` et `npm run build` passent sans erreur.
- **Vérification end-to-end réelle** : `npm run worker` démarré, log confirme `Worker listening on "send-weekly-digest" (cron: Mon 08:00 Europe/Paris)`. Planning vérifié directement en base (`select * from pgboss.schedule`) : `cron = "0 8 * * 1"`, `timezone = "Europe/Paris"` — preuve concrète de l'enregistrement, sans attendre le vrai lundi. Job déclenché manuellement (`boss.send(SEND_WEEKLY_DIGEST_QUEUE, null)`, script ponctuel supprimé après usage) : `admin@cabinet-test.fr` (Administrateur, Cabinet 1) reçoit un récapitulatif de 2 Obligations sur `Immeuble Test Brownfield` (AC 2, couverture Cabinet) ; `gestionnaire1@cabinet-test.fr` et `gestionnaire3@cabinet-test.fr` (Gestionnaires assignés à cet Immeuble) reçoivent le même contenu (AC 2, scopé par assignation) ; `admin2@cabinet-test.fr` (Cabinet 2, aucun Immeuble) et `gestionnaire2@cabinet-test.fr` (Cabinet 2, non assigné) n'apparaissent pas dans les logs (AC 3, confirmé par absence). Aucune erreur.
- Toujours aucune infrastructure de test dans le repo — validé par `typecheck` + `build` + déclenchement manuel réel + inspection directe de `pgboss.schedule`, comme toutes les Stories précédentes.
- **Ce que cette story ne fait délibérément pas** : aucun vrai fournisseur d'email, aucune désactivation du moniteur cron côté web (choix assumé, cf. Dev Notes), aucune politique de retry sur l'envoi (pas d'envoi réel à retenter aujourd'hui).

**Post-review (patches appliqués après `code-review`) :**

- **Divergence de scoping par Cabinet corrigée** : `getAccessibleBuildingIds(account)` extrait dans `src/lib/access.ts` (nouveau, à côté de `requireAdministrateur`/`requireBuildingAccess` — même famille AD-6, mais appelable sans session puisque le job digest n'en a pas). Filtre désormais `and(eq(assignments.userId, account.id), eq(buildings.cabinetId, account.cabinetId))` pour la branche Gestionnaire — exactement la même paire de conditions que `src/app/page.tsx`. `page.tsx` lui-même **n'a pas été retouché** (déjà correct et déjà revu Story 1.5 — pas de churn sur du code qui fonctionne), mais tout futur troisième appelant de cette règle devrait passer par ce helper plutôt que la redupliquer.
- `send-weekly-digest.ts` : boucle `for (const u of accounts)` enveloppée dans un `try/catch` par Compte — une erreur sur un Compte est journalisée et n'interrompt plus le traitement des Comptes suivants.
- `worker/index.ts` : `{ batchSize: 1 }` ajouté à l'enregistrement `.work()` de `SEND_WEEKLY_DIGEST_QUEUE`, cohérent avec `EXTRACT_CONTRACT_QUEUE`.
- Re-vérifié après patches : `typecheck` + `build` passent. Worker relancé (avec l'intégralité de `.env` exportée cette fois — un `BETTER_AUTH_URL` manquant faisait apparaître un avertissement Better Auth au démarrage, purement dû à l'import de `access.ts` désormais transitif dans le process worker, sans rapport avec le code de cette story). Job redéclenché manuellement : même sortie correcte qu'avant les patches (3 Comptes notifiés, contenu identique) — la correction de scoping n'a aucun effet observable sur les données de test actuelles (aucune assignation cross-Cabinet n'existe), confirmant qu'il s'agit bien d'une garde en profondeur et non d'une régression fonctionnelle. Aucune erreur.
- Décision utilisateur actée pendant la revue : garde d'idempotence contre les envois en double différée (voir `deferred-work.md`) — sans conséquence tant que le stub ne fait que journaliser.

### File List

- `src/lib/queue.ts` (modifié — `SEND_WEEKLY_DIGEST_QUEUE`, `createQueue`)
- `src/lib/email.ts` (nouveau — stub `sendWeeklyDigestEmail`, type `DigestObligation`)
- `src/lib/access.ts` (modifié post-review — `getAccessibleBuildingIds` partagé)
- `src/worker/jobs/send-weekly-digest.ts` (nouveau, puis modifié post-review — handler du digest, utilise le helper partagé, isolation d'erreur par Compte)
- `src/worker/index.ts` (modifié, puis re-modifié post-review — `.schedule(...)` + `.work(...)` avec `batchSize: 1`)
- `_bmad-output/implementation-artifacts/deferred-work.md` (modifié — nouvel item différé de cette revue)

### Review Findings

- [x] [Review][Patch] **Divergence de scoping par Cabinet** — la branche Gestionnaire de `send-weekly-digest.ts` filtre uniquement sur `eq(assignments.userId, u.id)`, alors que `src/app/page.tsx` (la référence que la Task 3 demandait explicitement de reproduire "exactement") filtre en plus sur `eq(buildings.cabinetId, cabinetId)` en défense en profondeur. Rien au niveau du schéma ne garantit qu'une ligne `assignments` pointe vers un Immeuble du même Cabinet que le Gestionnaire assigné — confirmé indépendamment par les 3 couches de revue. À corriger en factorisant la logique de scoping dans un helper partagé (évite qu'une future divergence copier-coller ne se reproduise). [src/worker/jobs/send-weekly-digest.ts]
- [x] [Review][Patch] `batchSize` non fixé sur l'enregistrement `.work()` de la queue digest, contrairement à `extract-contract` qui fixe explicitement `batchSize: 1` avec justification. Par cohérence, fixer `{ batchSize: 1 }` ici aussi. [src/worker/index.ts]
- [x] [Review][Patch] Aucune isolation d'erreur par Compte dans la boucle `for (const u of accounts)` — une exception sur un Compte interrompt toute l'itération, laissant silencieusement tous les Comptes suivants sans digest ce cycle-là. [src/worker/jobs/send-weekly-digest.ts]
- [x] [Review][Defer] Aucune garde d'idempotence contre un envoi en double (redélivrance at-least-once de pg-boss, ou cron qui se déclenche pendant qu'une exécution précédente est encore en cours) — décision utilisateur : différé, sans conséquence tant que le stub ne fait que journaliser ; à traiter (`singletonKey` ou table de suivi "déjà notifié cette semaine") avec le choix du vrai fournisseur d'email. [src/worker/index.ts, src/worker/jobs/send-weekly-digest.ts]
- [x] [Review][Dismiss] Les Obligations en retard (`nextDueDate` passé) ne réapparaissent jamais dans le digest — hors scope, l'AC ne demande qu'une fenêtre prospective ("30 prochains jours"), pas un canal de rattrapage des échéances manquées. Suggestion de fonctionnalité future, pas un défaut de ce diff.
- [x] [Review][Dismiss] Absence de garde-fou environnement / désactivation du cron — le pipeline reste volontairement un stub tant qu'aucun fournisseur réel n'est choisi ; le garde-fou aura sa place naturelle dans l'intégration du vrai fournisseur, pas dans cette story.
- [x] [Review][Dismiss] Fan-out non borné sur tous les Comptes, sans pagination — explicitement assumé dans les Dev Notes de la story (échelle pilote), pas un défaut introduit ici.
- [x] [Review][Dismiss] Absence de politique de retry/backoff sur `.work()` — même lacune déjà différée depuis les Stories 2.1/2.2 (`deferred-work.md`), pas nouvelle à ce diff.
- [x] [Review][Dismiss] Absence de couverture de test automatisé pour la logique de scoping — lacune projet-wide déjà connue et acceptée à chaque story précédente.
- [x] [Review][Dismiss] Fenêtre/fuseau cron codés en dur sans variable d'environnement — c'est le premier job cron du projet, rien d'autre n'établit de convention de configuration par env var pour ce type de valeur ; prématuré d'ajouter cette plomberie sans besoin actuel de la faire varier.
- [x] [Review][Dismiss] Inclusion d'"aujourd'hui" dans la fenêtre de 30 jours jamais confirmée explicitement — déjà documentée et justifiée dans les Dev Notes de la story ("inclusif aux deux bornes"), divulgation complète, pas un écart caché.
- [x] [Review][Dismiss] Stub d'email sans signal d'échec par destinataire (`Promise<void>`) — le stub ne peut pas échouer (un simple `console.log` synchrone), rien à signaler tant qu'aucun vrai fournisseur n'est branché ; même famille que la politique de retry déjà différée.
- [x] [Review][Dismiss] `u.email` vide non gardé explicitement — inatteignable en pratique : tous les chemins de création de Compte de ce projet (Better Auth `signUpEmail`, `createGestionnaireAccount`) valident déjà un email non vide.
- [x] [Review][Dismiss] Contradiction avec le texte littéral d'AD-3 ("enfilé... depuis le Server Action") puisque rien n'enfile ce job depuis le web — déjà consciemment identifié et justifié dans les Dev Notes de la story au moment de sa création (le déclenchement par cron seul respecte l'intention réelle d'AD-3 — garder le travail long hors du cycle requête/réponse — même si la formulation littérale généralise au-delà du cas de l'extraction). Décision déjà prise et documentée, pas un écart caché.
