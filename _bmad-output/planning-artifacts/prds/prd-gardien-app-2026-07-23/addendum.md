# Addendum — Gardien PRD

## Roadmap future (hors périmètre V1)

- **Import automatique des contrats via connexions/intégrations** : plutôt qu'un dépôt manuel systématique, connecter Gardien directement aux prestataires (portails, emails) pour récupérer les contrats et rapports sans action du syndic. Explicitement mis de côté par William pour une V2 — le V1 reste sur un dépôt manuel mais simple.

- **Note « économies » (V2)** : analyse comparant les contrats du Cabinet aux prix de marché, pour signaler ceux au-dessus du marché — argument de négociation cité dans le brief. Séparée de la base de PPT (V1), qui reste un export de travaux sans estimation de coût.
- **Inventaire des équipements techniques (V2)** : recenser tous les appareils d'un Immeuble (ascenseurs, portes de garage automatiques, VMC, sécurité incendie/extincteurs, pompes de relevage...) avec nom, marque, modèle. La durée de vie n'est jamais extraite d'un contrat — elle vient d'une bibliothèque de référence par type d'appareil à construire (ex. ascenseur : 20-25 ans), à documenter en amont du scoping V2. Affichage de la durée de vie/âge pensé comme **optionnel**, pas mis en avant par défaut, car la fiabilité est incertaine — en particulier pour les immeubles brownfield récupérés d'un autre syndic, où la date d'installation réelle d'un équipement existant est souvent inconnue de tous. Ne pas bloquer la fonctionnalité sur cette donnée manquante.

## Cas d'usage secondaire (non retenu pour ce PRD)

- **Outil de prospection commerciale** : lors d'un call de vente pour gagner le mandat d'une nouvelle copropriété, le syndic dépose ce qu'il a en main sur l'immeuble visé et Gardien produit rapidement un diagnostic des entretiens à prévoir sur les équipements techniques — un argument concret pour emporter le contrat. William confirme que c'est un cas d'usage réel mais explicitement secondaire : à ne pas intégrer à la vision ni au périmètre de ce PRD. Conservé ici pour ne pas le perdre, à réévaluer plus tard.
