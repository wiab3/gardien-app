---
baseline_commit: bdd3b8cafac8906b8ae6c0af410ce9b2a97db7bb
---

# Story 1.2: Connexion à un Compte (FR6)

Status: review

## Story

En tant qu'utilisateur du Cabinet (Administrateur ou Gestionnaire),
Je veux me connecter avec mon email et mon mot de passe,
Afin d'accéder à Gardien.

## Acceptance Criteria

1. **Given** un Compte existant avec des identifiants valides, **When** je me connecte, **Then** j'accède à Gardien avec une session active.
2. **Given** un mot de passe incorrect, **When** je tente de me connecter, **Then** l'accès est refusé sans révéler si l'email existe. **And** la session s'appuie sur Better Auth (AD-2).

[Source: _bmad-output/planning-artifacts/epics.md#Story 1.2]

## Tasks / Subtasks

- [x] **Task 1 — Monter Better Auth dans l'app (AC: 1)**
  - [x] Créer `src/app/api/auth/[...all]/route.ts` : `export const { GET, POST } = toNextJsHandler(auth)` (import `toNextJsHandler` depuis `better-auth/next-js`, `auth` depuis `@/lib/auth`)
  - [x] Créer `src/lib/auth-client.ts` : `export const authClient = createAuthClient()` (import depuis `better-auth/react`)
  - [x] Ajouter `BETTER_AUTH_URL=http://localhost:3000` à `.env` et `.env.example` — résout le warning « Base URL is not set » vu pendant la Story 1.1
- [x] **Task 2 — Formulaire de connexion et page d'accueil sensible à la session (AC: 1, 2)**
  - [x] Créer `src/app/login-form.tsx` (Client Component) : champs email + mot de passe, appelle `authClient.signIn.email({ email, password })`, affiche **un message d'erreur unique et générique** en cas d'échec (« Email ou mot de passe incorrect. ») quel que soit le cas réel (mauvais mot de passe OU email inexistant) — voir Dev Notes sur AC 2
  - [x] Modifier `src/app/page.tsx` : lire la session via `auth.api.getSession({ headers: await headers() })` ; si absente, afficher `<LoginForm />` ; si présente, conserver le comportement actuel (liste des immeubles + formulaire de création) inchangé, plus `src/app/logout-button.tsx` (`authClient.signOut()`)
  - [x] Étendre `tailwind.config.ts` avec les tokens `DESIGN.md` manquants utilisés par le formulaire : `background` (`#FAF8F3`), `surface` (`#FFFFFF`), `muted` (`#5B6B82`), `danger` (`#B3261E`) — `encre`/`zinc`/`tampon`/`alerte` existent déjà
  - [x] **Ajout non prévu mais nécessaire** : `BETTER_AUTH_SECRET` — `npm run build` échouait silencieusement en avertissement (`[BetterAuthError] You are using the default secret`) sans ce secret. Généré (`crypto.randomBytes(32)`) et ajouté à `.env` (valeur réelle, gitignored) et `.env.example` (placeholder + commande de génération). Nécessaire dès le build, comme `DATABASE_URL` — à intégrer dans le Dockerfile lors d'une future story de déploiement (non fait ici, hors périmètre)
- [x] **Task 3 — Vérifier la non-régression et le comportement réel**
  - [x] `npm run typecheck` passe
  - [x] `npm run build` passe (DATABASE_URL + BETTER_AUTH_SECRET factices en environnement de test, aucun appel réseau réel au build)
  - [x] Test manuel réel via navigateur (Playwright) contre l'instance Supabase de la Story 1.1 : mauvais mot de passe → « Email ou mot de passe incorrect. » ; email inexistant → **même message identique** (AC 2 confirmée) ; identifiants valides (`admin@cabinet-test.fr`) → session active, portefeuille affiché avec l'Immeuble de test, déconnexion → retour au formulaire de connexion (AC 1 confirmée)

## Dev Notes

- **Paradigme (AD-1)** : `src/app/page.tsx` reste un Server Component qui lit la session côté serveur (`auth.api.getSession`) — pas de fetch client pour ça. `LoginForm` est le seul Client Component introduit (formulaire = interaction, doit être client).
- **Better Auth (AD-2)** : intégration Next.js App Router standard — route catch-all `/api/auth/[...all]`, `authClient` créé avec `createAuthClient()` (aucune option nécessaire, même origine). Vérifié web 2026-07-24.
- **AC 2 — ne jamais afficher le message d'erreur brut de Better Auth.** La documentation officielle ne précise pas si `signIn.email` distingue « mauvais mot de passe » de « email inexistant » dans le message retourné — plutôt que de compter dessus, `LoginForm` doit toujours afficher son propre message générique unique sur tout échec de `signIn.email`, sans jamais relayer `error.message` de Better Auth tel quel. C'est la garantie de l'AC, indépendamment du comportement interne de la lib.
- **`BETTER_AUTH_URL` manquant en Story 1.1** : le script `provision-cabinet.ts` fonctionnait sans (appels serveur directs), mais un vrai flux navigateur (cookies, redirections) en a besoin. Ne pas oublier `.env.example` en plus de `.env` local.
- **Ce que cette story NE fait PAS** : pas de scoping par Rôle/Cabinet sur la liste d'immeubles affichée après connexion — `page.tsx` continue de lister TOUS les immeubles pour n'importe quel Compte connecté. Le filtrage par Rôle/Cabinet est le rôle exclusif de la Story 1.5 (`requireBuildingAccess`, AD-6) ; ne pas l'anticiper ici.
- **`createBuilding` toujours sans `cabinetId`** (gap documenté en Story 1.1, toujours ouvert) — cette story n'y touche pas non plus.
- **Tests** : toujours aucune infrastructure de test dans le repo — valider par `typecheck` + `build` + test manuel réel (voir Task 3), comme en Story 1.1.

### Project Structure Notes

- Fichiers **nouveaux** : `src/app/api/auth/[...all]/route.ts`, `src/lib/auth-client.ts`, `src/app/login-form.tsx`.
- Fichiers **modifiés** : `src/app/page.tsx` (devient session-aware), `tailwind.config.ts` (tokens `DESIGN.md` manquants), `.env` / `.env.example` (`BETTER_AUTH_URL`).
- Fichier **réutilisé sans modification** : `src/lib/auth.ts` (config Better Auth de la Story 1.1, déjà correcte).

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Epic 1: Comptes & accès / Story 1.2]
- [Source: _bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md#AD-1, AD-2, AD-6]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-gardien-app-2026-07-24/EXPERIENCE.md#Information Architecture (Connexion = "/" non connecté), Voice and Tone, State Patterns (Identifiants invalides, Connexion en cours)]
- [Source: _bmad-output/planning-artifacts/ux-designs/ux-gardien-app-2026-07-24/DESIGN.md#Colors]
- [Source: _bmad-output/implementation-artifacts/1-1-provisionnement-cabinet-administrateur.md — config `auth.ts` existante, warning BETTER_AUTH_URL observé, compte de test disponible pour la vérification manuelle]
- [Source: src/app/page.tsx, src/lib/auth.ts, tailwind.config.ts — état actuel du code]
- [Source web, vérifié 2026-07-24 : better-auth.com/docs/integrations/next (route handler, getSession, authClient), better-auth.com/docs/authentication/email-password]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 5 (bmad-dev-story)

### Debug Log References

- `npm run build` échouait en avertissement bloquant-ish (`[BetterAuthError] You are using the default secret`) faute de `BETTER_AUTH_SECRET` — non prévu dans la story initiale. Généré et ajouté à `.env`/`.env.example`. Voir Dev Notes.
- Doc Better Auth ambiguë sur la distinction mot de passe faux / email inexistant dans `signIn.email` — contourné en ne relayant jamais le message d'erreur de la lib, résolu par design plutôt que par recherche supplémentaire.
- Confirmation empirique que `BETTER_AUTH_URL` est bien lu automatiquement depuis l'environnement par le serveur (le warning de la Story 1.1 a disparu une fois la variable posée, sans changement de code dans `auth.ts`).

### Completion Notes List

- Route `/api/auth/[...all]` montée, `authClient` créé, `BETTER_AUTH_URL` posé.
- `LoginForm` (Client Component) : email + mot de passe, message d'erreur générique unique sur tout échec.
- `page.tsx` devenu session-aware : formulaire de connexion si non connecté, comportement inchangé (portefeuille + création d'immeuble) si connecté, plus `LogoutButton`.
- `tailwind.config.ts` étendu avec les tokens `DESIGN.md` manquants (`background`, `surface`, `muted`, `danger`).
- **Ajout non planifié mais nécessaire** : `BETTER_AUTH_SECRET` (sécurité — sans lui, Better Auth utilise un secret par défaut connu de tous, ce qui invaliderait toute garantie de session).
- **Vérification end-to-end réelle par navigateur** (Playwright, pas juste `curl`) : les deux AC confirmées visuellement, y compris la déconnexion (non demandée par une AC explicite mais ajoutée car directement couplée à "session active").
- `npm run typecheck` et `npm run build` passent sans erreur.
- Aucune régression sur le flux existant (portefeuille, création d'immeuble) — confirmé visuellement après connexion, pas seulement par la compilation.
- Toujours pas de scoping par Rôle/Cabinet sur le portefeuille affiché (assumé, réservé à la Story 1.5).

### File List

- `src/app/api/auth/[...all]/route.ts` (nouveau)
- `src/lib/auth-client.ts` (nouveau)
- `src/app/login-form.tsx` (nouveau)
- `src/app/logout-button.tsx` (nouveau)
- `src/app/page.tsx` (modifié — session-aware)
- `tailwind.config.ts` (modifié — tokens `DESIGN.md`)
- `.env` (modifié — `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET` ; gitignored, non commité)
- `.env.example` (modifié — mêmes clés, valeurs placeholder)
