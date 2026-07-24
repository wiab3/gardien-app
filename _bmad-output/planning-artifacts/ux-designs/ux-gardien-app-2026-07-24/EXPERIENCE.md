---
name: 'Gardien'
status: final
created: '2026-07-24'
updated: '2026-07-24'
sources:
  - '_bmad-output/planning-artifacts/prds/prd-gardien-app-2026-07-23/prd.md'
  - '_bmad-output/planning-artifacts/prds/prd-gardien-app-2026-07-23/addendum.md'
  - '_bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md'
  - '_bmad-output/planning-artifacts/epics.md'
---

# Gardien — Experience Spine

## Foundation

Web responsive uniquement — pas d'application native. `[ASSUMPTION]` Le produit fonctionne sur mobile en lecture/consultation simple (voir UJ-2), mais la surface principale reste desktop/laptop : un gestionnaire dépose des documents et valide des extractions depuis son poste, rarement depuis un téléphone. shadcn/ui sur Next.js + Tailwind (voir `DESIGN.md`, qui est la référence d'identité visuelle ; cette spine gouverne le comportement). Multi-tenant par Cabinet (AD-6) : un Compte a un Rôle (Gestionnaire ou Administrateur) qui scope les Immeubles visibles.

## Information Architecture

| Surface | Atteint depuis | Objet |
| --- | --- | --- |
| Connexion | `/` (non connecté) | Email + mot de passe (FR-6) |
| Portefeuille | Après connexion | Liste des Immeubles accessibles au Compte connecté (FR-8) |
| Fiche Immeuble | Portefeuille | Hub d'un Immeuble : Registre (par défaut), dépôt, interrogation — voir note ci-dessous |
| Validation des extractions | Fiche Immeuble, ou notification | Obligations « à valider » à corriger/approuver/rejeter (FR-3/4/5) |
| Administration | Menu (Administrateur uniquement) | Comptes Gestionnaire, assignations aux Immeubles (Epic 1) |

`[NOTE FOR UX]` La Fiche Immeuble est volontairement un hub à onglets/sections plutôt que des pages séparées pour Registre / Dépôt / Interrogation — le PRD pose la simplicité comme exigence non négociable, et chaque page supplémentaire est une profondeur de navigation en plus pour un gestionnaire déjà débordé. Registre visible par défaut ; « Déposer un document » et « Interroger les contrats » sont des sections de la même page (onglets ou accordéon selon ce que rendra le mock).

Pas de menu latéral façon Drift — le Portefeuille est le point d'entrée unique, pas une nav globale à parcourir. Modal simple pour les actions courtes (correction d'une Obligation) ; jamais de pile de modals.

→ Composition reference : `mockups/fiche-immeuble.html` (Registre + dépôt, état canonique et document « en cours d'analyse »), `mockups/interrogation.html` (réponse trouvée et aucune information trouvée). Spine gagne en cas de conflit.

## Voice and Tone

Microcopy en français. Ton direct, rassurant, jamais infantilisant — le sujet (obligations réglementaires, responsabilité juridique) est sérieux, l'outil ne doit pas l'alourdir.

| Do | Don't |
| --- | --- |
| « 3 obligations à valider » | « Vous avez 3 nouvelles notifications passionnantes ! » |
| « Aucune information trouvée dans les contrats de cet immeuble. » | Inventer une réponse plausible pour ne pas décevoir |
| « Obligation approuvée. » | « Bravo, obligation validée avec succès ! ✅ » |
| « Rien à signaler cette semaine. » | Envoyer un email vide ou silencieux sans explication |
| Même registre pour le Gestionnaire et l'Administrateur | Ton différent selon le Rôle |

## Component Patterns

Comportemental. Les specs visuelles vivent dans `DESIGN.md.Components`.

| Composant | Usage | Règles comportementales |
| --- | --- | --- |
| File drop zone | Fiche Immeuble (dépôt) | Glisser-déposer ou clic pour sélectionner. Après dépôt : état « en cours d'extraction » immédiat (le job est asynchrone, AD-3) — jamais de blocage de l'écran en attendant. |
| Ligne d'Obligation « à valider » | Validation des extractions | Badge Confiance basse visible. Clic ouvre l'édition inline (libellé, périodicité, échéance, prestataire). Deux actions : Approuver (`button-primary`), Rejeter (`button-destructive`) — jamais de suppression silencieuse. |
| Ligne du Registre | Fiche Immeuble (Registre) | Lecture seule, triée par échéance croissante. Pas d'édition depuis le Registre — on ne modifie que via Validation. |
| Panneau Interrogation des contrats | Fiche Immeuble | Un champ de question, un bouton, une `qa-answer-card` en réponse citant le Contrat source. Pas un fil de chat multi-tours — chaque question est une nouvelle recherche indépendante (le PRD décrit une question ponctuelle, pas une conversation). |
| Sélecteur d'Immeuble assignés (Administrateur) | Administration | Multi-sélection des Immeubles à assigner à un Compte Gestionnaire (FR-7). |
| Bouton « Exporter la base de PPT » | Fiche Immeuble, section Registre | Déclenche le téléchargement de l'export structuré (FR-11) — action ponctuelle, pas de configuration préalable, cohérent avec la simplicité voulue par le PRD. Style `button-secondary` (ni approbation, ni suppression). |

## State Patterns

| État | Surface | Traitement |
| --- | --- | --- |
| Chargement initial | Portefeuille, Fiche Immeuble | `Skeleton` shadcn (lignes/cartes) le temps du premier rendu serveur — cohérent avec le rendu dynamique déjà en place (`export const dynamic = "force-dynamic"`). |
| Portefeuille vide | Portefeuille | `heading`: « Aucun immeuble pour le moment. » — pas d'action de création pour un Gestionnaire (créée par provisionnement, hors self-service). |
| Identifiants invalides | Connexion | Message inline sous le formulaire : « Email ou mot de passe incorrect. » — jamais de précision sur lequel des deux est faux (FR-6). |
| Connexion en cours | Connexion | Bouton en état désactivé/chargement le temps de la vérification Better Auth. |
| Dépôt refusé | File drop zone | Fichier trop volumineux, format non supporté, ou erreur de stockage → message inline sous la zone de dépôt, le fichier n'est pas ajouté à la liste. Le gestionnaire peut réessayer immédiatement. |
| Extraction en cours | Fiche Immeuble | Badge « En cours d'analyse » sur le Contrat déposé tant que le job pg-boss n'a pas produit d'Obligation. Pas de spinner bloquant — le gestionnaire peut continuer à naviguer. |
| Aucune Obligation trouvée | Fiche Immeuble | Le Contrat reste listé, sans Obligation associée, sans erreur — cf. Question ouverte PRD §8.6 (pas de création manuelle en V1). |
| File de validation vide | Validation des extractions | `muted`: « Rien à valider pour le moment. » — distinct du Registre vide : ici tout est déjà traité, pas encore rien de créé. |
| Registre vide | Fiche Immeuble | `muted`: « Aucune obligation approuvée pour cet immeuble. » |
| Aucune réponse trouvée (Interrogation) | Panneau Interrogation | `qa-answer-card` affiche explicitement « Aucune information trouvée dans les contrats de cet immeuble. » — jamais une réponse inventée (NFR-2). |
| Accès refusé | Toute surface scopée à un Immeuble | Redirection silencieuse vers le Portefeuille plutôt qu'un écran « 403 » — un Gestionnaire non assigné ne doit pas savoir qu'un Immeuble existe. |
| Aucun Compte Gestionnaire | Administration | `muted`: « Aucun Gestionnaire pour le moment. » sous le bouton de création. |
| Création de Compte refusée | Administration | Email déjà utilisé ou champs invalides → message inline dans le formulaire, rien n'est créé. |
| Digest hebdomadaire sans rien à signaler | Email (hors app) | Aucun email envoyé (Story 3.1) — pas d'état à afficher, juste une absence. |

## Interaction Primitives

Clic/tap uniquement — pas de raccourcis clavier dédiés, l'audience (gestionnaires de copropriété) n'est pas une audience power-user clavier-first comme des développeurs. Formulaires classiques, boutons explicites, pas de geste caché.

**Interdit partout :** scroll infini (pagination simple si besoin), actions destructives sans confirmation visible (le bouton `button-destructive` porte son intention dans sa couleur, pas besoin d'un dialogue « êtes-vous sûr » supplémentaire — cohérent avec la simplicité voulue), affordances au survol uniquement sur mobile (tap doit tout révéler).

## Accessibility Floor

Comportemental. Le contraste visuel vit dans `DESIGN.md` (palette vérifiée AA sur `background`/`surface`).

- WCAG 2.2 AA sur toute la surface web responsive.
- Aucune information portée par la couleur seule — chaque badge de statut (Confiance, Approuvée, Rejetée) porte un texte, pas juste une pastille colorée.
- Ordre de tabulation = ordre de lecture sur chaque écran. `Esc` ferme toujours le dialogue ouvert.
- Formulaires : chaque champ a un label visible (pas de placeholder-comme-label).
- Panneau Interrogation : la réponse s'annonce via `aria-live` pour les utilisateurs de lecteur d'écran, puisqu'elle apparaît sans rechargement de page.

## Responsive & Platform

| Breakpoint | Comportement |
| --- | --- |
| `≥ lg` (1024px+) | Fiche Immeuble en deux colonnes : Registre + panneau Interrogation côte à côte. |
| `md` (768–1023px) | Colonnes empilées, sections toujours accessibles par ancre/onglet. |
| `< md` (`sm`) | Lecture et consultation (Registre, réponse à une question) pleinement utilisables ; le dépôt de documents reste possible mais optimisé desktop en priorité (`[ASSUMPTION]`). |

## Inspiration & Anti-patterns

- **Inspiré d'alan.com :** fond chaleureux plutôt que blanc froid, arrondi modéré, respiration généreuse, ton direct et rassurant sur un sujet sérieux (assurance santé chez Alan, conformité réglementaire chez Gardien).
- **Rejeté — fil de chat pour l'Interrogation des contrats :** le PRD décrit une question ponctuelle avec citation de source, pas une conversation multi-tours. Un fil de chat suggérerait une capacité de suivi/mémoire que le produit n'a pas (chaque question repart de zéro, bornée à un Immeuble).
- **Rejeté — dialogue de confirmation sur chaque action destructive :** cohérent avec l'exigence de simplicité du PRD ; le bouton destructif porte déjà l'intention dans sa couleur et son libellé.
- **Rejeté — notification push/temps réel pour la fin d'extraction :** le digest hebdomadaire (FR-10) et la consultation à la demande suffisent au V1 ; pas de WebSocket à construire pour un signal qui peut attendre la prochaine visite.

## Key Flows

### UJ-1. Marc dépose un contrat et Gardien en extrait l'obligation.

*Nom mirroré du PRD §2.2.*

1. Marc, gestionnaire, ouvre la Fiche Immeuble concernée, section Dépôt.
2. Il glisse le PDF reçu par email sur la `file-drop-zone`.
3. Le Contrat apparaît immédiatement dans la liste avec le badge « En cours d'analyse » — Marc peut fermer l'onglet, le job continue en tâche de fond (AD-3).
4. **Climax :** à sa prochaine visite (ou via le digest), une Obligation « Visite obligatoire ascenseur » apparaît avec le badge Confiance basse « à valider ».
5. Marc ouvre la ligne, vérifie/corrige l'échéance, clique Approuver (`button-primary`, `tampon`) — elle rejoint le Registre.
6. **Cas limite :** scan illisible → le Contrat reste listé sans Obligation, sans état d'erreur alarmant (juste rien de plus à faire ici).

### UJ-2. Léa répond en direct à un copropriétaire au téléphone.

*Nom mirroré du PRD §2.2.*

1. Léa, gestionnaire, est en appel — copropriétaire inquiet pour un ascenseur en panne.
2. Elle ouvre la Fiche Immeuble sur son téléphone (lecture/consultation, cf. Responsive), section Interrogation.
3. Elle tape « quel est le délai d'intervention prévu pour un ascenseur en panne ? » et lance la recherche.
4. **Climax :** en quelques secondes, une `qa-answer-card` affiche « Intervention sous 4h ouvrées » avec la citation du Contrat source — Léa lit la réponse au copropriétaire sans le mettre en attente.
5. **Cas limite :** aucune information trouvée → la carte le dit explicitement ; Léa prévient qu'elle rappellera après vérification manuelle.

### Flow 3 — Un Administrateur intègre un nouveau Gestionnaire dans son équipe

1. L'Administrateur ouvre Administration → Comptes.
2. Il crée un Compte Gestionnaire (email, mot de passe initial) — Story 1.3.
3. Il ouvre le sélecteur d'Immeubles assignés et coche les 2 immeubles que le nouveau Gestionnaire va suivre — Story 1.4.
4. **Climax :** dès sa première connexion, le Gestionnaire voit un Portefeuille contenant exactement ces 2 immeubles — rien de plus, rien de moins, sans qu'il ait eu à demander un accès.
5. **Cas limite :** l'Administrateur retire un Immeuble plus tard → il disparaît du Portefeuille du Gestionnaire à sa prochaine consultation, sans notification alarmante (juste une absence, cohérent avec le pattern « accès refusé = redirection silencieuse »).
