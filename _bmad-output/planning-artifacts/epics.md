---
stepsCompleted: ['step-01-validate-prerequisites', 'step-02-design-epics', 'step-03-create-stories']
inputDocuments: ['_bmad-output/planning-artifacts/prds/prd-gardien-app-2026-07-23/prd.md', '_bmad-output/planning-artifacts/prds/prd-gardien-app-2026-07-23/addendum.md', '_bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md']
---

# Gardien - Epic Breakdown

## Overview

Ce document décompose les exigences du PRD et de l'architecture de Gardien en epics et stories implémentables.

## Requirements Inventory

### Functional Requirements

FR1: Le gestionnaire peut déposer un fichier (PDF, scan, Excel) pour un Immeuble existant ; le dépôt déclenche automatiquement l'extraction.
FR2: Le système extrait automatiquement les Obligations (libellé, périodicité, prochaine échéance, prestataire) d'un Contrat déposé, chacune avec un niveau de Confiance ; une Confiance basse impose le statut « à valider », jamais auto-approuvée.
FR3: Le gestionnaire peut modifier libellé, périodicité, échéance et prestataire d'une Obligation avant approbation.
FR4: Le gestionnaire peut approuver une Obligation « à valider » — elle rejoint alors le Registre.
FR5: Le gestionnaire peut rejeter une Obligation incorrecte — elle n'apparaît jamais dans le Registre.
FR6: Un utilisateur se connecte avec son Compte (email + mot de passe) pour accéder à Gardien.
FR7: Un Administrateur peut assigner un ou plusieurs Immeubles à un Compte Gestionnaire.
FR8: Un Gestionnaire ne voit que les Immeubles qui lui sont assignés ; un Administrateur voit tous les Immeubles du Cabinet.
FR9: Un utilisateur peut consulter le Registre d'un Immeuble auquel il a accès — Obligations approuvées, triées par échéance croissante.
FR10: Chaque Compte reçoit un email hebdomadaire (lundi matin) récapitulant les Obligations à échéance proche sur les Immeubles auxquels il a accès.
FR11: Un utilisateur peut générer, pour un Immeuble, un export structuré des Obligations à horizon pluriannuel servant de base au PPT réglementaire.
FR12: Un utilisateur peut poser une question en langage naturel sur un Immeuble et recevoir une réponse extraite d'un Contrat de cet Immeuble, avec citation de la source ; si aucune information n'est trouvée, le système le dit explicitement.

### NonFunctional Requirements

NFR1: Confidentialité/RGPD — hébergement France, cadrage contractuel avec le Cabinet avant tout partage de contrats.
NFR2: Fiabilité — une Obligation à Confiance basse ne devient jamais Approuvée automatiquement ; l'Interrogation des contrats ne doit jamais inventer une réponse en l'absence d'information.
NFR3: Sécurité du dépôt de fichiers — le nom de fichier déposé doit être traité comme non fiable (assainissement requis).

### Additional Requirements

- Paradigme existant à respecter (AD-1, brownfield ratifié) : Server Actions pour toute mutation, accès Drizzle direct, pas de couche service/repository.
- Authentification via Better Auth (^1.6, AD-2) — email + mot de passe uniquement, adapter Drizzle natif.
- Tout travail asynchrone (extraction FR2, digest FR10) passe par un worker pg-boss unique (^12.26, AD-3) — jamais exécuté en ligne dans un Server Action.
- Interrogation des contrats (FR12) par contexte complet (AD-4) — pas de pgvector/RAG en V1.
- Déploiement : même image Docker que le web, second conteneur avec point d'entrée worker dédié (AD-5).
- Contrôle d'accès par Rôle centralisé dans un helper unique `requireBuildingAccess(compte, buildingId)` (AD-6), appelé depuis tout Server Action ou Server Component lisant/écrivant un Immeuble.
- Le texte extrait/OCRisé d'un Contrat est persisté en base par le job d'extraction, jamais recalculé à la volée par l'interrogation des contrats (AD-7) — nécessite un nouveau champ sur `contracts`.
- Migration schéma requise : `obligations.status` doit accepter une valeur de rejet (FR5, actuellement seulement `pending_review`/`approved`).
- Nouvelle table d'assignation Compte ↔ Immeuble requise pour FR7 (ne concerne que le Rôle Gestionnaire).
- Pas de starter/template greenfield — projet brownfield existant (Next.js 15.5.21, React 19.2.8, TypeScript 5.9.3, Drizzle ORM 0.38.4/drizzle-kit 0.30.6, driver `postgres` 3.4.9).
- Fournisseur LLM/OCR (extraction + interrogation) et fournisseur d'envoi d'email : non tranchés dans l'architecture (Deferred) — à décider en story/spike.

### UX Design Requirements

Aucun document UX — `bmad-ux` n'a pas été exécuté pour ce projet.

### FR Coverage Map

FR1: Epic 2 - Dépôt de documents pour un Immeuble
FR2: Epic 2 - Extraction automatique des Obligations
FR3: Epic 2 - Correction d'une Obligation extraite
FR4: Epic 2 - Approbation d'une Obligation
FR5: Epic 2 - Rejet d'une Obligation
FR6: Epic 1 - Connexion à un Compte
FR7: Epic 1 - Assignation d'un Gestionnaire à des Immeubles
FR8: Epic 1 - Accès scopé par Rôle
FR9: Epic 2 - Consultation du Registre
FR10: Epic 3 - Digest hebdomadaire par email
FR11: Epic 3 - Génération d'une base de PPT
FR12: Epic 4 - Interrogation des contrats en langage naturel

## Epic List

### Epic 1: Comptes & accès
Les dirigeants et gestionnaires du cabinet peuvent se connecter à Gardien, et chaque gestionnaire ne voit que les immeubles qui lui sont confiés.
**FRs covered:** FR6, FR7, FR8

### Epic 2: Suivi des obligations
Un gestionnaire dépose un document, Gardien en extrait automatiquement les obligations, il les valide (corrige/approuve/rejette), et consulte le registre à jour de son immeuble.
**FRs covered:** FR1, FR2, FR3, FR4, FR5, FR9

### Epic 3: Pilotage proactif
Un utilisateur reçoit un digest hebdomadaire de ce qui approche, et peut générer une base de PPT pour un immeuble.
**FRs covered:** FR10, FR11

### Epic 4: Interrogation des contrats
Un gestionnaire pose une question en langage naturel sur un immeuble et reçoit une réponse sourcée.
**FRs covered:** FR12

## Epic 1: Comptes & accès

Les dirigeants et gestionnaires du cabinet peuvent se connecter à Gardien, et chaque gestionnaire ne voit que les immeubles qui lui sont confiés.

### Story 1.1: Provisionnement d'un Cabinet et de son premier Compte Administrateur

En tant qu'opérateur (William),
Je veux provisionner un nouveau Cabinet avec son premier Compte Administrateur,
Afin qu'un cabinet pilote puisse commencer à utiliser Gardien.

**Acceptance Criteria:**

**Given** aucun Cabinet n'existe pour un nouveau client pilote
**When** j'exécute le provisionnement (nom du cabinet, email/mot de passe admin)
**Then** un Cabinet est créé avec un Compte Administrateur rattaché, capable de se connecter

**Given** des Immeubles existent déjà en base (données brownfield) et qu'aucun Cabinet n'a encore été provisionné
**When** le tout premier provisionnement s'exécute
**Then** chaque Immeuble existant est rattaché à ce premier Cabinet — aucun Immeuble orphelin
**And** ce rattachement est un backfill ponctuel : les provisionnements suivants (2e cabinet pilote, etc.) ne touchent jamais les Immeubles déjà rattachés à un autre Cabinet
**And** pas d'interface publique — provisionnement interne uniquement

### Story 1.2: Connexion à un Compte (FR6)

En tant qu'utilisateur du Cabinet (Administrateur ou Gestionnaire),
Je veux me connecter avec mon email et mon mot de passe,
Afin d'accéder à Gardien.

**Acceptance Criteria:**

**Given** un Compte existant avec des identifiants valides
**When** je me connecte
**Then** j'accède à Gardien avec une session active

**Given** un mot de passe incorrect
**When** je tente de me connecter
**Then** l'accès est refusé sans révéler si l'email existe
**And** la session s'appuie sur Better Auth (AD-2)

### Story 1.3: Création d'un Compte Gestionnaire

En tant qu'Administrateur,
Je veux créer un Compte Gestionnaire pour un membre de mon équipe,
Afin qu'il accède à Gardien sous sa propre identité.

**Acceptance Criteria:**

**Given** je suis connecté en tant qu'Administrateur
**When** je crée un Compte Gestionnaire
**Then** il est rattaché à mon Cabinet avec le Rôle Gestionnaire

**Given** je ne suis pas Administrateur
**When** je tente de créer un Compte
**Then** l'action est refusée

### Story 1.4: Assignation d'un Gestionnaire à des Immeubles (FR7)

En tant qu'Administrateur,
Je veux assigner un ou plusieurs Immeubles à un Compte Gestionnaire,
Afin qu'il ne gère que son portefeuille.

**Acceptance Criteria:**

**Given** un Compte Gestionnaire et des Immeubles de mon Cabinet
**When** j'assigne un ou plusieurs Immeubles
**Then** l'assignation est enregistrée

**Given** une assignation existante
**When** je retire un Immeuble
**Then** l'accès disparaît
**And** seul un Administrateur peut assigner/désassigner

### Story 1.5: Accès scopé par Rôle (FR8, AD-6)

En tant que Gestionnaire,
Je ne vois que mes Immeubles assignés ; en tant qu'Administrateur, je vois tous les Immeubles du Cabinet,
Afin que chacun n'accède qu'à son périmètre.

**Acceptance Criteria:**

**Given** un Gestionnaire assigné à 2 Immeubles sur 5
**When** il consulte la liste
**Then** il ne voit que ses 2 Immeubles

**Given** un Administrateur
**When** il consulte la liste
**Then** il voit les 5 Immeubles du Cabinet

**Given** un Gestionnaire non assigné à un Immeuble
**When** il tente d'accéder directement à son URL
**Then** l'accès est refusé
**And** la vérification passe systématiquement par `requireBuildingAccess` (AD-6)

## Epic 2: Suivi des obligations

Un gestionnaire dépose un document, Gardien en extrait automatiquement les obligations, il les valide, et consulte le registre à jour de son immeuble.

### Story 2.1: Dépôt de documents pour un Immeuble (FR1)

En tant que Gestionnaire,
Je veux déposer un document pour un Immeuble,
Afin que Gardien puisse en extraire les obligations.

**Acceptance Criteria:**

**Given** j'ai accès à un Immeuble
**When** je dépose un fichier (PDF, scan, Excel)
**Then** il est stocké et associé à l'Immeuble

**Given** un dépôt réussi
**When** le fichier est enregistré
**Then** un job d'extraction est enfilé (AD-3) — pas d'extraction en ligne dans la requête

**Given** un utilisateur sans accès à l'Immeuble
**When** il tente de déposer un fichier
**Then** l'action est refusée (AD-6)

### Story 2.2: Extraction automatique et persistance du texte (FR2, AD-7)

En tant que Gestionnaire,
Je veux que Gardien lise automatiquement un document déposé et en extraie les Obligations,
Afin de ne pas avoir à le faire moi-même.

**Acceptance Criteria:**

**Given** un job d'extraction enfilé
**When** le worker le traite
**Then** le texte extrait/OCRisé du Contrat est persisté en base (AD-7)

**Given** le texte extrait
**When** des Obligations sont identifiées
**Then** chacune est créée avec libellé, périodicité, échéance, prestataire, et une Confiance (haute si tous les champs sont explicites et non ambigus, basse sinon)

**Given** une Obligation à Confiance basse
**When** elle est créée
**Then** son statut est « à valider » — jamais auto-approuvée

**Given** aucune Obligation identifiable (scan illisible)
**When** le job se termine
**Then** le Contrat reste déposé sans Obligation créée, sans erreur bloquante

### Story 2.3: Correction d'une Obligation extraite (FR3)

En tant que Gestionnaire,
Je veux corriger le libellé, la périodicité, l'échéance ou le prestataire d'une Obligation,
Afin de rattraper les erreurs d'extraction avant approbation.

**Acceptance Criteria:**

**Given** une Obligation « à valider » sur un Immeuble auquel j'ai accès
**When** je modifie ses champs
**Then** les modifications sont enregistrées

**Given** un utilisateur sans accès
**When** il tente de modifier
**Then** l'action est refusée

### Story 2.4: Approbation et rejet d'une Obligation (FR4, FR5)

En tant que Gestionnaire,
Je veux approuver ou rejeter une Obligation extraite,
Afin que seules les obligations correctes rejoignent le Registre.

**Acceptance Criteria:**

**Given** une Obligation « à valider »
**When** je l'approuve
**Then** son statut passe à « approuvée » et elle apparaît dans le Registre

**Given** une Obligation incorrecte
**When** je la rejette
**Then** elle n'apparaît jamais dans le Registre (nécessite la migration ajoutant un statut de rejet)

**Given** un utilisateur sans accès
**When** il tente d'approuver/rejeter
**Then** l'action est refusée

### Story 2.5: Consultation du Registre (FR9)

En tant qu'utilisateur avec accès à un Immeuble,
Je veux consulter son Registre,
Afin d'avoir une vue claire de ce qui est suivi.

**Acceptance Criteria:**

**Given** des Obligations approuvées sur un Immeuble auquel j'ai accès
**When** je consulte le Registre
**Then** je vois la liste triée par échéance croissante

**Given** une Obligation « à valider » ou rejetée
**When** je consulte le Registre
**Then** elle n'y apparaît pas

**Given** un utilisateur sans accès
**When** il tente de consulter
**Then** l'accès est refusé

## Epic 3: Pilotage proactif

Un utilisateur reçoit un digest hebdomadaire de ce qui approche, et peut générer une base de PPT pour un immeuble.

### Story 3.1: Digest hebdomadaire par email (FR10)

En tant qu'utilisateur,
Je veux recevoir un digest hebdomadaire des obligations à échéance proche sur mes immeubles accessibles,
Afin de ne rien manquer sans avoir à me connecter.

**Acceptance Criteria:**

**Given** des Obligations approuvées échéant dans les 30 prochains jours sur mes Immeubles accessibles
**When** le job cron du lundi matin s'exécute
**Then** je reçois un email récapitulatif

**Given** je suis Administrateur
**When** le digest est généré
**Then** il couvre tous les Immeubles du Cabinet
**And** un Gestionnaire ne reçoit que ses Immeubles assignés

**Given** aucune Obligation à échéance proche sur mon périmètre
**When** le job s'exécute
**Then** aucun email n'est envoyé

### Story 3.2: Génération d'une base de PPT (FR11)

En tant qu'utilisateur avec accès à un Immeuble,
Je veux générer un export des obligations à venir en base de PPT,
Afin d'avoir un point de départ pour le plan pluriannuel de travaux.

**Acceptance Criteria:**

**Given** des Obligations approuvées sur un Immeuble auquel j'ai accès
**When** je génère la base de PPT
**Then** j'obtiens un export structuré des travaux à venir sur plusieurs années, sans estimation de coût

**Given** un utilisateur sans accès
**When** il tente de générer l'export
**Then** l'action est refusée

## Epic 4: Interrogation des contrats

Un gestionnaire pose une question en langage naturel sur un immeuble et reçoit une réponse sourcée.

### Story 4.1: Question en langage naturel sur les Contrats d'un Immeuble (FR12)

En tant que Gestionnaire,
Je veux poser une question en langage naturel sur un Immeuble et recevoir une réponse sourcée à partir de ses Contrats,
Afin de pouvoir répondre à un copropriétaire en direct.

**Acceptance Criteria:**

**Given** j'ai accès à un Immeuble avec au moins un Contrat dont le texte a été extrait (AD-7)
**When** je pose une question
**Then** je reçois une réponse citant le Contrat source

**Given** aucune information pertinente n'est trouvée dans les Contrats de l'Immeuble
**When** je pose la question
**Then** le système le dit explicitement plutôt que d'inventer une réponse

**Given** un utilisateur sans accès à l'Immeuble
**When** il tente de poser une question
**Then** l'action est refusée (AD-6)

**Given** une question portant sur un autre Immeuble ou Cabinet
**When** elle est posée
**Then** la réponse reste bornée à l'Immeuble consulté (hors périmètre FR-12)
