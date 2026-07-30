---
baseline_commit: e1dcce22ed7dafda6a2e85c9f1f5ad185c327910
---

# Story 4.1: Question en langage naturel sur les Contrats d'un Immeuble (FR12)

Status: done

## Story

En tant que Gestionnaire,
Je veux poser une question en langage naturel sur un Immeuble et recevoir une réponse sourcée à partir de ses Contrats,
Afin de pouvoir répondre à un copropriétaire en direct.

## Acceptance Criteria

1. **Given** j'ai accès à un Immeuble avec au moins un Contrat dont le texte a été extrait (AD-7), **When** je pose une question, **Then** je reçois une réponse citant le Contrat source.
2. **Given** aucune information pertinente n'est trouvée dans les Contrats de l'Immeuble, **When** je pose la question, **Then** le système le dit explicitement plutôt que d'inventer une réponse.
3. **Given** un utilisateur sans accès à l'Immeuble, **When** il tente de poser une question, **Then** l'action est refusée (AD-6).
4. **Given** une question portant sur un autre Immeuble ou Cabinet, **When** elle est posée, **Then** la réponse reste bornée à l'Immeuble consulté (hors périmètre FR-12).

[Source: _bmad-output/planning-artifacts/epics.md#Epic 4: Assistance intelligente / Story 4.1]

## Tasks / Subtasks

- [x] **Task 0 — Clarifier ce que cette story fait et ne fait PAS (AC: tous)**
  - [x] **Le fournisseur LLM/OCR n'est pas tranché** (`ARCHITECTURE-SPINE.md` § Deferred : "Choix du fournisseur LLM/OCR pour l'extraction et l'interrogation — non tranché ici, à décider en story/spike"). Exactement la même situation que `src/lib/extraction.ts` (US-002) et `src/lib/email.ts` (Story 3.1) : le module domaine `src/lib/contracts-qa.ts` sera un **stub explicite**, pas un faux appel LLM ni une heuristique de correspondance de mots-clés qui se ferait passer pour de l'intelligence. Ne pas installer de SDK LLM (OpenAI, Anthropic, etc.) dans cette story.
  - [x] **AD-4 — pas de RAG vectoriel en V1** : la "recherche" consiste à concaténer le texte déjà persisté (`contracts.extractedText`, AD-7) de **tous** les Contrats de l'Immeuble ciblé — aucun découpage, aucun embedding, aucun index. Ne pas installer `pgvector`/bibliothèque d'embeddings.
  - [x] **AC 4 est satisfait par construction, pas par une garde supplémentaire à écrire** : le contexte envoyé au (futur) LLM ne contient jamais que les Contrats du `buildingId` déjà vérifié par `requireBuildingAccess` — une question qui mentionne un autre Immeuble ne peut physiquement pas faire fuiter les données d'un autre Immeuble, puisque aucune donnée d'un autre Immeuble n'entre jamais dans le contexte. Aucune tâche dédiée à cet AC au-delà de cette garantie structurelle.
  - [x] **Portée du stub pour l'AC 2** : sans vrai LLM, impossible de juger la pertinence sémantique d'une réponse à une question arbitraire. Le stub couvre uniquement le cas structurel « aucun Contrat de l'Immeuble n'a de texte extrait » (`extractedText` null pour tous) — pas le jugement « cette question précise n'a pas de réponse dans un texte qui existe ». Documenter cette limite explicitement dans le code et le Dev Agent Record, même limite de principe que les autres stubs du projet.

- [x] **Task 1 — Module domaine `src/lib/contracts-qa.ts` (nouveau) (AC: 1, 2)**
  - [x] Créer `src/lib/contracts-qa.ts`, module **non `"use server"`** (logique domaine pure, appelée depuis un Server Action — même séparation que `extraction.ts` appelé depuis le worker) :
    ```ts
    export type ContractsQaAnswer = {
      answer: string;
      sourceContractFilename: string | null;
    };

    export async function answerQuestionAboutBuilding(
      buildingId: number,
      question: string,
    ): Promise<ContractsQaAnswer>
    ```
  - [x] Recharger les Contrats de l'Immeuble (`db.select().from(contracts).where(eq(contracts.buildingId, buildingId))`), filtrer ceux dont `extractedText` n'est pas `null` (**AD-7** — lit uniquement le texte déjà persisté, ne relance jamais d'OCR/re-parsing).
  - [x] Si aucun Contrat n'a de texte extrait → retourner explicitement une réponse "aucune information trouvée" (`sourceContractFilename: null`), **jamais** une réponse inventée (AC 2, cœur de cette story — cf. NFR pertinent du PRD sur l'interdiction d'halluciner).
  - [x] Sinon, **stub** : construire quand même le contexte concaténé (tout le texte extrait des Contrats filtrés — matérialise la règle AD-4 même si rien ne le consomme réellement encore) puis retourner une réponse factice clairement marquée comme telle, citant le premier Contrat avec texte comme `sourceContractFilename` (satisfait la forme de l'AC 1 — "une réponse citant le Contrat source" — sans prétendre raisonner sur le contenu).
  - [x] Commentaire `TODO(FR12)` explicite au-dessus de la fonction, même formulation que `extraction.ts`/`email.ts` : à remplacer par un vrai appel LLM une fois le fournisseur choisi (Deferred).

- [x] **Task 2 — Server Action d'entrée, avec contrôle d'accès (AC: 3)**
  - [x] Ajouter dans `src/lib/actions.ts` (déjà `"use server"` en tête de fichier) :
    ```ts
    export async function askAboutBuildingContracts(
      buildingId: number,
      question: string,
    ): Promise<ContractsQaAnswer>
    ```
  - [x] `requireBuildingAccess(buildingId)` **en tout premier**, avant tout accès aux données (AD-6, AC 3) — même pattern que `uploadContract`/`updateObligation`. Si l'appel lève, le laisser se propager (pas de try/catch silencieux) : contrairement aux pages Server Component de ce projet qui `redirect()` en cas d'échec, ceci est appelé depuis un composant client via un appel de fonction direct (Task 3) — l'erreur doit atteindre l'appelant pour qu'il l'affiche, pas déclencher une navigation.
  - [x] Valider `question` non vide après `.trim()` — lever une erreur claire sinon (même convention que `createBuilding`/`updateObligation`).
  - [x] Note pour le Dev Agent Record : cette fonction n'est **pas une mutation** (aucune écriture DB, pas de `revalidatePath`) — une exception assumée à la lettre d'AD-1 ("toute mutation passe par `actions.ts`"), justifiée par le fait qu'`actions.ts` est la seule frontière `"use server"` de ce projet permettant un appel direct depuis un composant client avec une valeur de retour capturée (Task 3). Ne pas créer un second fichier `"use server"` pour ce seul besoin — cohérent avec l'aversion du projet aux abstractions nouvelles non justifiées.
  - [x] Importer `answerQuestionAboutBuilding` depuis `contracts-qa.ts` et ne faire qu'y déléguer après le contrôle d'accès et la validation.

- [x] **Task 3 — Page + formulaire de question (AC: 1, 2, 3)**
  - [x] Créer `src/app/buildings/[id]/ask/page.tsx`, Server Component suivant **exactement** le pattern de `buildings/[id]/page.tsx`/`upload/page.tsx` : `requireBuildingAccess(buildingId)` dans un `try/catch` → `redirect("/")` en cas d'échec (protection de premier niveau, même si `askAboutBuildingContracts` revérifie aussi — défense en profondeur déjà pratiquée dans ce projet, ex. Story 3.2). Recharger l'Immeuble pour afficher son nom (même requête que les autres pages).
  - [x] Créer `src/app/buildings/[id]/ask/ask-form.tsx`, **composant client** (`"use client"`) :
    - Un `<textarea>` pour la question + un bouton de soumission.
    - À la soumission, appelle **directement** `askAboutBuildingContracts(buildingId, question)` (import du Server Action, invocation programmatique dans un `onSubmit`/`startTransition` — pas de `<form action={...}>` classique, car il faut capturer et afficher la valeur de retour dans la même vue, pas rediriger). Aucun composant client existant du projet n'a ce besoin (`reject-obligation-button.tsx` ne fait que confirmer avant soumission d'un `<form>` classique) — premier de ce pattern dans le projet, à documenter comme tel.
    - État local (`useState`) pour la réponse affichée, l'état de chargement, et une erreur éventuelle (accès refusé/question vide levés par l'Action).
    - Affiche la réponse avec la citation du Contrat source (`sourceContractFilename`) quand non nul, sinon juste le message "aucune information trouvée" retourné par l'Action.
    - **Ne jamais placer la question ou la réponse dans l'URL/les paramètres de requête** — état en mémoire uniquement (cohérent avec la nature potentiellement sensible des données de Contrat).
    - Style visuel minimal cohérent avec le reste de l'app (`rounded border border-slate-300`, `text-sm`, mêmes classes que les autres formulaires/boutons) — pas de polish au-delà du fonctionnel, comme toutes les stories précédentes.
  - [x] Ajouter un lien "Poser une question" sur `src/app/buildings/[id]/page.tsx` (Registre), à côté des liens existants "Générer la base de PPT"/"Envoyer un contrat", même style (`rounded border border-slate-300 px-4 py-2 text-sm font-medium`, cohérent avec le lien PPT qui est aussi une action secondaire).

- [x] **Task 4 — Vérifier la non-régression et le comportement réel (AC: 1, 2, 3, 4)**
  - [x] `npm run typecheck` passe
  - [x] `npm run build` passe (nouvelle route `/buildings/[id]/ask` bien listée)
  - [x] Test manuel réel (navigateur, contre Supabase) :
    - Immeuble avec au moins un Contrat dont `extractedText` est non null (ex. `Test Brownfield`, id=1, dont l'extraction stub US-002 a déjà tourné) : poser une question quelconque → réponse affichée citant un nom de Contrat existant (**AC 1**).
    - Immeuble sans aucun Contrat avec texte extrait (ou sans Contrat du tout) : poser une question → message explicite "aucune information trouvée", jamais une réponse inventée (**AC 2**).
    - `admin2@cabinet-test.fr` (Cabinet 2, aucun Immeuble) : accès à `/buildings/1/ask` refusé (redirection), et un appel direct à l'Action (si testable) refusé également (**AC 3** — défense en profondeur des deux couches).
    - Aucune régression sur les pages/liens existants du Registre.
    - Aucune erreur console/serveur inattendue.

## Dev Notes

- **Fournisseur LLM/OCR non tranché** (Deferred, `ARCHITECTURE-SPINE.md`) — `contracts-qa.ts` est un **stub**, dans la continuité exacte d'`extraction.ts` (US-002) et `email.ts` (Story 3.1). Ne pas essayer de "faire mieux" avec une heuristique de mots-clés qui donnerait une fausse impression d'intelligence — un stub honnête est préférable, même convention déjà établie deux fois dans ce projet.
- **AD-4 (contexte complet, pas de RAG)** : la story doit matérialiser la concaténation du texte de tous les Contrats de l'Immeuble dans le stub, même si le "LLM" est factice — pour que le remplacement futur par un vrai appel LLM n'ait qu'à changer la dernière étape, pas la collecte de contexte.
- **AD-7 (texte persisté, jamais recalculé)** : lire uniquement `contracts.extractedText` — ne jamais relancer d'OCR ni de parsing depuis `storagePath`.
- **AD-6 (accès centralisé)** : `requireBuildingAccess` réutilisée telle quelle, deux fois (page + Action), même défense en profondeur que la Story 3.2.
- **AC 4 satisfait par construction** : le contexte du LLM (réel ou stub) est structurellement borné au `buildingId` déjà vérifié — aucune garde supplémentaire à écrire, juste à documenter pourquoi.
- **Portée du stub pour AC 2** : couvre "aucun Contrat n'a de texte extrait" (structurel), pas "cette question précise n'a pas de réponse" (sémantique, impossible sans vrai LLM). Décision de scope assumée, comme pour tous les stubs précédents de ce projet.
- **`askAboutBuildingContracts` dans `actions.ts` n'est pas une mutation** — tension assumée avec la lettre d'AD-1, justifiée : c'est la seule frontière `"use server"` du projet, et cette fonctionnalité a besoin d'un appel direct depuis un composant client avec une valeur de retour capturée (pas un `<form action={fn}>` classique qui ne permet pas nativement d'afficher la réponse inline sans complexité supplémentaire). Ne pas créer de second fichier `"use server"` pour ce seul besoin.
- **Premier composant client du projet qui appelle un Server Action programmatiquement et affiche sa valeur de retour** (pas via soumission de `<form>` classique) — pattern Next.js standard (Server Action = fonction async appelable depuis le client), mais nouveau dans ce projet. Ne pas encoder la question/réponse dans l'URL (données potentiellement sensibles issues de Contrats privés).
- **Aucune nouvelle colonne/migration Drizzle** : `contracts.filename`/`contracts.extractedText` existent déjà (Story 2.1/2.2).
- **Ce que cette story NE fait PAS** : aucun vrai appel LLM, aucun RAG/pgvector, aucune limite de fenêtre de contexte à gérer (Deferred — "revoir si un Immeuble dépasse la fenêtre de contexte du modèle utilisé"), aucune garde explicite pour l'AC 4 au-delà de la construction du contexte.
- **Tests** : toujours aucune infrastructure de test dans le repo — valider par `typecheck` + `build` + test manuel réel, comme toutes les Stories précédentes.

### Project Structure Notes

- Fichier **nouveau** : `src/lib/contracts-qa.ts` (module domaine, stub).
- Fichier **modifié** : `src/lib/actions.ts` (nouvelle fonction `askAboutBuildingContracts`).
- Fichiers **nouveaux** : `src/app/buildings/[id]/ask/page.tsx`, `src/app/buildings/[id]/ask/ask-form.tsx`.
- Fichier **modifié** : `src/app/buildings/[id]/page.tsx` (lien "Poser une question" ajouté).
- Aucune migration Drizzle, aucune nouvelle dépendance.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Epic 4: Assistance intelligente / Story 4.1]
- [Source: _bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md#AD-4, AD-6, AD-7, Capability → Architecture Map (FR-12), Deferred (fournisseur LLM/OCR)]
- [Source: _bmad-output/implementation-artifacts/2-2-extraction-automatique-persistance-texte.md — pattern de stub établi (`extraction.ts`)]
- [Source: _bmad-output/implementation-artifacts/3-1-digest-hebdomadaire-email.md — second stub établi (`email.ts`), même convention de commentaire `TODO`]
- [Source: _bmad-output/implementation-artifacts/3-2-generation-base-ppt.md — décision Route Handler vs Server Action déjà tranchée dans un cas voisin (lecture/export) ; ici confirmé que la Server Action reste le bon choix car il faut une valeur de retour capturée côté client, pas des en-têtes HTTP bruts]
- [Source: src/lib/actions.ts, src/lib/access.ts, src/lib/extraction.ts, src/db/schema.ts, src/app/buildings/[id]/page.tsx, src/app/reject-obligation-button.tsx — état actuel du code]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 5 (bmad-dev-story)

### Debug Log References

- Aucun piège d'encodage Unicode rencontré cette fois (aucun BOM ni diacritique littéral impliqué dans ce diff, contrairement aux Stories 2.1/3.2).
- `pkill -f "next dev"` après les tests manuels pour ne pas laisser de serveur orphelin, comme à chaque story précédente ; `.playwright-mcp/` nettoyé.

### Completion Notes List

- `src/lib/contracts-qa.ts` (nouveau) : module domaine non `"use server"`, symétrique à `extraction.ts`/`email.ts`. `answerQuestionAboutBuilding(buildingId, question)` recharge les Contrats de l'Immeuble, filtre ceux dont `extractedText` est non null (AD-7), retourne explicitement "Aucune information trouvée…" si aucun (AC 2), sinon construit le contexte concaténé (AD-4, matérialisé mais pas encore consommé) et retourne une réponse factice clairement marquée `stub FR-12` citant le premier Contrat avec texte comme source (AC 1). `TODO(FR12)` documenté au-dessus de la fonction.
- `src/lib/actions.ts` : nouvelle fonction `askAboutBuildingContracts(buildingId, question)` — `requireBuildingAccess` en premier (AD-6, AC 3), erreurs non catchées (propagées vers l'appelant client), validation `question.trim()` non vide, délégation à `answerQuestionAboutBuilding`. Documentée comme exception assumée à la lettre d'AD-1 (pas une mutation) dans un commentaire au-dessus de la fonction.
- `src/app/buildings/[id]/ask/page.tsx` (nouveau) : Server Component, `requireBuildingAccess` + `redirect("/")` en cas d'échec (même pattern que `upload/page.tsx`), recharge l'Immeuble pour son nom, rend `<AskForm>`.
- `src/app/buildings/[id]/ask/ask-form.tsx` (nouveau) : premier composant client du projet appelant un Server Action directement (`useTransition` + appel de fonction dans `onSubmit`, pas de `<form action={fn}>`) pour capturer et afficher la valeur de retour inline. État (`question`/`result`/`error`/`isPending`) entièrement en mémoire — jamais dans l'URL.
- `src/app/buildings/[id]/page.tsx` : lien "Poser une question" ajouté à côté de "Générer la base de PPT"/"Envoyer un contrat", même style bouton secondaire.
- Aucune nouvelle dépendance, aucune migration Drizzle.
- `npm run typecheck` et `npm run build` passent sans erreur ; `/buildings/[id]/ask` listée dans la sortie de build.
- **Vérification end-to-end réelle par navigateur (Playwright) contre Supabase** :
  - AC 1 : `gestionnaire3@cabinet-test.fr` sur `Immeuble Test Brownfield` (id=1, 5 Contrats tous avec `extractedText`) → question posée → réponse factice affichée avec `Source : contrat-test-story-2.1.pdf`.
  - AC 2 : `admin@cabinet-test.fr` sur `Immeuble Test Second` (id=2, zéro Contrat) → question posée → "Aucune information trouvée dans les Contrats de cet Immeuble.", aucune source affichée, aucune réponse inventée.
  - AC 3 : `admin2@cabinet-test.fr` (Cabinet 2, aucun Immeuble assigné/accessible) → navigation directe vers `/buildings/1/ask` → redirection confirmée vers `/` (portefeuille vide affiché). Protection de premier niveau (page) vérifiée ; la revérification `requireBuildingAccess` dans l'Action elle-même est le même helper déjà vérifié dans toutes les stories précédentes (Story 1.5, 3.2) — non re-testée isolément par un appel direct à l'Action (comparable à l'écart assumé de la Story 3.2 sur le filtre de date).
  - AC 4 : satisfait par construction (contexte toujours borné au `buildingId` vérifié) — pas de test dédié au-delà de la relecture du code.
  - Lien "Poser une question" vérifié visible et fonctionnel sur le Registre, aucune régression observée sur les autres liens/pages.
  - Aucune erreur console/serveur inattendue.
- Toujours aucune infrastructure de test dans le repo — validé par `typecheck` + `build` + test manuel réel, comme toutes les Stories précédentes.
- **Ce que cette story ne fait délibérément pas** : aucun vrai appel LLM, aucun RAG/pgvector, aucune garde explicite pour l'AC 4 au-delà de la construction du contexte.

### File List

- `src/lib/contracts-qa.ts` (nouveau)
- `src/lib/actions.ts` (modifié — nouvelle fonction `askAboutBuildingContracts`)
- `src/app/buildings/[id]/ask/page.tsx` (nouveau)
- `src/app/buildings/[id]/ask/ask-form.tsx` (nouveau)
- `src/app/buildings/[id]/page.tsx` (modifié — lien "Poser une question")

**Post-review (patches appliqués après `code-review`) :**

- **`askAboutBuildingContracts` retourne désormais un type discriminé** (`{ ok: true; result } | { ok: false; error }`) au lieu de lever des `Error` — évite la redaction du message par Next.js en production pour les erreurs non gérées d'un Server Action. `requireBuildingAccess` toujours appelée en premier ; `ask-form.tsx` mis à jour pour lire `response.ok` au lieu d'un `try/catch`.
- **Requête `contracts-qa.ts` triée** (`.orderBy(asc(contracts.id))`) — la citation du Contrat source (`firstContract`) est désormais déterministe, cohérente avec la convention du Registre.
- **Filtre `extractedText` renforcé** : `!= null && .trim() !== ""` au lieu de `!= null` seul — un texte extrait vide/blanc ne compte plus comme "information trouvée".
- **Garde `if (!building)` ajoutée** dans `ask/page.tsx`, même convention que le Registre, pour la même requête post-`requireBuildingAccess`.
- **Label accessible ajouté** sur le `<textarea>` de la question (`<label htmlFor="question" className="sr-only">Votre question</label>`).
- Re-vérifié après patches : `typecheck` + `build` passent. Test navigateur réel : réponse + citation de source toujours correctes (`gestionnaire3@cabinet-test.fr`, Immeuble Test Brownfield), citation désormais stable (`contrat-test-story-2.1.pdf`, le Contrat de plus petit id) ; le champ question expose maintenant un nom accessible ("Votre question") ; soumission d'une question composée uniquement d'espaces affiche correctement "La question ne peut pas être vide" via le nouveau chemin `ok: false` (plus un `throw` intercepté). Aucune erreur console/serveur inattendue.
- **Écart assumé** : le comportement de redaction Next.js en production lui-même n'a pas pu être testé directement (nécessiterait un vrai build `next start` en `NODE_ENV=production` avec une erreur non gérée délibérée) — le correctif contourne le mécanisme de redaction en ne levant plus d'erreur du tout depuis l'Action, ce qui rend la vérification directe du bug moot ; confirmé uniquement par la documentation officielle Next.js citée dans le finding.

### Review Findings

- [x] [Review][Patch] **Message d'erreur du Server Action tronqué en production** — `askAboutBuildingContracts` lève des `Error` (`requireBuildingAccess`, `"La question ne peut pas être vide"`), et `ask-form.tsx` affiche `err.message` directement. Next.js **redacte le message des erreurs non gérées levées depuis un Server Action en production** (remplacé par un message générique + `digest`) — confirmé par la documentation officielle/discussions Next.js. Même classe de problème que celui déjà différé côté `deferred-work.md` (revue de la Story 2.3 : absence de `error.tsx`, concerne toutes les Actions du projet depuis la Story 1.1) — mais **ce n'est pas la même portée** : ce correctif-ci est local et ne nécessite pas l'infrastructure `error.tsx`/`useActionState` différée. `askAboutBuildingContracts` est la **première** Action du projet appelée programmatiquement (pas via `<form action={fn}>`) avec sa valeur de retour déjà capturée en JS — il suffit donc de retourner l'erreur comme donnée (type discriminé) au lieu de la lever, ce qui contourne entièrement la redaction sans toucher aux autres Actions ni attendre la story `error.tsx` dédiée. Casse l'intention UX de l'AC 2/AC 3 ("le dit explicitement" / action refusée visible) dès le déploiement en production si non corrigé. [src/lib/actions.ts, src/app/buildings/[id]/ask/ask-form.tsx]
- [x] [Review][Patch] **Citation de Contrat source non déterministe** — la requête dans `contracts-qa.ts` n'a pas de `.orderBy(...)` ; `firstContract = withText[0]` dépend de l'ordre de retour incident de Postgres. Le Registre (`buildings/[id]/page.tsx`) trie explicitement sa requête (`orderBy(asc(...))`) — ce nouveau code s'écarte silencieusement de cette convention. [src/lib/contracts-qa.ts]
- [x] [Review][Patch] **Texte extrait vide/blanc traité comme valide** — le filtre `contract.extractedText != null` n'exclut que `null`/`undefined`, pas une chaîne vide ou uniquement des espaces. Un Contrat dont l'extraction a produit `""` passerait le filtre et pourrait être cité comme source, contournant l'invariant central de l'AC 2 ("ne jamais inventer de réponse en l'absence d'information"). [src/lib/contracts-qa.ts]
- [x] [Review][Patch] **Aucune garde d'existence sur `building` avant le rendu** — `ask/page.tsx` ré-interroge `buildings` après `requireBuildingAccess` (qui garantit déjà l'existence à cet instant) sans re-vérifier avant `{building.name}` ; une suppression concurrente entre les deux requêtes ferait planter le rendu au lieu de dégrader proprement. Coût de correction nul — le Registre (`buildings/[id]/page.tsx`) garde ce garde-fou pour la même requête. [src/app/buildings/[id]/ask/page.tsx]
- [x] [Review][Patch] **Aucun label accessible sur le `<textarea>` de la question** — seul un `placeholder` est présent, qui disparaît une fois le champ rempli ; un lecteur d'écran perd le nom accessible du champ. [src/app/buildings/[id]/ask/ask-form.tsx]
- [x] [Review][Defer] **Aucune limite de taille sur la question/le contexte concaténé** [src/lib/contracts-qa.ts, src/lib/actions.ts] — deferred, pre-existing. Actuellement sans effet (`void question`/`void context`), mais deviendra un vrai problème de coût/limite de tokens dès qu'un fournisseur LLM réel sera choisi — dépend d'un choix encore non tranché (Deferred, `ARCHITECTURE-SPINE.md`), donc pas actionnable maintenant.
- [x] [Review][Defer] **Course entre soumissions successives du formulaire** [src/app/buildings/[id]/ask/ask-form.tsx] — deferred, pre-existing. `isPending` désactive le bouton mais rien n'empêche une réponse tardive d'écraser un résultat plus récent en cas de chevauchement ; risque négligeable avec le stub instantané, deviendra plus probable une fois un vrai appel LLM (donc plus lent) en place.

**Dismiss (bruit ou déjà couvert) :**
- Le "chemin aucune information trouvée" de l'AC 2 ne se déclenche presque jamais en pratique puisque le stub de `extraction.ts` (Story 2.2) remplit toujours `extractedText` avec un texte factice non-null pour tout Contrat traité — limitation réelle mais **déjà documentée et assumée explicitement** dans cette story (Task 0, Dev Notes : "portée du stub pour l'AC 2... couvre uniquement le cas structurel"), pas un oubli de cette revue.
- Lien "Poser une question" visible sans étiquette bêta/stub — contrairement au stub de `extraction.ts` (aucune indication "factice" dans l'UI), **la réponse de ce stub s'auto-désigne explicitement** ("Réponse factice (stub FR-12)…"), donc plus transparent que les stubs précédents du projet ; cohérent avec la convention déjà établie de livrer des stubs directement aux utilisateurs.
- `Number(id)` jamais validé avant `requireBuildingAccess`/la requête — même pattern déjà présent dans toutes les pages dynamiques existantes (`upload/page.tsx`, `review/page.tsx`, `ppt-export/route.ts`, Registre), déjà revu et écarté pour la même raison en Story 3.2 ; vérifié que toute erreur Postgres sur un paramètre `NaN` reste captée par le `try/catch` existant (redirection vers `/`, pas de crash).
- Requête `buildings` dupliquée après `requireBuildingAccess` dans `ask/page.tsx` — pattern identique et déjà accepté dans `ppt-export/route.ts` (Story 3.2), qui documente explicitement pourquoi ce rechargement reste nécessaire (obtenir `.name`).
- Erreurs de `requireBuildingAccess` avalées sans log dans `ask/page.tsx` — comportement identique à `upload/page.tsx`/`review/page.tsx`/Registre, pas une régression de ce diff.
- Absence de test automatisé — lacune projet-wide déjà acceptée à chaque story précédente, aucune infrastructure de test dans le repo.
- `askAboutBuildingContracts` placé dans `actions.ts` bien que ce ne soit pas une mutation — déjà documenté et justifié explicitement en commentaire dans le code et dans les Dev Notes de cette story comme une exception assumée à AD-1 ; le Blind Hunter et l'Acceptance Auditor confirment tous deux qu'aucun problème n'est trouvé sur ce point une fois la justification lue.
- Invocation synchrone de `contracts-qa.ts` depuis un Server Action plutôt que via un job pg-boss (le diagramme mermaid de `ARCHITECTURE-SPINE.md` dessine `Worker --> QA`) — le texte normatif de l'architecture (champ **Binds** d'AD-3 : "FR-2, FR-10" uniquement, et la table Capability → Architecture Map qui ne lie FR-12 qu'à AD-4/AD-6/AD-7) contredit ce seul lien du diagramme ; le diagramme semble une incohérence interne du document, pas une règle liante. Construire un job+polling pour ce besoin introduirait un nouveau pattern d'UI asynchrone qu'aucune autre fonctionnalité de ce projet n'a, pour un stub qui ne fait actuellement rien de lent — à revisiter si un vrai appel LLM (lent) remplace un jour le stub.
