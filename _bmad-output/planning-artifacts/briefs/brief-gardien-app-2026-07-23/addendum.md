# Addendum — Gardien

Détail conservé hors du brief pour ne pas l'alourdir, mais utile pour la suite (PRD, architecture, go-to-market).

## Cartographie concurrentielle détaillée

Source : *Gardien — Cartographie de la concurrence* (ressources/, juillet 2026). Note de méthode : pas de chiffres officiels de parts de marché ; proxies utilisées = enquête ANGC 2024 (622 gestionnaires répondants, 33 logiciels recensés) et chiffres déclarés éditeurs — à affiner en interviews.

### Couche 1 — ERP métier (comptabilité + gestion)

| Éditeur | Poids marché (proxy) | Limite vs Gardien |
|---|---|---|
| Septeo ADB (SPI Syndic, LGI, ex-Crypto) | 3 200+ agences, 2M+ lots syndic, leader consolidé | Saisie manuelle intégrale, suivi contrats = champ à remplir |
| ICS | 1er ANGC (114 répondants) | Complexe, vieillissant, zéro automatisation proactive |
| Seiitra/Powimo (groupe Aareon) | 3e ANGC (52 répondants) | Module contrats = registre passif, pas d'extraction IA |
| Millenium | 2e ANGC (56 répondants) — outil interne Foncia | Inaccessible ; Foncia hors cible directe |
| Vilogi | ~1 000 clients, mieux noté ANGC (7-7,7/10) | Le plus moderne des ERP mais reste un outil de gestion |
| TIMCI | Challenger récent, meilleures notes satisfaction (8/10 admin) | Jeune, couverture fonctionnelle en construction |
| Longue traîne (Krier, KEL Syndic 360, Gercop, Even/Egide, Aramis, Lockimmo...) | Régionaux/niche | Idem : saisie manuelle |

Implication stratégique retenue dans le brief : ne pas concurrencer ces ERP, se positionner en surcouche compatible (ingestion PDF/exports, zéro connecteur requis au départ).

### Couche 2 — Néo-syndics intégrés

Matera, Bellman, Homeland (levée 9M€), Manda, Cotoit. Intègrent l'IA en interne (Bellman : réponse emails via GPT dès 2023 ; Homeland : automatisation mails entrants/factures). Ce sont des concurrents des cabinets clients de Gardien, pas des concurrents directs — chaque cabinet qui perd des mandats face à eux est un prospect plus chaud.

### Couche 3 — Surcouches IA point solutions (voisins directs)

| Acteur | Focus | Chevauchement |
|---|---|---|
| SyndicInbox AI | Tri/réponse emails entrants | Faible |
| Tala | Standard téléphonique IA (qualification, routage) | Moyen sur l'angle outbound (appels/RDV) — à surveiller, partenaire ou concurrent frontal selon roadmap |
| Keyzia | Plateforme multi-agents immobilier, BDD bâtiment (80+ sources) | Moyen — approche large "données du bien" |
| Genius Immo | Assistant juridique + gestion documentaire IA | Faible-moyen |

### Couche 4 — Extranets communication copropriétaires

Syment, ChouetteCopro, WiseBuilding, BAM. Complémentaires (un incident signalé chez eux peut déclencher un ordre de service chez Gardien) — partenariats possibles à moyen terme.

### Menaces à surveiller (avec parades)

1. Septeo ajoute un module IA contrats à son parc installé → parade : vitesse + profondeur réglementaire + compatibilité multi-ERP.
2. Tala étend son standard IA vers la prise de RDV techniques puis le suivi prestataires → parade : partir du stock (contrats/obligations), qu'ils n'ont pas.
3. Vilogi ou TIMCI intègrent l'extraction IA de contrats → parade : rester la surcouche neutre multi-ERP, argument fort pour cabinets multi-outils et rachats de portefeuilles.

## Dimensionnement marché

Source : *Gardien — Étude de marché* (ressources/, juillet 2026).

- 740 000 copropriétés en France, ~2/3 gérées par des syndics professionnels.
- Code NAF dédié : 48 423 établissements au total.
- Marché concentré au sommet (Foncia, Citya, Nexity, Oralia, Loiselet & Daigremont, Immo de France ≈ 70 % des lots via réseaux d'agences) + longue traîne de cabinets indépendants TPE.
- Cible adressable outbound : ~2 900 établissements en 10-200 salariés.
- Profession en crise : pénurie de gestionnaires, surcharge, 22 % seulement de copropriétaires très satisfaits.
- Ciblage consolidé avec les 6 autres secteurs maintenance déjà travaillés : ~91 700 établissements bruts → ~6 050 en 10-200 salariés → ~5 850 contacts enrichissables (vs ~2 950 avant l'ajout des syndics). Infrastructure d'envoi : 3 domaines, budget ~335-355 €. Projection ~117 à ~470 embasements selon scénario.

## Go-to-market détaillé

- Outbound ciblé : cabinets indépendants 10-200 salariés **et** agences régionales des grands réseaux (le directeur d'agence a l'autonomie et la douleur au quotidien, contrairement aux sièges nationaux).
- Séquence email dédiée aux syndics, distincte des 6 secteurs maintenance : angle d'accroche = gestion des appels entrants et prise de RDV pour visites techniques (pas "mise en conformité réglementaire", angle réservé aux mainteneurs). La conformité et la responsabilité juridique arrivent en argument de closing, pas en objet d'email.
- Relais identifiés : ANGC (association gestionnaires, active sur l'IA), salons (RENT), syndicats (UNIS, FNAIM).
- Plan de validation à 6 semaines : 15 interviews de découverte (qui décide, qui souffre, prix acceptable, freins RGPD/confidentialité) → MVP pipeline extraction → registre + calendrier + relances email → 3 cabinets pilotes gratuits 2 mois contre témoignage/lettre d'intention.

## Tableau de positionnement (synthèse concurrentielle complète)

| Critère | ERP métier | Néo-syndics | IA communication | Gardien |
|---|---|---|---|---|
| Client | Cabinet | Copropriétaire final | Cabinet | Cabinet |
| Objet | Comptabilité & gestion | Syndic alternatif | Mails/téléphone | Gestion technique & conformité |
| Mode | Saisie manuelle | Service intégré | Assistance flux entrant | Agent qui exécute (extraction, calendrier, relances) |
| Setup | Semaines/mois | Changement de syndic | Jours | Heures (ingestion PDF en vrac) |
| Prix | 119 €+/mois/poste | Honoraires syndic | 200-500 €/mois | 2-3 €/immeuble/mois |
