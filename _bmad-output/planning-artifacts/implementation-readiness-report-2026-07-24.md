---
stepsCompleted: ['step-01-document-discovery', 'step-02-prd-analysis', 'step-03-epic-coverage-validation', 'step-04-ux-alignment', 'step-05-epic-quality-review', 'step-06-final-assessment']
documents:
  prd: '_bmad-output/planning-artifacts/prds/prd-gardien-app-2026-07-23/prd.md'
  architecture: '_bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md'
  epics: '_bmad-output/planning-artifacts/epics.md'
  ux: null
---

# Implementation Readiness Assessment Report

**Date:** 2026-07-24
**Project:** Gardien

## PRD Analysis

### Functional Requirements

FR-1: Le gestionnaire peut déposer un fichier (PDF, scan, Excel) pour un Immeuble existant. Le fichier est stocké et associé à l'Immeuble. Le dépôt déclenche automatiquement l'extraction (FR-2), sans action supplémentaire. `[ASSUMPTION]` Formats acceptés : PDF, scans, Excel — Word à confirmer si nécessaire. Out of Scope : import automatique via connexions (V2).

FR-2: Le système extrait les Obligations (libellé, périodicité, prochaine échéance, prestataire) d'un Contrat déposé. Chaque Obligation extraite porte une Confiance (haute/basse). `[ASSUMPTION]` Critère de Confiance : haute si le libellé, la périodicité et la prochaine échéance sont trouvés explicitement et sans ambiguïté dans le texte du Contrat ; basse si un champ requis est absent, illisible, ambigu, ou déduit/estimé plutôt que lu textuellement. Confiance basse → statut « à valider » systématique, jamais auto-approuvée (invariant non négociable).

FR-3: Le gestionnaire peut modifier libellé, périodicité, échéance et prestataire d'une Obligation avant approbation.

FR-4: Le gestionnaire peut approuver une Obligation « à valider » — elle rejoint alors le Registre.

FR-5: Le gestionnaire peut rejeter une Obligation incorrecte — elle n'apparaît jamais dans le Registre.

FR-6: Un utilisateur se connecte avec son Compte pour accéder à Gardien. `[ASSUMPTION]` Authentification par email + mot de passe — le plus simple à construire en V1.

FR-7: Un Administrateur peut assigner un ou plusieurs Immeubles à un Compte Gestionnaire.

FR-8: Un Gestionnaire ne voit que les Immeubles qui lui sont assignés ; un Administrateur voit tous les Immeubles du Cabinet.

FR-9: Un utilisateur peut consulter le Registre d'un Immeuble auquel il a accès — Obligations approuvées, triées par échéance croissante.

FR-10: Chaque Compte reçoit un email hebdomadaire récapitulant les Obligations à échéance proche sur les Immeubles auxquels il a accès (tous pour un Administrateur, assignés pour un Gestionnaire). `[ASSUMPTION]` Fenêtre d'alerte : Obligations échéant dans les 30 prochains jours ; envoi chaque lundi matin.

FR-11: Un utilisateur peut générer, pour un Immeuble, un export structuré des Obligations à horizon pluriannuel servant de point de départ au PPT réglementaire. `[ASSUMPTION]` La « base » est une liste des travaux/Obligations à venir sur plusieurs années, sans estimation de coût.

FR-12: Un utilisateur peut poser une question (ex. « quel est le délai d'intervention prévu pour l'ascenseur en panne ? ») et recevoir une réponse extraite d'un Contrat de l'Immeuble. La réponse cite le Contrat source. `[ASSUMPTION]` Si aucune information pertinente n'est trouvée, le système le dit explicitement plutôt que d'inventer une réponse. Out of Scope : interrogation cross-immeubles ou cross-cabinet.

Total FRs: 12

### Non-Functional Requirements

NFR-1 (Confidentialité/RGPD) : hébergement France, cadrage contractuel avec le Cabinet avant tout partage de contrats — condition de confiance plus que fonctionnalité isolée.

NFR-2 (Fiabilité de l'extraction) : une Obligation à Confiance basse ne devient jamais Approuvée automatiquement ; l'Interrogation des contrats ne doit jamais inventer une réponse en l'absence d'information (FR-12).

NFR-3 (Sécurité du dépôt de fichiers) : le nom de fichier déposé doit être traité comme non fiable (déjà signalé dans `project-context.md` comme faille actuelle à corriger, pas à reproduire).

Total NFRs: 3

### Additional Requirements

- Projet brownfield : le PRD s'appuie sur un repo déjà entamé (US-001 à US-004 côté code), avec une section « État actuel » (§4.0) documentant précisément ce qui est codé, stub, ou inexistant par FR — l'ordre de construction recommandé place FR-2 (extraction réelle) en premier.
- Schéma existant `obligations.status` n'accepte que `pending_review`/`approved` — FR-5 (Rejet) nécessite une migration pour ajouter une valeur de statut.
- Non-objectifs explicites (§5) : pas de remplacement d'ERP, pas de connecteur ERP V1, et V2 différé pour import automatique, relances prestataires, inventaire d'équipements techniques, note « économies ». Outil de prospection commerciale écarté (`[NOTE FOR PM]`, cas d'usage réel mais hors périmètre).
- 6 Questions ouvertes (§8) dont une (méthode d'authentification, mécanisme email+mdp vs magic link) directement liée au périmètre V1, et une nouvelle (création manuelle d'Obligation quand l'extraction ne trouve rien) surfacée par le parcours utilisateur UJ-1 pendant la rédaction du PRD.

### PRD Completeness Assessment

PRD complet et cohérent en première lecture : 12 FR numérotées globalement, Glossaire respecté sans synonyme dérivant, section « État actuel » explicite pour un projet brownfield (rare et précieux — évite le écueil `[la validation trouvera plus loin si les epics en tiennent compte]`), 2 parcours utilisateurs avec cas limites, Index des hypothèses qui fait un aller-retour propre avec les tags inline. Une relecture par grille qualité (`review-rubric.md`) a déjà été appliquée en amont — les points critiques qu'elle a soulevés (absence d'état actuel, critère de Confiance non défini) ont été corrigés avant finalisation.

## Epic Coverage Validation

### Coverage Matrix

| FR | Exigence PRD (résumé) | Couverture Epic | Statut |
| --- | --- | --- | --- |
| FR-1 | Dépôt de documents pour un Immeuble | Epic 2, Story 2.1 | ✓ Couvert |
| FR-2 | Extraction automatique des Obligations | Epic 2, Story 2.2 | ✓ Couvert |
| FR-3 | Correction d'une Obligation extraite | Epic 2, Story 2.3 | ✓ Couvert |
| FR-4 | Approbation d'une Obligation | Epic 2, Story 2.4 | ✓ Couvert |
| FR-5 | Rejet d'une Obligation | Epic 2, Story 2.4 | ✓ Couvert |
| FR-6 | Connexion à un Compte | Epic 1, Story 1.2 | ✓ Couvert |
| FR-7 | Assignation d'un Gestionnaire à des Immeubles | Epic 1, Story 1.4 | ✓ Couvert |
| FR-8 | Accès scopé par Rôle | Epic 1, Story 1.5 | ✓ Couvert |
| FR-9 | Consultation du Registre | Epic 2, Story 2.5 | ✓ Couvert |
| FR-10 | Digest hebdomadaire par email | Epic 3, Story 3.1 | ✓ Couvert |
| FR-11 | Génération d'une base de PPT | Epic 3, Story 3.2 | ✓ Couvert |
| FR-12 | Interrogation des contrats | Epic 4, Story 4.1 | ✓ Couvert |

### Missing Requirements

Aucune. Les 12 FR du PRD sont toutes couvertes.

### Coverage Statistics

- Total PRD FRs: 12
- FRs covered in epics: 12
- Coverage percentage: 100%

**Note traçabilité inverse** : Story 1.1 (Provisionnement d'un Cabinet et de son premier Compte Administrateur) n'est rattachée à aucune FR numérotée — elle couvre un besoin de plomberie nécessaire (créer le premier Compte, rattacher les Immeubles existants à un Cabinet) identifié pendant la création des stories mais absent du PRD. Documenté et assumé à l'époque (choix « pas de self-service » validé par William) ; signalé ici pour traçabilité, pas une lacune.

## UX Alignment Assessment

### UX Document Status

Non trouvé — `bmad-ux` n'a jamais été exécuté pour ce projet.

### Alignment Issues

N/A (rien à aligner en l'absence de document).

### Warnings

⚠️ **UX non documenté alors qu'il est clairement impliqué.** Gardien est une application web multi-écrans avec de vraies décisions d'interaction non triviales : formulaire de dépôt de fichiers, écran de validation des Obligations extraites (Story 2.3/2.4 — correction inline vs modal ?), consultation du Registre, interface de connexion (Epic 1), et surtout l'Interrogation des contrats (Epic 4) qui est une interaction conversationnelle nouvelle sans précédent dans le repo actuel (aucun pattern de chat/Q&A existant à ratifier). Le PRD (§2.2) contient deux Parcours Utilisateurs (UJ-1, UJ-2) qui esquissent des écrans, mais ce ne sont pas des spécifications d'interaction. Les stories elles-mêmes ne prescrivent aucune UI (correctement, à ce stade) — mais quelqu'un devra trancher l'expérience concrète avant ou pendant le développement des stories concernées, en particulier Story 4.1 (Interrogation) et Story 2.2-2.4 (le cycle extraction → validation, où le PRD dit explicitement « simplicité d'usage » comme exigence forte non négociable).

## Epic Quality Review

### Compliance Checklist (par epic)

| Epic | Valeur utilisateur | Indépendance | Stories bien dimensionnées | Pas de dépendance en avant | Tables créées au bon moment | AC claires | Traçabilité FR |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Comptes & accès | ✓ (borderline, voir Mineur) | ✓ | ✓ | ✓ | ✓ | ⚠️ voir Majeur | ✓ |
| 2. Suivi des obligations | ✓ | ✓ (dépend d'Epic 1 seul) | ✓ | ✓ | ✓ | ✓ | ✓ |
| 3. Pilotage proactif | ✓ | ✓ (dépend d'Epic 1+2 seuls) | ✓ | ✓ | N/A | ✓ | ✓ |
| 4. Interrogation des contrats | ✓ | ✓ (dépend d'Epic 1+2 seuls, pas d'Epic 3) | ✓ | ✓ | N/A | ✓ | ✓ |

Vérification explicite de la règle d'indépendance : aucun epic ne requiert un epic postérieur pour fonctionner. Epic 2 ne dépend pas d'Epic 3 ni 4 ; Epic 3 et 4 dépendent tous deux d'Epic 1+2 mais pas l'un de l'autre — pas de cycle.

### 🔴 Critical Violations

Aucune.

### 🟠 Major Issues

**Story 1.1 — AC de migration ambiguë en cas de re-provisionnement.** L'AC « chaque Immeuble existant est rattaché à un Cabinet — aucun Immeuble orphelin » ne précise pas *à quel* Cabinet, ni si cette migration ne doit s'exécuter qu'une seule fois. Telle qu'écrite, un développeur pourrait l'implémenter comme un comportement qui s'exécute à chaque provisionnement — ce qui casserait les données du deuxième cabinet pilote (les immeubles du premier cabinet, déjà migrés, ou pire les nouveaux immeubles du deuxième cabinet, pourraient être mal rattachés). Recommandation : préciser que ce rattachement est un backfill ponctuel exécuté une seule fois (le tout premier provisionnement), pas un comportement répété à chaque nouveau cabinet.
**✅ Corrigé** (2026-07-24) — AC de Story 1.1 mise à jour dans `epics.md` pour borner explicitement le backfill au tout premier provisionnement.

### 🟡 Minor Concerns

**Epic 1 — « Comptes & accès » est à la limite du technique.** Le principe de conception le signale explicitement : un epic d'authentification est une zone grise entre valeur utilisateur réelle et fondation technique. Je le considère recevable ici (les utilisateurs se connectent et voient un périmètre scopé — un bénéfice concret, pas juste une plomberie invisible), mais c'est un jugement, pas une évidence, et vaut la peine d'être noté explicitement plutôt que silencieusement validé.

Aucune autre violation trouvée : pas de dépendance en avant entre stories, pas de création de table en amont de son besoin réel, tous les AC suivent Given/When/Then avec des issues testables (succès + refus d'accès + cas limite), et la traçabilité FR est intacte partout.

## Summary and Recommendations

### Overall Readiness Status

**NEEDS WORK** — pas de blocage dur, mais deux points concrets à traiter avant/pendant le développement plutôt qu'à découvrir en cours de route.

### Critical Issues Requiring Immediate Action

Aucune.

### Recommended Next Steps

1. **Clarifier l'AC de migration de la Story 1.1** (`epics.md`) — préciser que le rattachement des Immeubles existants à un Cabinet est un backfill ponctuel (premier provisionnement uniquement), pas un comportement répété. Correction d'une ligne, pas besoin de relancer tout `bmad-create-epics-and-stories`.
2. **Décider si un passage `bmad-ux` est nécessaire avant l'Epic 4 et les stories 2.2-2.4.** Rien n'empêche de démarrer l'Epic 1 (provisionnement, connexion, accès — pas d'interaction UI nouvelle) pendant que ce point se tranche. L'Interrogation des contrats (Epic 4) est la plus concernée : c'est une interaction sans précédent dans le repo actuel.
3. Une fois ces deux points actés, lancer `bmad-sprint-planning` pour produire le plan que les agents de développement suivront story par story.

### Final Note

Cette évaluation a trouvé 2 points (1 majeur, 1 mineur) plus 1 avertissement (UX absent) sur 4 epics et 13 stories, avec une couverture FR de 100 % et aucune dépendance en avant. Ces constats peuvent être corrigés avant de démarrer, ou traités en parallèle du développement de l'Epic 1 — à vous de choisir.
