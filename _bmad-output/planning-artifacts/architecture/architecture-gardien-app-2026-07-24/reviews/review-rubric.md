# Rubric Review — Gardien Architecture Spine

*Relecture en ligne (fallback après deux échecs de sous-agent sur erreurs de connexion).*

## Verdict global

Le spine tient sur l'essentiel (paradigme ratifié, 6 AD couvrant les vraies fourches du PRD, versions vérifiées, périmètre FR-1 à FR-12 couvert). Deux trous réels : le contrat de données entre l'extraction et l'interrogation des contrats n'est pas fixé, et la forme du payload des jobs pg-boss non plus — deux zones où des builders indépendants peuvent diverger de façon incompatible.

## Findings

**high** — Aucun AD ne fixe *où vit le texte OCRisé* d'un Contrat. AD-4 dit que l'interrogation « concatène le texte déjà extrait/OCRisé », ce qui suppose implicitement qu'il est persisté quelque part après l'extraction (AD-3/FR-2) — mais rien ne le dit explicitement. Un builder de FR-2 pourrait ne garder le texte qu'en mémoire le temps du job puis le jeter ; un builder de FR-12 s'attendrait à le relire depuis la DB. Deux implémentations conformes à la lettre des AD actuels peuvent être incompatibles. *Fix suggéré :* ajouter un AD (ou étendre AD-3) qui fixe que l'extraction persiste le texte brut du Contrat (nouvelle colonne/table), et que l'interrogation ne relance jamais l'OCR.

**medium** — La forme du payload d'un job pg-boss n'est pas fixée. Le worker unique (AD-3) gère extraction et digest, mais rien n'empêche un builder d'enfiler `{ contractId }` et un autre `{ storagePath, buildingId, filename }` pour le même type de job. *Fix suggéré :* ajouter une ligne à Consistency Conventions fixant que chaque payload de job référence l'entité par id (jamais par chemin de fichier ou données dénormalisées) — le handler recharge depuis la DB.

**low** — AD-6 dit « toute lecture/écriture scopée à un Immeuble » sans préciser que ça s'applique aussi aux Server Components qui lisent Drizzle directement (FR-9 Registre), pas seulement aux Server Actions. Risque de lecture qu'un builder pressé pourrait interpréter comme limité aux mutations. *Fix suggéré :* préciser « quel que soit l'appelant (Server Action ou Server Component) » dans la Rule.

## Ce qui est solide (pas de finding)

- Les 6 AD ratifient correctement le brownfield (AD-1) plutôt que d'inventer un nouveau paradigme.
- Stack : versions pinnées avec note de vérification datée — pas d'assertion non vérifiée.
- Le Capability → Architecture Map couvre FR-1 à FR-12 sans trou.
- Deferred nomme explicitement les choix non tranchés (fournisseur LLM/OCR, hébergement) plutôt que de les laisser silencieux.
