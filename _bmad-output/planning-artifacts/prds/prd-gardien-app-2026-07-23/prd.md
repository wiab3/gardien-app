---
title: Gardien — PRD
status: final
created: 2026-07-23
updated: 2026-07-24
---

# PRD : Gardien
*Titre de travail — à confirmer.*

## 0. Objet du document

Ce PRD cadre le développement de Gardien pour William, qui le construit seul. Il s'appuie sur le brief produit (`_bmad-output/planning-artifacts/briefs/brief-gardien-app-2026-07-23/`) et sur l'état actuel du repo (`project-context.md`) — il ne les duplique pas. Vocabulaire ancré au Glossaire (§3), fonctionnalités regroupées avec leurs exigences fonctionnelles imbriquées (§4), hypothèses marquées en ligne et indexées (§9).

## 1. Vision

Gardien est l'outil de gestion technique que les cabinets de syndics n'ont jamais eu : un endroit unique où déposer tous les documents techniques d'une copropriété — contrats de maintenance, carnets d'entretien, diagnostics et études techniques — pour en obtenir automatiquement un registre d'obligations à jour, un calendrier d'échéances et des relances de prestataires. Le gestionnaire n'a plus à se souvenir de ce qui doit être fait, où et quand.

Ce qui compte le plus : la simplicité. Le syndic dépose ses fichiers, Gardien fait le travail — pas de saisie, pas d'interface complexe.

## 2. Utilisateurs cibles

### 2.1 Jobs To Be Done

**Le gestionnaire de copropriété** (utilisateur quotidien)
- Quand une échéance réglementaire approche, il veut être alerté avant qu'elle soit ratée, pour ne pas engager sa responsabilité ni celle du cabinet.
- Quand il doit produire un carnet d'entretien ou une base de PPT, il veut l'obtenir en un clic plutôt que de fouiller des classeurs.
- Quand un contrat arrive en tacite reconduction, il veut le savoir à temps pour le renégocier.
- Quand un copropriétaire lui pose une question précise (« quel est le délai d'intervention prévu pour l'ascenseur en panne ? »), il veut interroger les contrats directement plutôt que les rouvrir un par un pour chercher la clause.

**Le dirigeant de cabinet** (décideur, pas utilisateur au quotidien)
- Il veut réduire le risque juridique du cabinet sur les obligations non suivies.
- Il veut retenir ses mandats face aux néo-syndics qui outillent mieux leurs équipes.

### 2.2 Parcours utilisateurs clés

- **UJ-1. Marc dépose un contrat et Gardien en extrait l'obligation.**
  - **Persona + contexte :** Marc, gestionnaire dans un cabinet de 15 salariés, vient de recevoir par email le contrat renouvelé de maintenance ascenseur pour l'un de ses immeubles.
  - **État initial :** connecté à Gardien, sur la fiche de l'Immeuble concerné.
  - **Parcours :** il clique sur « Déposer un document » → sélectionne le PDF reçu par email → Gardien confirme le dépôt et lance l'extraction automatiquement.
  - **Climax :** quelques instants plus tard, une nouvelle Obligation « Visite obligatoire ascenseur » apparaît avec le badge « à valider » (Confiance basse) — Marc sait que Gardien a lu le contrat.
  - **Résolution :** il ouvre l'Obligation, vérifie la date d'échéance proposée, corrige le prestataire si besoin, puis l'approuve — elle rejoint le Registre.
  - **Cas limite :** si le scan est illisible et qu'aucune Obligation n'est trouvée, le Contrat reste déposé sans rien à valider — aucun mécanisme de création manuelle d'Obligation n'est prévu en V1 (voir Question ouverte §8.6).

- **UJ-2. Léa répond en direct à un copropriétaire au téléphone.**
  - **Persona + contexte :** Léa, gestionnaire, reçoit un appel d'un copropriétaire inquiet — l'ascenseur est en panne depuis ce matin, il veut connaître le délai d'intervention garanti par le contrat.
  - **État initial :** connectée à Gardien sur la fiche de l'Immeuble, en plein appel.
  - **Parcours :** elle ouvre l'Interrogation des contrats → tape « quel est le délai d'intervention prévu pour un ascenseur en panne ? ».
  - **Climax :** une réponse apparaît en quelques secondes, citant le Contrat source (« intervention sous 4h ouvrées, voir Contrat maintenance ascenseur »).
  - **Résolution :** elle communique l'information au copropriétaire sans le mettre en attente.
  - **Cas limite :** si aucune information n'est trouvée, Gardien le dit explicitement plutôt que d'inventer un délai.

## 3. Glossaire
*Le reste du document utilise ces termes exactement — aucun synonyme ailleurs dans le PRD.*

- **Cabinet** — l'entreprise de syndic cliente de Gardien, gère un portefeuille de plusieurs Immeubles.
- **Immeuble** — une copropriété gérée par un Cabinet. Porte des Contrats, un Registre, et un Inventaire d'équipements techniques.
- **Contrat** — document déposé pour un Immeuble (contrat de maintenance, rapport, carnet d'entretien, diagnostic/étude technique). Source dont sont extraites les Obligations et les Équipements techniques.
- **Obligation** — échéance réglementaire ou contractuelle rattachée à un Immeuble, extraite d'un Contrat, avec une date d'échéance et une Confiance. Rejoint le Registre une fois approuvée.
- **Confiance** — niveau de certitude d'une extraction (haute/basse). Une Confiance basse impose le statut « à valider » — jamais auto-approuvé.
- **Registre** — vue consolidée des Obligations approuvées d'un Immeuble, triées par échéance.
- **Équipement technique** — appareil physique présent dans un Immeuble (ascenseur, VMC, porte de garage automatique, extincteur, pompe de relevage...) : nom, marque, modèle, et en option date d'installation + durée de vie estimée.
- **Interrogation des contrats** — capacité du gestionnaire à poser une question en langage naturel sur les Contrats d'un Immeuble et à recevoir une réponse extraite du document pertinent.
- **Compte** — identité de connexion rattachée à un Cabinet, avec un Rôle.
- **Rôle** — Gestionnaire (accès limité aux Immeubles qui lui sont assignés) ou Administrateur (accès à tous les Immeubles du Cabinet).

## 4. Fonctionnalités

### 4.0 État actuel de l'implémentation

Ce PRD s'appuie sur un projet déjà entamé (brownfield) — l'état réel diffère significativement d'une FR à l'autre :

| FR | Statut actuel |
|---|---|
| FR-1 (Dépôt de documents) | Codé (US-001, `uploadContract` dans `src/lib/actions.ts`) |
| FR-2 (Extraction automatique) | Stub — `extractObligationsFromContract` retourne toujours une donnée factice à Confiance basse. C'est le chemin critique : rien d'autre en aval n'a de sens tant que ce n'est pas construit. |
| FR-3, FR-4 (Correction, Approbation) | Codées (US-003) |
| FR-5 (Rejet) | Non représentable dans le schéma actuel — `obligations.status` n'accepte que `pending_review`/`approved`, pas de valeur de rejet. Nécessite une migration Drizzle avant implémentation. |
| FR-9 (Consultation du Registre) | Codée (US-004) |
| FR-6 à FR-8, FR-10 à FR-12 | Rien n'existe encore — aucun schéma, aucun code. |

**Ordre de construction recommandé** : FR-2 (extraction réelle) en premier — c'est le seul maillon cassé d'une chaîne autrement déjà câblée, et toute la crédibilité du produit en dépend. Le reste (comptes & accès, PPT, interrogation des contrats) peut suivre dans l'ordre qui convient au développement.

### 4.1 Ingestion de documents

**Description :** Le gestionnaire dépose un ou plusieurs documents (contrat, rapport, carnet d'entretien, diagnostic/étude technique) pour un Immeuble. Le dépôt déclenche automatiquement l'extraction. Réalise UJ-1.

**FR-1 : Dépôt de documents pour un Immeuble**
Le gestionnaire peut déposer un fichier (PDF, scan, Excel) pour un Immeuble existant.
- Le fichier est stocké et associé à l'Immeuble.
- Le dépôt déclenche automatiquement l'extraction (FR-2), sans action supplémentaire.
- `[ASSUMPTION]` Formats acceptés : PDF, scans, Excel — Word à confirmer si nécessaire.

**Out of Scope :** import automatique via connexions (V2, voir addendum).

### 4.2 Extraction du registre d'obligations

**Description :** Gardien analyse le document déposé et en extrait les Obligations (échéances réglementaires/contractuelles), chacune avec un niveau de Confiance.

**FR-2 : Extraction automatique des Obligations**
Le système extrait les Obligations (libellé, périodicité, prochaine échéance, prestataire) d'un Contrat déposé.
- Chaque Obligation extraite porte une Confiance (haute/basse).
- `[ASSUMPTION]` Critère de Confiance : haute si le libellé, la périodicité et la prochaine échéance sont trouvés explicitement et sans ambiguïté dans le texte du Contrat ; basse si un champ requis est absent, illisible (ex. scan de mauvaise qualité), ambigu, ou déduit/estimé plutôt que lu textuellement.
- Confiance basse → statut « à valider » systématique, jamais auto-approuvée (invariant non négociable).

### 4.3 Validation des extractions

**Description :** Le gestionnaire relit les Obligations « à valider », les corrige si besoin, puis les approuve ou les rejette.

**FR-3 : Correction d'une Obligation extraite**
Le gestionnaire peut modifier libellé, périodicité, échéance et prestataire avant approbation.

**FR-4 : Approbation d'une Obligation**
Le gestionnaire peut approuver une Obligation « à valider » — elle rejoint alors le Registre.

**FR-5 : Rejet d'une Obligation**
Le gestionnaire peut rejeter une Obligation incorrecte — elle n'apparaît jamais dans le Registre.

### 4.4 Comptes & accès

**Description :** Chaque Cabinet a plusieurs Comptes. Un Compte a un Rôle : Gestionnaire (voit uniquement les Immeubles qui lui sont assignés) ou Administrateur (voit tous les Immeubles du Cabinet).

**FR-6 : Connexion à un Compte**
Un utilisateur se connecte avec son Compte pour accéder à Gardien.
- `[ASSUMPTION]` Authentification par email + mot de passe — le plus simple à construire en V1.

**FR-7 : Assignation d'un Gestionnaire à des Immeubles**
Un Administrateur peut assigner un ou plusieurs Immeubles à un Compte Gestionnaire.

**FR-8 : Accès scopé par Rôle**
Un Gestionnaire ne voit que les Immeubles qui lui sont assignés ; un Administrateur voit tous les Immeubles du Cabinet.

### 4.5 Registre & pilotage des échéances

**Description :** Vue consolidée des Obligations approuvées d'un Immeuble, plus une alerte hebdomadaire par email.

**FR-9 : Consultation du Registre**
Un utilisateur peut consulter le Registre d'un Immeuble auquel il a accès — Obligations approuvées, triées par échéance croissante.

**FR-10 : Digest hebdomadaire par email**
Chaque Compte reçoit un email hebdomadaire récapitulant les Obligations à échéance proche sur les Immeubles auxquels il a accès (tous pour un Administrateur, assignés pour un Gestionnaire).
- `[ASSUMPTION]` Fenêtre d'alerte : Obligations échéant dans les 30 prochains jours.
- `[ASSUMPTION]` Envoi chaque lundi matin, par défaut.

**FR-11 : Génération d'une base de Plan Pluriannuel de Travaux (PPT)**
Un utilisateur peut générer, pour un Immeuble, un export structuré des Obligations à horizon pluriannuel servant de point de départ au PPT réglementaire.
- `[ASSUMPTION]` La « base » est une liste des travaux/Obligations à venir sur plusieurs années, sans estimation de coût (l'estimation de prix est traitée séparément, voir note économies en V2) — à confirmer.

### 4.6 Interrogation des contrats

**Description :** Un utilisateur pose une question en langage naturel sur un Immeuble auquel il a accès ; Gardien répond en s'appuyant sur les Contrats déposés pour cet Immeuble. Réalise UJ-2.

**FR-12 : Question en langage naturel sur les Contrats d'un Immeuble**
Un utilisateur peut poser une question (ex. « quel est le délai d'intervention prévu pour l'ascenseur en panne ? ») et recevoir une réponse extraite d'un Contrat de l'Immeuble.
- La réponse cite le Contrat source.
- `[ASSUMPTION]` Si aucune information pertinente n'est trouvée, le système le dit explicitement plutôt que d'inventer une réponse.

**Out of Scope :** interrogation cross-immeubles ou cross-cabinet (une question porte sur un seul Immeuble à la fois).

## 5. Non-objectifs explicites

- Gardien ne remplace pas l'ERP comptable du cabinet (pas de compta, appels de fonds, AG).
- Pas de connecteur ERP en V1 — surcouche par dépôt de fichiers uniquement.
- Pas d'import automatique via intégrations/connexions prestataires *(V2)*.
- Pas de relances automatiques des prestataires *(V2)*.
- Pas d'inventaire des équipements techniques *(V2)*.
- Pas de note « économies » (analyse des contrats au-dessus du prix de marché) *(V2)*.
- Pas d'outil de prospection commerciale — cas d'usage réel identifié mais explicitement écarté (voir addendum).

## 6. Périmètre MVP

### 6.1 In Scope
FR-1 à FR-12 — ingestion, extraction, validation, comptes & accès (avec rôles), registre & pilotage des échéances (dont base de PPT), interrogation des contrats.

### 6.2 Out of Scope pour le MVP
Voir §5 — tous les éléments marqués *(V2)* en sont exclus, ainsi que l'outil de prospection commerciale. `[NOTE FOR PM]` Ce dernier point reste à réévaluer une fois le V1 en usage.

## 7. Contraintes transverses

- **Confidentialité/RGPD** : hébergement France, cadrage contractuel avec le Cabinet avant tout partage de contrats (cf. brief) — condition de confiance plus que fonctionnalité isolée.
- **Fiabilité de l'extraction** : une Obligation à Confiance basse ne devient jamais Approuvée automatiquement ; l'Interrogation des contrats ne doit jamais inventer une réponse en l'absence d'information (FR-12).
- **Sécurité du dépôt de fichiers** : le nom de fichier déposé doit être traité comme non fiable (déjà signalé dans `project-context.md` comme faille actuelle à corriger, pas à reproduire).

## 8. Questions ouvertes

1. Mécanisme d'authentification définitif (email + mot de passe vs magic link) — FR-6.
2. Fenêtre exacte de l'alerte email — 30 jours par défaut, à confirmer — FR-10.
3. Formats de fichiers à accepter au-delà de PDF/scan/Excel (Word ?) — FR-1.
4. Bibliothèque de durées de vie standard par type d'équipement — nécessaire pour le V2 (Inventaire), à commencer à documenter en amont.
5. Outil de prospection commerciale — écarté du V1, à réévaluer (voir addendum).
6. Création manuelle d'une Obligation quand l'extraction ne trouve rien (scan illisible, contrat atypique) — aucune FR ne le couvre aujourd'hui ; surfacé par UJ-1 (§2.2).

## 9. Index des hypothèses

- §4.1 FR-1 — formats acceptés : PDF, scans, Excel.
- §4.2 FR-2 — critère de Confiance : haute si tous les champs requis sont explicites et non ambigus, basse sinon.
- §4.4 FR-6 — authentification par email + mot de passe.
- §4.5 FR-10 — fenêtre d'alerte de 30 jours avant échéance ; envoi chaque lundi matin.
- §4.5 FR-11 — la base de PPT est une liste de travaux sans estimation de coût.
- §4.6 FR-12 — réponse explicite « information non trouvée » plutôt qu'une réponse inventée.

## 10. Métriques de succès

**Primaires**
- **SM-1** : une démo réalisée à partir de 3 Contrats déposés en direct produit un Registre correct (jugé par William). Valide FR-1, FR-2.
- **SM-2** : une question posée via l'Interrogation des contrats obtient une réponse utile sans que le gestionnaire ait à rouvrir le document lui-même. Valide FR-12.

**Contre-métriques (à ne pas optimiser)**
- **SM-C1** : ne pas réduire le taux d'Obligations mises « à valider » en assouplissant le seuil de Confiance pour paraître plus fluide — l'invariant prime sur la friction perçue. Contrebalance SM-1/SM-2.
