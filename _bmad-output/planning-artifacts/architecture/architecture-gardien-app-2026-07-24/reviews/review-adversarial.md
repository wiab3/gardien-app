# Adversarial Review — Gardien Architecture Spine

*Relecture en ligne (fallback après deux échecs de sous-agent sur erreurs de connexion).*

## Verdict global

Deux paires d'implémentations incompatibles trouvées, toutes deux réparables par un AD nouveau ou resserré — pas de trou fondamental dans le paradigme.

## Paires trouvées

**Paire 1 (high)** — Builder A implémente FR-2 (`src/worker/jobs/extract-contract.ts`) en gardant le texte OCRisé uniquement en mémoire locale du job, puis écrit seulement les Obligations structurées en DB. Builder B implémente FR-12 (`src/lib/contracts-qa.ts`) en supposant qu'un champ `contracts.extractedText` existe déjà en base. Les deux respectent AD-1, AD-3 et AD-4 à la lettre — rien ne les contredit — et pourtant B casse au premier appel réel. *Ferme le trou :* nouvel AD (ou extension d'AD-3) fixant que le job d'extraction persiste le texte brut sur le Contrat avant de retourner.

**Paire 2 (medium)** — Builder A enfile un job d'extraction avec `{ contractId: 42 }` (le handler recharge tout depuis Drizzle). Builder B, pressé, enfile `{ storagePath: "...", buildingId: 7, filename: "..." }` pour éviter un aller-retour DB. Les deux handlers fonctionnent isolément, mais un troisième builder qui écrit le job du digest hebdomadaire (FR-10) ne sait pas quelle convention suivre pour son propre payload, et le monitoring/debug des jobs pg-boss devient incohérent entre types de job. *Ferme le trou :* convention explicite — payload de job = référence par id uniquement, jamais de données dénormalisées.

## Paire écartée (pas un vrai trou)

Un Server Action pourrait en théorie appeler `extractObligationsFromContract` directement au lieu d'enfiler un job — mais AD-3 le dit déjà explicitement interdit (« le Server Action ne fait qu'enfiler »), donc ce n'est pas une divergence *permise par la lettre* du spine, juste une violation. Pas un finding.
