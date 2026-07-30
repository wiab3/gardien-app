---
baseline_commit: e1dcce22ed7dafda6a2e85c9f1f5ad185c327910
---

# Story 3.2: Génération d'une base de PPT (FR11)

Status: done

## Story

En tant qu'utilisateur avec accès à un Immeuble,
Je veux générer un export des obligations à venir en base de PPT,
Afin d'avoir un point de départ pour le plan pluriannuel de travaux.

## Acceptance Criteria

1. **Given** des Obligations approuvées sur un Immeuble auquel j'ai accès, **When** je génère la base de PPT, **Then** j'obtiens un export structuré des travaux à venir sur plusieurs années, sans estimation de coût.
2. **Given** un utilisateur sans accès, **When** il tente de générer l'export, **Then** l'action est refusée.

[Source: _bmad-output/planning-artifacts/epics.md#Epic 3: Pilotage proactif / Story 3.2]

## Tasks / Subtasks

- [x] **Task 0 — Clarifier le vocabulaire : PPT ≠ PowerPoint (AC: 1)**
  - [x] **« PPT » signifie ici « Plan Pluriannuel de Travaux »** — un dispositif réglementaire français de copropriété (liste des travaux à prévoir sur plusieurs années), **pas** un fichier PowerPoint. Confirmé dans le PRD (`prd.md` §4.5, FR-11 : "un export structuré des Obligations à horizon pluriannuel servant de point de départ au PPT réglementaire"). Ne pas générer de fichier `.pptx`, ne pas installer de bibliothèque de génération de présentation.
  - [x] **« Sans estimation de coût » est une contrainte explicite du PRD** (§4.5 : "la base de PPT est une liste de travaux sans estimation de coût… l'estimation de prix est traitée séparément, note économies, V2 hors scope"). Ne jamais inclure ni inventer de colonne de prix/coût.
  - [x] **Format d'export non tranché par le PRD** (`[ASSUMPTION]` dans le PRD) — décision prise pour cette story : **CSV**, universellement importable dans Excel/Sheets/tout logiciel de PPT existant, sans dépendance nouvelle (généré comme une simple chaîne de caractères). Ne pas introduire de bibliothèque Excel/PDF pour ce besoin.

- [x] **Task 1 — Route Handler pour l'export CSV, avec contrôle d'accès (AC: 1, 2)**
  - [x] **Ce sera le premier Route Handler écrit par ce projet** (`src/app/api/auth/[...all]/route.ts` existe déjà mais n'est qu'un passthrough Better Auth) — pas un Server Action. Un téléchargement de fichier avec en-têtes HTTP corrects (`Content-Disposition`) se prête mal au type de retour d'un Server Action ; un Route Handler `GET` donne un contrôle direct sur la réponse HTTP. Cohérent avec AD-1 qui régit les *mutations* (Server Actions) — ceci est une lecture/export, pas une mutation.
  - [x] Créer `src/app/buildings/[id]/ppt-export/route.ts` :
    ```ts
    export async function GET(
      request: Request,
      { params }: { params: Promise<{ id: string }> },
    ) {
      const { id } = await params; // Next.js 15 : params est une Promise, cf. project-context.md
      const buildingId = Number(id);

      try {
        await requireBuildingAccess(buildingId);
      } catch {
        return NextResponse.redirect(new URL("/", request.url));
      }
      // ... charger l'Immeuble + les Obligations, construire le CSV, répondre avec
      // Content-Type: text/csv; charset=utf-8 et Content-Disposition: attachment
    }
    ```
    — **`requireBuildingAccess` en tout premier** (AD-6, AC 2), redirection vers `/` en cas d'échec, même comportement que les pages existantes (Story 1.5) plutôt qu'un statut HTTP nu — cohérence UX avec le reste de l'app.
  - [x] Recharger l'Immeuble (`db.select().from(buildings).where(eq(buildings.id, buildingId))`) et les Obligations `approved` triées par échéance croissante — **requête identique à celle du Registre** (`src/app/buildings/[id]/page.tsx`), mêmes colonnes (`label`, `periodicity`, `nextDueDate`, `provider`), pas de champ supplémentaire inventé.
  - [x] Construire le CSV avec une fonction d'échappement minimale (les champs `label`/`provider` sont du texte libre non contraint, cf. Story 2.3 — peuvent contenir des virgules ou des guillemets) : entourer de guillemets tout champ contenant une virgule, un guillemet ou un saut de ligne, doubler les guillemets internes. Ne pas installer de bibliothèque CSV pour ça — une fonction de quelques lignes suffit.
  - [x] En-têtes de colonnes en français, cohérents avec le Registre : `Obligation`, `Périodicité`, `Prochaine échéance`, `Prestataire`.
  - [x] `Content-Disposition: attachment; filename="ppt-<nom-immeuble-assaini>.csv"` — assainir le nom de l'Immeuble pour le nom de fichier avec la **même translittération** que la Story 2.1 (`normalize("NFD")` + suppression des diacritiques + liste blanche de caractères) plutôt que d'improviser une nouvelle règle.

- [x] **Task 2 — Point d'entrée dans l'UI (AC: 1)**
  - [x] **Lire entièrement `src/app/buildings/[id]/page.tsx` avant de modifier** — ajouter un lien `<a href={\`/buildings/${buildingId}/ppt-export\`}>Générer la base de PPT</a>` à côté du lien existant "Envoyer un contrat", même style visuel (`rounded border border-slate-300 px-4 py-2 text-sm`, cohérent avec les boutons secondaires déjà utilisés ailleurs dans l'app, ex. boutons "Rejeter"/"Enregistrer les modifications").
  - [x] Un lien `<a>` simple suffit — pas de Server Action, pas de composant client : le navigateur télécharge directement la réponse du Route Handler.

- [x] **Task 3 — Vérifier la non-régression et le comportement réel (AC: 1, 2)**
  - [x] `npm run typecheck` passe
  - [x] `npm run build` passe (nouvelle route `/buildings/[id]/ppt-export` bien listée dans la sortie de build)
  - [x] Test manuel réel (navigateur, contre Supabase) sur l'Immeuble `Test Brownfield` (id=1) :
    - Lien "Générer la base de PPT" visible et cliqué → réponse `200`, `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="ppt-Immeuble_Test_Brownfield.csv"` (nom d'Immeuble sans accent translittéré correctement, espaces remplacés)
    - Contenu vérifié exactement : 2 lignes (uniquement les Obligations `approved`, id=2 et la nouvelle de la Story 2.5 — aucune des Obligations `pending_review`/`rejected` de l'Immeuble), triées par échéance croissante (`2026-08-25` puis `2026-08-27`), colonnes `Obligation, Périodicité, Prochaine échéance, Prestataire`, **aucune colonne de coût**
    - BOM UTF-8 confirmé présent aux 3 premiers octets de la réponse (`ef bb bf`), pour une ouverture correcte des caractères accentués dans Excel
    - Fonction d'échappement CSV vérifiée isolément (script Node) : virgule, guillemet et saut de ligne dans un champ sont correctement entourés de guillemets avec doublement des guillemets internes ; texte accentué normal (`Périodicité`) traverse sans altération
    - `admin2@cabinet-test.fr` (Cabinet 2, aucun Immeuble) → `fetch` avec `redirect: "manual"` confirme un `opaqueredirect` (le serveur redirige, ne sert pas le fichier) ; navigation directe vers `/buildings/1/ppt-export` confirme visuellement la redirection vers `/` — **AC 2 confirmé**
    - Aucune erreur console/serveur inattendue (seul un 404 `favicon.ico` préexistant, sans rapport)

## Dev Notes

- **PPT = Plan Pluriannuel de Travaux, pas PowerPoint** — voir Task 0. C'est le piège le plus probable pour un agent qui ne lirait que le titre de l'epic ("Génération d'une base de PPT").
- **Sans estimation de coût** est une contrainte PRD explicite (§4.5) — ne jamais ajouter de colonne prix.
- **Format CSV, décision prise pendant la création de cette story** (le PRD marque le format comme `[ASSUMPTION]`, non tranché) — universel, zéro dépendance nouvelle. Si un format différent (Excel natif, PDF) s'avère nécessaire plus tard, ce sera une story/décision séparée, pas une révision silencieuse de celle-ci.
- **Route Handler, pas Server Action** — premier du genre dans ce projet (en dehors du passthrough Better Auth). Ne pas essayer de forcer ce besoin dans `src/lib/actions.ts` : un téléchargement de fichier avec `Content-Disposition` a besoin d'un contrôle direct sur la réponse HTTP, qu'un Server Action ne donne pas nativement.
- **`requireBuildingAccess` inchangée** (Story 1.5/2.3) — réutilisée telle quelle, aucune nouvelle logique d'autorisation.
- **Réutilise exactement la requête et les colonnes du Registre** (`buildings/[id]/page.tsx`, Story 2.5) — pas de nouveau champ, pas de logique de tri différente.
- **Échappement CSV nécessaire** : `label`/`provider` sont du texte libre non contraint (Story 2.3 a documenté et assumé cette absence de contrainte) — un export naïf sans échappement casserait le fichier dès qu'un utilisateur y aurait mis une virgule.
- **Nom de fichier assaini avec la même translittération que la Story 2.1** (`normalize("NFD")` + diacritiques supprimés + liste blanche) — un nom d'Immeuble accentué ne doit pas produire un `Content-Disposition` invalide ou un nom de fichier tronqué.
- **Tests** : toujours aucune infrastructure de test dans le repo — valider par `typecheck` + `build` + test manuel réel (téléchargement + inspection du fichier), comme toutes les Stories précédentes.
- **Ce que cette story NE fait PAS** : aucun fichier `.pptx`/`.xlsx`/`.pdf`, aucune estimation de coût, aucune nouvelle logique d'autorisation, aucune modification du Registre au-delà de l'ajout du lien.
- **`gardien-site/`** (répertoire racine, dépôt git distinct) n'a aucun rapport avec cette story.

### Project Structure Notes

- Fichier **nouveau** : `src/app/buildings/[id]/ppt-export/route.ts` (Route Handler `GET`).
- Fichier **modifié** : `src/app/buildings/[id]/page.tsx` (lien "Générer la base de PPT" ajouté).
- Aucune migration Drizzle, aucune nouvelle dépendance.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Epic 3: Pilotage proactif / Story 3.2]
- [Source: _bmad-output/planning-artifacts/prds/prd-gardien-app-2026-07-23/prd.md §4.5 FR-11 — "PPT" = Plan Pluriannuel de Travaux, sans estimation de coût, format non tranché]
- [Source: _bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md#Capability → Architecture Map (FR-11, AD-1, AD-6)]
- [Source: _bmad-output/implementation-artifacts/2-1-depot-documents-immeuble.md — pattern de translittération de nom de fichier à réutiliser]
- [Source: src/app/buildings/[id]/page.tsx, src/lib/access.ts, src/app/api/auth/[...all]/route.ts, src/db/schema.ts — état actuel du code]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 5 (bmad-dev-story)

### Debug Log References

- Piège d'encodage déjà rencontré Story 2.1 : taper l'intervalle Unicode `̀-ͯ` produit parfois des caractères combinants littéraux dans le fichier écrit plutôt que la séquence d'échappement texte. Vérifié directement au niveau des octets (`python3` lecture binaire) avant de continuer, corrigé de la même façon qu'en Story 2.1. Même vérification appliquée au caractère BOM (`﻿`), qui a fini par être remplacé par la séquence d'échappement explicite plutôt qu'un caractère invisible en dur dans la source, pour la lisibilité/maintenabilité du fichier.

### Completion Notes List

- `src/app/buildings/[id]/ppt-export/route.ts` (nouveau) : premier Route Handler propre au projet (le seul autre, `api/auth/[...all]`, est un passthrough Better Auth). `GET` : `requireBuildingAccess` en premier (redirige vers `/` si refusé), recharge l'Immeuble + les Obligations `approved` triées par échéance (requête identique au Registre), construit un CSV avec BOM UTF-8 et échappement des champs texte libre, `Content-Disposition` avec nom de fichier translittéré (même pattern que Story 2.1).
- `src/app/buildings/[id]/page.tsx` : lien "Générer la base de PPT" ajouté à côté d'"Envoyer un contrat", style bouton secondaire (bordure, pas de fond plein) pour le distinguer visuellement de l'action principale.
- Aucune nouvelle dépendance installée (pas de bibliothèque CSV/Excel/PDF) — CSV construit comme une simple chaîne de caractères.
- `npm run typecheck` et `npm run build` passent sans erreur ; la nouvelle route apparaît dans la sortie de build.
- **Vérification end-to-end réelle par navigateur (Playwright) contre Supabase** : téléchargement déclenché sur l'Immeuble `Test Brownfield` (id=1) → `200`, `Content-Type: text/csv; charset=utf-8`, `Content-Disposition` avec nom translittéré correct. Contenu inspecté directement (fetch + lecture du corps) : exactement les 2 Obligations `approved` de l'Immeuble, triées par échéance croissante, aucune Obligation `pending_review`/`rejected`, aucune colonne de coût. BOM UTF-8 confirmé aux 3 premiers octets de la réponse. Fonction d'échappement CSV vérifiée isolément (virgule/guillemet/saut de ligne correctement gérés). `admin2@cabinet-test.fr` (Cabinet 2) → accès refusé confirmé par deux méthodes (`fetch` avec `redirect: "manual"` renvoyant `opaqueredirect`, puis navigation directe confirmant visuellement la redirection vers `/`). Aucune erreur console/serveur inattendue.
- Toujours aucune infrastructure de test dans le repo — validé par `typecheck` + `build` + test manuel réel + vérification isolée de la fonction d'échappement, comme toutes les Stories précédentes.
- **Ce que cette story ne fait délibérément pas** : aucun fichier `.pptx`/`.xlsx`/`.pdf`, aucune estimation de coût, aucune nouvelle logique d'autorisation (réutilise `requireBuildingAccess` telle quelle).

**Post-review (patches appliqués après `code-review`) :**

- **Injection de formule CSV neutralisée** : tout champ commençant par `=`, `+`, `-` ou `@` est préfixé d'un `'` avant l'échappement des guillemets/séparateurs — empêche l'exécution d'une formule à l'ouverture dans Excel/Sheets.
- **Délimiteur passé à `;`** (au lieu de `,`) — cohérent avec Excel en locale française, l'audience réellement ciblée par un export PPT réglementaire français ; `csvEscape` échappe désormais aussi `;` et un `\r` isolé.
- **Filtre "à venir" ajouté** : `gte(obligations.nextDueDate, today)` dans la requête, même convention que `send-weekly-digest.ts` (Story 3.1) — une Obligation approuvée dont l'échéance est déjà passée n'apparaît plus indéfiniment dans l'export.
- **Garde `if (!building)` retirée** (code mort — `requireBuildingAccess` garantit déjà l'existence de l'Immeuble) ; la requête elle-même reste (nécessaire pour `building.name`).
- **Nom de fichier préfixé par `buildingId`** (`ppt-<id>-<nom-assaini>.csv`) — élimine à la fois le risque de collision entre deux Immeubles au nom proche après translittération et le cas d'un nom dégénéré (`ppt-.csv`).
- **Logique de translittération factorisée** dans `src/lib/filename.ts` (nouveau, `sanitizeFilename`), désormais partagée entre `src/lib/actions.ts` (upload, Story 2.1) et cette route — élimine le risque de divergence future entre les deux copies.
- **`Cache-Control: no-store` ajouté** — la réponse contient des données métier par Immeuble derrière une vérification de session, ne doit pas être mise en cache par un intermédiaire.
- Re-vérifié après patches : `typecheck` + `build` passent. Test navigateur réel : contenu re-téléchargé avec le nouveau délimiteur `;`, `Content-Disposition: attachment; filename="ppt-1-Immeuble_Test_Brownfield.csv"`, `Cache-Control: no-store`, BOM toujours présent aux 3 premiers octets. Fonction d'échappement re-vérifiée isolément avec des payloads d'injection de formule réels (`=HYPERLINK(...)`, `+cmd|...`, `-2+3`, `@SUM(...)`) — tous correctement neutralisés par le préfixe `'`. Accès refusé pour `admin2@cabinet-test.fr` reconfirmé (deux méthodes). Aucune erreur console/serveur inattendue (seul un 404 `favicon.ico` préexistant, sans rapport).
- **Écart assumé** : le filtre "à venir" (`gte(nextDueDate, today)`) n'a pas pu être re-testé avec une Obligation réellement en retard, aucune n'existant dans les données de test actuelles (les deux Obligations `approved` ont des échéances futures) — la même convention exacte est déjà vérifiée en production dans `send-weekly-digest.ts` (Story 3.1), réutilisée ici à l'identique.

### File List

- `src/app/buildings/[id]/ppt-export/route.ts` (nouveau, puis re-modifié post-review — Route Handler d'export CSV : neutralisation d'injection, délimiteur `;`, filtre "à venir", nom de fichier préfixé, `Cache-Control`)
- `src/app/buildings/[id]/page.tsx` (modifié — lien "Générer la base de PPT")
- `src/lib/filename.ts` (nouveau post-review — `sanitizeFilename` partagé)
- `src/lib/actions.ts` (modifié post-review — `uploadContract` utilise désormais `sanitizeFilename`)

### Review Findings

- [x] [Review][Patch] **Injection de formule CSV** — `csvEscape` ne neutralise pas les champs commençant par `=`, `+`, `-` ou `@` ; `label`/`provider` sont du texte libre modifiable (Story 2.3), un contrat malveillant ou une faute de frappe transformée en formule s'exécuterait à l'ouverture dans Excel (l'exact consommateur ciblé par le commentaire du code). Confirmé indépendamment par 2 des 3 couches de revue — le finding le plus important de cette revue. [src/app/buildings/[id]/ppt-export/route.ts]
- [x] [Review][Patch] **Délimiteur CSV inadapté à l'audience réelle** — `,` est utilisé comme séparateur, mais Excel en locale française (l'audience visée pour un export PPT réglementaire français) attend `;` pour un import direct par double-clic (`,` y est le séparateur décimal) ; le fichier s'ouvrirait en une seule colonne non éclatée malgré le BOM UTF-8. Contredit l'objectif "export structuré" de l'AC 1 pour l'audience réellement ciblée. [src/app/buildings/[id]/ppt-export/route.ts]
- [x] [Review][Patch] **Aucune borne de date "à venir"** — l'AC 1 dit littéralement "travaux **à venir**", mais la requête ne filtre que par `status = "approved"`, sans exclure les Obligations dont l'échéance est déjà passée (contrairement à `send-weekly-digest.ts` qui filtre déjà `gte(nextDueDate, today)`). Une Obligation approuvée et jamais traitée resterait indéfiniment dans un export "à venir". [src/app/buildings/[id]/ppt-export/route.ts]
- [x] [Review][Patch] `csvEscape` ne déclenche pas l'échappement sur un `\r` isolé (ne teste que `,`/`"`/`\n`) — la spec (Task 1) demande d'échapper "un saut de ligne", pas spécifiquement `\n`. [src/app/buildings/[id]/ppt-export/route.ts]
- [x] [Review][Patch] Vérification `if (!building)` morte — `requireBuildingAccess` lève déjà si l'Immeuble n'existe pas, donc ce code n'est jamais atteint. La requête elle-même reste nécessaire (pour `building.name`), seule la garde redondante est à retirer. [src/app/buildings/[id]/ppt-export/route.ts]
- [x] [Review][Patch] Risque de collision de nom de fichier entre deux Immeubles dont les noms convergent après translittération (accents/ponctuation différents), et nom dégénéré (`ppt-.csv`) si le nom de l'Immeuble ne contient aucun caractère alphanumérique après nettoyage. Préfixer le nom de fichier avec `buildingId` élimine les deux problèmes d'un coup. [src/app/buildings/[id]/ppt-export/route.ts]
- [x] [Review][Patch] Logique de translittération dupliquée depuis `src/lib/actions.ts` (Story 2.1) plutôt que factorisée dans un helper partagé — risque de divergence future, même classe de problème que le scoping par Cabinet dupliqué de la Story 3.1. [src/app/buildings/[id]/ppt-export/route.ts, src/lib/actions.ts]
- [x] [Review][Patch] Absence de `Cache-Control` sur une réponse contenant des données métier par Immeuble (Obligations, prestataires, échéances) derrière une vérification de session — un intermédiaire (proxy, cache disque du navigateur) pourrait en conserver une copie après la fin de session. Repéré par le Blind Hunter, omis par erreur de ma propre synthèse de triage initiale — corrigé quand même en implémentant les autres patches. [src/app/buildings/[id]/ppt-export/route.ts]
- [x] [Review][Dismiss] "BOM en littéral Unicode brut" et "regex de diacritiques en littéral brut" — fausses alertes dues à une erreur de saisie dans le diff envoyé aux relecteurs pour cette revue, pas dans le code réellement livré : vérifié directement au niveau des octets du fichier sur disque, qui utilise déjà les séquences d'échappement correctes (`﻿`, `̀-ͯ`).
- [x] [Review][Dismiss] Erreurs de `requireBuildingAccess` avalées silencieusement sans log — comportement identique à toutes les pages existantes de l'app (`page.tsx`, `review/page.tsx`, `upload/page.tsx`), pas une régression de ce diff.
- [x] [Review][Dismiss] `Number(id)` jamais validé pour une valeur non numérique — même pattern déjà présent dans toutes les pages dynamiques existantes, pas introduit ni aggravé ici.
- [x] [Review][Dismiss] Absence de test automatisé pour ce premier Route Handler — lacune projet-wide déjà acceptée à chaque story précédente.
- [x] [Review][Dismiss] Libellé du bouton "Générer" suggérant un traitement/retour visuel pour une action instantanée — cohérent avec tous les autres boutons d'action de l'app (Valider, Rejeter, Envoyer), aucun n'a d'indicateur de chargement ; l'AC ne demande aucun retour visuel particulier.
- [x] [Review][Dismiss] Aucune restriction de rôle au-delà de `requireBuildingAccess` (tout Gestionnaire assigné peut exporter) — c'est exactement ce que dit l'AC 1 ("un utilisateur avec accès à un Immeuble"), pas un oubli.
- [x] [Review][Dismiss] Exception non catchée si les requêtes après `requireBuildingAccess` échouent (panne DB) — même lacune déjà différée (`error.tsx`, `deferred-work.md` depuis la Story 2.3), pas nouvelle à ce diff.
- [x] [Review][Dismiss] Aucune limite de longueur sur `label`/`provider` écrits dans le CSV — même lacune déjà écartée en Story 2.3 (champs texte libre non contraints, comportement préexistant).
- [x] [Review][Dismiss] Fan-out non borné / pas de streaming pour un grand nombre d'Obligations — même classe déjà acceptée en Story 3.1 (échelle pilote).
- [x] [Review][Dismiss] Remarque de l'auditeur sur la non-vérifiabilité des affirmations du Dev Agent Record depuis le seul diff — remarque épistémique sur la méthode de revue, pas un défaut de code ; la vérification réelle a bien eu lieu (transcript de session disponible).
