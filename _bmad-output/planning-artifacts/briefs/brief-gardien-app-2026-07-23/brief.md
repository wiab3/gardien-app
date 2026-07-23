---
title: Gardien — Brief Produit
status: ready-for-review
created: 2026-07-23
updated: 2026-07-23
---

# Brief Produit : Gardien

## Résumé exécutif

Gardien est un agent IA qui prend en charge la gestion technique des immeubles pour les cabinets de syndics de copropriété : ingestion en vrac des contrats, rapports et carnets d'entretien, extraction automatique du registre d'obligations par immeuble, pilotage des échéances réglementaires et contractuelles, et relance des prestataires. L'objectif n'est pas de remplacer l'ERP comptable du cabinet (Septeo, Vilogi, ICS...) mais de faire ce qu'aucun d'eux ne fait : agir sur le stock d'obligations au lieu de le laisser dormir dans un champ à remplir.

Le repo `gardien-app` existe déjà (Next.js/PostgreSQL) avec un flow `upload → extraction → review → registry` esquissé — ce brief documente la vision produit pour un projet en construction partielle, pas un greenfield, et sert de base à un futur PRD.

## Le problème

Un gestionnaire de copropriété suit 40 à 60 immeubles, chacun avec 10 à 15 contrats et obligations réglementaires (ascenseur, chaufferie, VMC, désenfumage, diagnostics...). Ce suivi vit dans des classeurs et la mémoire d'un gestionnaire qui aura quitté le poste dans 18 mois (turnover chronique du métier). Conséquences concrètes : échéances ratées qui engagent la responsabilité juridique du syndic, devis jamais relancés (34 % des copropriétaires insatisfaits du réseau de prestataires), contrats en tacite reconduction jamais renégociés (dérive des charges de +50 % en 10 ans), et une vague réglementaire (Plan Pluriannuel de Travaux, DPE collectif) que les cabinets n'arrivent pas à absorber.

## La solution

1. **Ingestion** — le cabinet transmet contrats, rapports et carnets en vrac (PDF, scans, Excel) ; l'IA en extrait le registre d'obligations par immeuble.
2. **Pilotage** — calendrier d'échéances réglementaires et contractuelles, alertes avant chaque visite obligatoire et chaque tacite reconduction.
3. **Exécution** — relance automatique des prestataires (devis manquants, rapports non reçus), suivi des ordres de service.
4. **Livrables** — carnet d'entretien à jour en un clic, base du PPT, note « économies » identifiant les contrats au-dessus du prix de marché.

## Ce qui nous différencie

Le paysage logiciel des syndics compte quatre couches, aucune ne fait ce que fait Gardien (détail complet en addendum) :
- Les **ERP métier** (Septeo, ICS, Vilogi, TIMCI...) traitent le suivi contrats comme un champ à remplir en saisie manuelle, pas comme un agent qui agit.
- Les **néo-syndics intégrés** (Bellman, Homeland, Matera) concurrencent les cabinets plutôt que de les outiller.
- Les **IA de communication** (SyndicInbox, Tala) travaillent le flux entrant (mails, téléphone), pas le stock d'obligations.

L'avantage n'est pas un moat technique : c'est une fenêtre de 18 à 24 mois avant qu'un acteur installé (Septeo en tête, 2M+ lots) ou un challenger moderne (Vilogi, TIMCI) ajoute un module d'extraction IA. La défense à ce moment-là sera la profondeur métier (bibliothèque d'obligations réglementaires) et la vitesse d'exécution — pas une barrière technologique.

## À qui ça s'adresse

**Utilisateur principal — le gestionnaire de copropriété** : subit la charge de suivi au quotidien, veut du temps récupéré et moins de risque personnel sur les échéances ratées.

**Décideur — le dirigeant de cabinet** (10-200 salariés, ou directeur d'agence régionale d'un grand réseau) : signe l'achat, sensible au risque juridique du cabinet et à la rétention des mandats face aux néo-syndics. Décideur et utilisateur ne sont pas la même personne — l'argumentaire doit couvrir les deux.

## État actuel et scope de la première version

Le développement vient tout juste de démarrer : à ce stade, seule la fonctionnalité d'upload/encodage du document (US-001) est en place dans le repo. Le reste du flow prévu — extraction (US-002), review (US-003), registry (US-004) — existe en squelette mais l'extraction, cœur technique de la promesse produit, n'est encore qu'un stub. Ce n'est pas une note de bas de page : c'est la priorité de construction immédiate, puisque toute la crédibilité commerciale (la démo « 3 contrats en direct ») en dépend.

Le MVP tel que décrit dans l'étude de marché : pipeline d'extraction contrats → registre + calendrier + relances email, sans interface complexe — un rapport hebdomadaire par email suffit au départ. Pas de connecteur ERP requis au lancement : Gardien s'ingère par PDF/exports, en surcouche compatible avec n'importe quel outil métier déjà en place.

Aucune interview de découverte n'a encore été menée : l'effort porte pour l'instant sur le build plutôt que sur la validation terrain.

## Critères de succès

- Une démo de 5 minutes tient sa promesse : à partir de 3 contrats fournis, restituer en direct un registre d'obligations correct.
- 3 cabinets pilotes gratuits (2 mois) obtenus avec témoignage et lettre d'intention.
- Modèle économique validé : 2-3 €/immeuble/mois, panier cible 300-1 500 € MRR par client (cabinet de 150 à 500 immeubles).
- Objectif side business : 30 cabinets = 15-30 k€ MRR.

## Risques

- **Accès aux données** : pas un frein de fond dès lors qu'un contrat en bonne et due forme lie Gardien au syndic (hébergement France, conformité RGPD) — reste à confirmer en interview que les cabinets partagent cette lecture.
- **Décideur ≠ utilisateur** : nécessite un double argumentaire (confort d'équipe pour le gestionnaire / risque juridique et rétention des mandats pour le dirigeant).
- **Réplication par les logiciels métier** : fenêtre de 18-24 mois avant qu'un ERP installé ou un challenger moderne ajoute un module équivalent.
- **Fiabilité de l'extraction** : c'est le risque technique le plus proche — voir « État actuel » ci-dessus.

## Vision

Le même moteur (contrats + échéances + relances + tournées) se revend ensuite aux entreprises de maintenance elles-mêmes (VMC, extincteurs, portes automatiques, désenfumage) : une seule technologie, deux segments, avec à terme un effet réseau syndic ↔ prestataire.
