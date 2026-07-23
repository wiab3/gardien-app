---
project_name: 'gardien-app'
user_name: 'William'
date: '2026-07-23'
sections_completed: ['technology_stack', 'language_and_framework_rules', 'testing_quality_workflow', 'critical_rules']
status: 'complete'
rule_count: 20
optimized_for_llm: true
---

# Contexte projet pour les agents IA

_Ce fichier contient les règles et patterns critiques que les agents IA doivent suivre lors de l'implémentation de code dans ce projet. Priorité aux détails non évidents que les agents pourraient autrement manquer._

---

## Stack technique & versions

- Next.js 15.1 (App Router), React 19, TypeScript 5.7 (`strict: true`)
- Drizzle ORM 0.38 + `postgres` 3.4.5 (driver), PostgreSQL — migrations via `drizzle-kit` 0.30 (`db:generate` / `db:migrate`)
- Tailwind CSS 3.4
- Build : `output: "standalone"` (Next.js), server actions avec `bodySizeLimit: "20mb"` (uploads de contrats volumineux)
- Alias de chemin : `@/*` → `./src/*`
- ⚠️ `package.json` déclare `"lint": "next lint"` mais aucune dépendance eslint n'est installée — la commande échouera telle quelle tant que ce n'est pas corrigé

## Règles d'implémentation critiques

### Règles spécifiques au langage & au framework

- **Server actions** : toutes dans `src/lib/actions.ts`, une fonction exportée par action, fichier en `"use server"`. Convention déjà actée dans CLAUDE.md — à respecter strictement (ne pas créer de nouveaux fichiers d'actions ailleurs).
- **Validation des formulaires** : manuelle, pas de lib de schéma (pas de zod) — pattern `String(formData.get("champ") ?? "").trim()` puis `throw new Error("message en français")` si invalide. Les messages d'erreur sont rédigés en français, destinés à l'utilisateur final.
- **Mutations** : `revalidatePath(...)` systématique après écriture DB ; `redirect(...)` seulement pour les actions de création/transition d'étape (ex. `uploadContract` → redirige vers `/review`), pas pour les éditions en place (`updateObligation`, `approveObligation`).
- **Next.js 15 — `params` asynchrone** : dans les pages dynamiques (`[id]`), `params` est une `Promise` et doit être `await`é (`const { id } = await params;`). Piège classique si un agent réutilise un pattern Next.js pré-15.
- **Accès DB** : Drizzle direct depuis les Server Components/actions, aucune couche repository/service. Ne pas introduire cette abstraction sans qu'on le demande explicitement.
- **Schéma Drizzle** : `camelCase` côté TypeScript, `snake_case` côté colonnes SQL explicite (`postal_code`, `next_due_date`...). Les enums texte (`status`, `confidence`) déclarent leurs valeurs possibles inline et un `.default(...)` explicite. Un commentaire au-dessus de la table documente le contrat métier quand le champ a une signification liée à un US (voir `obligations.status`).

### Règles de test, qualité de code & workflow

- **Tests** : aucune infrastructure de test dans le repo (pas de Jest/Vitest, pas de fichier `*.test.ts`). À traiter comme une lacune, pas comme une convention à reproduire.
- **Qualité de code** : pas de `.eslintrc` ni `.prettierrc` commité ; script `lint` cassé (dépendance eslint manquante) ; pas de règle de style au-delà de `tsc --strict`.
- **Git/Workflow** : une seule branche (`main`), pas de CI configurée. Messages de commit courts, impératifs, préfixés (`Fix:`, `Add`) sans Conventional Commits strict.

### Règles critiques à ne pas manquer

- **Invariant métier non négociable** : les extractions à faible confiance (`confidence: "low"`) doivent toujours atterrir en `status: "pending_review"`, jamais auto-approuvées. `extraction.ts` est un stub volontaire (US-002) — un agent qui le complète doit préserver cet invariant, pas le contourner pour simplifier.
- **Build Docker** : `DATABASE_URL` doit recevoir une valeur factice au moment du build (`next build` collecte les données de page) — ne pas corriger cela en supprimant la valeur dummy ou en essayant de se connecter à une vraie DB en phase de build.
- **Upload de fichiers — nom non assaini** : `uploadContract` construit le chemin de stockage avec `path.join(UPLOAD_DIR, \`${Date.now()}-${file.name}\`)` où `file.name` vient directement du client, sans sanitization. Risque de traversée de chemin si un agent touche à cette fonction sans y penser — à corriger plutôt qu'à reproduire ailleurs.
- **`UPLOAD_DIR` non commité** : toujours `mkdir(UPLOAD_DIR, { recursive: true })` avant écriture ; ne jamais supposer que le dossier existe.
- **`gardien-site/` est un dépôt git distinct** (a son propre `.git/`) à la racine du repo — ce n'est pas du code de l'app `gardien-app`. Ne jamais le modifier en pensant agir sur l'app principale, ne jamais le committer dans `gardien-app`.

---

## Consignes d'usage

**Pour les agents IA :**

- Lire ce fichier avant d'implémenter du code
- Suivre toutes les règles telles que documentées
- En cas de doute, préférer l'option la plus restrictive
- Mettre à jour ce fichier si de nouveaux patterns émergent

**Pour les humains :**

- Garder ce fichier lean, centré sur les besoins des agents
- Mettre à jour quand la stack technique change
- Revoir périodiquement pour retirer les règles devenues évidentes

Dernière mise à jour : 2026-07-23
