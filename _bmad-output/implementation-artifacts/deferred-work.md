# Deferred Work

## Deferred from: code review of 2-1-depot-documents-immeuble (2026-07-24)

- ~~Aucun worker ne consomme encore la queue `extract-contract`~~ — **résolu par la Story 2.2** (`src/worker/index.ts` + `src/worker/jobs/extract-contract.ts`).
- **Risque de collision de nom de fichier sous `Date.now()`** — deux dépôts dans la même milliseconde peuvent écraser le même chemin disque. Préexistant à la Story 2.1 (stratégie de nommage déjà en place avant ce diff, qui n'a changé que la sanitization de la partie nom). [src/lib/actions.ts]
- **Aucun hook d'arrêt propre (`boss.stop()` sur SIGTERM)** pour l'instance pg-boss/le pool de connexions ; les rechargements du serveur dev Next.js peuvent créer des instances non fermées. **Toujours ouvert après la Story 2.2** — le worker existe désormais mais n'a pas de gestion de signal ; re-différé explicitement par la revue de la Story 2.2, pas résolu par la simple existence du worker. [src/lib/queue.ts, src/worker/index.ts]
- **Aucune politique de retry/expiration sur `boss.send()`** (`retryLimit`, `expireInHours`) — décision utilisateur : différée à la Story 2.2. **Toujours ouvert après la Story 2.2** — re-différée une seconde fois par sa propre revue de code, faute de pipeline d'extraction réel sur lequel régler une politique pertinente ; regroupe aussi l'ajustement d'`expireInSeconds` pour un futur traitement plus lent. [src/lib/queue.ts, src/worker/index.ts]

## Deferred from: code review of 2-2-extraction-automatique-persistance-texte (2026-07-27)

- **Aucune couverture de test pour `handleExtractContract`** (logique pure : recharge par id, persistance du texte, insertion conditionnelle des Obligations, throw uniquement sur vraie panne) — même lacune projet-wide qu'à chaque story précédente (pas d'infrastructure de test dans le repo), mais celle-ci est réellement testable sans navigateur/DB réelle contrairement aux autres cas. Introduire un framework de test (Jest/Vitest) est une décision d'infrastructure globale, hors périmètre d'une story isolée. [src/worker/jobs/extract-contract.ts]
- **`expireInSeconds` non ajusté pour un futur pipeline d'extraction réel plus lent** — non pertinent tant que le stub résout instantanément ; à régler avec la politique de retry (ci-dessus) une fois un vrai fournisseur LLM/OCR choisi. [src/worker/index.ts]
- **Aucun marqueur distinguant le texte factice du stub d'un futur vrai texte OCR/LLM** (`extractedText`) — décision utilisateur : différé, la forme du marqueur (colonne booléenne, champ `extractionProvider`...) dépend du choix de fournisseur LLM/OCR encore `Deferred` dans l'architecture. Sans lui, une fois le vrai pipeline branché, les lignes déjà traitées par le stub ne seront pas identifiables pour un retraitement. [src/db/schema.ts, src/lib/extraction.ts]

## Deferred from: code review of 2-3-correction-obligation-extraite (2026-07-28)

- **Aucune limite de longueur ni contrainte sur `label`/`periodicity`/`provider`**, et `periodicity` accepte n'importe quelle chaîne libre plutôt qu'un vocabulaire validé — comportement du code brownfield déjà en place avant la Story 2.3, non introduit ni aggravé par elle. [src/lib/actions.ts]
- **Aucune infrastructure de test automatisé pour `updateObligation`** — même lacune projet-wide qu'à chaque story précédente. [src/lib/actions.ts]
- **Absence de `error.tsx`/`global-error.tsx` dans `src/app`** — en production, tout `throw new Error(...)` dans un Server Action est remplacé par la page d'erreur générique de Next.js (digest), pas le message français voulu. Concerne **toutes** les actions du projet depuis la Story 1.1 (`createBuilding` y compris), pas seulement `updateObligation` — nécessiterait une story dédiée (`error.tsx` + probable migration vers `useActionState`) plutôt qu'un correctif isolé. Story 2.4 y ajoute un nouveau chemin d'accès (`rejectObligation` peut désormais lever une erreur sur une Obligation déjà traitée, ce que l'ancienne suppression inconditionnelle ne faisait jamais) — même lacune, pas un nouveau problème. [src/app/**, src/lib/actions.ts]

## Deferred from: code review of 3-1-digest-hebdomadaire-email (2026-07-29)

- **Aucune garde d'idempotence contre un envoi de digest en double** (redélivrance at-least-once de pg-boss, ou cron qui se déclenche pendant qu'une exécution précédente est encore en cours) — décision utilisateur : différé, sans conséquence tant que le stub d'email ne fait que journaliser. À traiter (`singletonKey` sur le schedule, ou une table de suivi "déjà notifié cette semaine") une fois un vrai fournisseur d'email choisi — même famille que la politique de retry déjà différée pour `extract-contract` (Stories 2.1/2.2). [src/worker/index.ts, src/worker/jobs/send-weekly-digest.ts]

## Deferred from: code review of 4-1-interrogation-contrats-langage-naturel (2026-07-30)

- **Aucune limite de taille sur la question/le contexte concaténé** — sans effet tant que `answerQuestionAboutBuilding` est un stub (`void question`/`void context`), mais deviendra un vrai problème de coût/limite de tokens dès qu'un fournisseur LLM réel sera choisi (question non tranchée, `ARCHITECTURE-SPINE.md` § Deferred). [src/lib/contracts-qa.ts, src/lib/actions.ts]
- **Course entre soumissions successives du formulaire de question** — `isPending` désactive le bouton mais rien n'empêche une réponse tardive d'écraser un résultat plus récent en cas de chevauchement ; risque négligeable avec le stub instantané, deviendra plus probable une fois un vrai appel LLM (donc plus lent) en place. [src/app/buildings/[id]/ask/ask-form.tsx]
