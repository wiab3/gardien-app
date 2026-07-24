---
name: 'Gardien'
description: 'Outil de gestion technique pour cabinets de syndics — shadcn/ui sur Next.js + Tailwind ; ce DESIGN.md spécifie la couche de marque par-dessus les défauts shadcn.'
status: final
created: '2026-07-24'
updated: '2026-07-24'
colors:
  background: '#FAF8F3'
  surface: '#FFFFFF'
  encre: '#131F33'
  muted: '#5B6B82'
  zinc: '#E9EDF1'
  tampon: '#1E7A5A'
  tampon-foreground: '#FFFFFF'
  alerte: '#C97A1B'
  alerte-foreground: '#1A1208'
  danger: '#B3261E'
  danger-foreground: '#FFFFFF'
typography:
  display:
    fontFamily: 'Inter'
    fontSize: 32px
    fontWeight: '600'
    lineHeight: '1.2'
    letterSpacing: -0.01em
  heading:
    fontFamily: 'Inter'
    fontSize: 20px
    fontWeight: '600'
    lineHeight: '1.3'
  body:
    fontFamily: 'Inter'
    fontSize: 15px
    fontWeight: '400'
    lineHeight: '1.5'
  label:
    fontFamily: 'Inter'
    fontSize: 13px
    fontWeight: '500'
    lineHeight: '1.4'
  muted:
    fontFamily: 'Inter'
    fontSize: 13px
    fontWeight: '400'
    lineHeight: '1.4'
rounded:
  sm: 6px
  md: 10px
  lg: 16px
  full: 9999px
spacing:
  '1': 4px
  '2': 8px
  '3': 12px
  '4': 16px
  '6': 24px
  '8': 32px
  section-gap: 48px
components:
  button-primary:
    background: '{colors.tampon}'
    foreground: '{colors.tampon-foreground}'
    radius: '{rounded.md}'
  button-destructive:
    background: '{colors.danger}'
    foreground: '{colors.danger-foreground}'
    radius: '{rounded.md}'
  badge-confidence-low:
    background: '{colors.alerte}'
    foreground: '{colors.alerte-foreground}'
    radius: '{rounded.full}'
  badge-approved:
    background: '{colors.tampon}'
    foreground: '{colors.tampon-foreground}'
    radius: '{rounded.full}'
  badge-rejected:
    background: '{colors.zinc}'
    foreground: '{colors.muted}'
    radius: '{rounded.full}'
  file-drop-zone:
    background: '{colors.surface}'
    border: '{colors.zinc}'
    radius: '{rounded.lg}'
  qa-answer-card:
    background: '{colors.surface}'
    border: '{colors.zinc}'
    radius: '{rounded.lg}'
  button-secondary:
    background: 'transparent'
    border: '{colors.zinc}'
    foreground: '{colors.encre}'
    radius: '{rounded.md}'
---

## Brand & Style

Gardien existe pour retirer l'anxiété de la gestion technique d'un portefeuille — échéances ratées, responsabilité juridique, classeurs jamais relus. Le sujet est sérieux (conformité réglementaire), l'exécution ne doit pas l'être : le brief insiste sur la simplicité comme exigence non négociable, pas comme un vœu pieux.

`[ASSUMPTION]` Direction inspirée d'alan.com : compétence tranquille plutôt qu'austérité corporate — fond chaleureux plutôt que blanc froid, arrondi modéré plutôt que anguleux ou pilule partout, respiration généreuse entre les sections, typographie confiante sans être criarde. Contrairement à Alan, Gardien n'emprunte pas sa palette bleu/teal ni son mascotte — la palette existante du code (`encre`, `zinc`, `tampon`, `alerte`) est reprise et étendue plutôt que remplacée : ces noms portent déjà une intention (`tampon` = l'acte d'approuver une Obligation, `alerte` = signal d'attention sur une Confiance basse), et les respecter évite de recommencer une identité de zéro pour un solo dev.

`[ASSUMPTION]` shadcn/ui comme socle de composants sur Next.js + Tailwind (rien n'est encore engagé dans le code) — ce DESIGN.md ne spécifie que la couche de marque par-dessus les défauts shadcn, pas une réinvention de chaque composant.

## Colors

`[ASSUMPTION]` Pas de mode sombre en V1 — non demandé, non nécessaire pour un outil interne à quelques cabinets pilotes. Une seule palette claire.

- **`background` (`#FAF8F3`)** — fond de page chaleureux, jamais blanc pur. C'est le point de contact le plus fréquent avec la marque ; il porte l'essentiel du ton "compétence tranquille."
- **`surface` (`#FFFFFF`)** — fond des cartes et panneaux posés sur `background`, pour le contraste.
- **`encre` (`#131F33`)** — texte principal, titres. Ton sobre, jamais noir pur.
- **`muted` (`#5B6B82`)** — texte secondaire, légendes, métadonnées.
- **`tampon` (`#1E7A5A`)** — couleur d'action principale. Réservée aux actions positives et à l'état « Approuvée » — jamais utilisée pour la navigation ou le chrome. Le nom n'est pas un hasard : c'est la couleur du geste d'approbation.
- **`alerte` (`#C97A1B`)** — Confiance basse, échéance qui approche. Signale « à regarder », pas « erreur ».
- **`danger` (`#B3261E`)** — rejet d'une Obligation, refus d'accès, erreurs bloquantes. Distincte d'`alerte` : le rouge signifie une action négative consommée, l'orange signifie une vigilance à avoir.
- **`zinc` (`#E9EDF1`)** — bordures, séparateurs, fonds neutres (badge rejetée, `button-secondary`).

Interdit : plus de deux couleurs d'accent actives sur un même écran, dégradés, `tampon` utilisé ailleurs que pour approuver/action positive.

## Typography

Une seule famille, **Inter**, de l'affichage au label — pas de moment serif éditorial : Gardien est un outil opérationnel pour des gestionnaires débordés, pas un produit de contenu. La confiance vient de la clarté, pas d'un geste typographique.

- `display` (32px/600) — titres de page uniquement (« Portefeuille », nom d'un Immeuble).
- `heading` (20px/600) — titres de section (« Registre », « Interroger les contrats »).
- `body` (15px/400) — texte courant, contenu des cartes.
- `label` (13px/500) — labels de formulaire, en-têtes de colonne.
- `muted` (13px/400) — métadonnées, horodatage, texte secondaire.

## Layout & Spacing

Échelle `spacing` à base 4, section-gap (48px) entre les grands blocs d'une page — l'espace généreux fait partie du ton "pas anxiogène." Largeur de contenu maximale `max-w-4xl` pour les formulaires et le Registre (liste, pas tableau large) ; la Fiche Immeuble peut s'étendre un peu plus pour accueillir Registre + panneau d'interrogation côte à côte sur grand écran.

## Elevation & Depth

Ombres discrètes shadcn héritées telles quelles (survol/actif seulement). Pas de hiérarchie par élévation — la hiérarchie vient de la couleur et de la typographie.

## Shapes

Arrondi modéré partout (`rounded.md` = 10px pour cartes et boutons, `rounded.lg` = 16px pour panneaux et dialogues) — ni anguleux (lirait "outil comptable froid"), ni pilule partout (lirait "app consumer"). `rounded.full` réservé aux badges de statut (Confiance, Approuvée, Rejetée).

## Components

- **Button (primary)** — `{colors.tampon}` / `{colors.tampon-foreground}`, `{rounded.md}`. Réservé aux actions d'approbation/validation positives.
- **Button (secondary)** — fond transparent, bordure `{colors.zinc}`, texte `{colors.encre}`, `{rounded.md}`. Action neutre qui n'est ni une approbation ni une suppression — export, annulation, navigation secondaire. C'est le style du bouton « Exporter la base de PPT » (FR-11) : ni `tampon` (réservé à l'approbation) ni `danger` (réservé au rejet/suppression).
- **Button (destructive)** — `{colors.danger}` / `{colors.danger-foreground}`, `{rounded.md}`. Rejet d'Obligation, suppression.
- **Badge — Confiance basse** — `{colors.alerte}` fond, `{rounded.full}`. Toujours accompagné du texte « à valider », jamais de la couleur seule (accessibilité).
- **Badge — Approuvée** — `{colors.tampon}` fond, `{rounded.full}`.
- **Badge — Rejetée** — `{colors.zinc}` fond / `{colors.muted}` texte, `{rounded.full}` — neutre, pas punitif.
- **File drop zone** — `{colors.surface}` fond, bordure `{colors.zinc}` en pointillés, `{rounded.lg}`. Cible du dépôt de documents (FR-1).
- **QA answer card** — `{colors.surface}` fond, bordure `{colors.zinc}`, `{rounded.lg}`. Contient la réponse à l'Interrogation des contrats + la citation du Contrat source en `muted`.
- **Ligne d'Obligation « à valider »** et **panneau Interrogation des contrats (conteneur)** — héritent du traitement shadcn par défaut (liste/carte sans surcharge de marque) ; seuls leurs sous-éléments (badges, `qa-answer-card`) portent un style spécifique listé ci-dessus.
- Tous les autres composants héritent de shadcn sans surcharge, en particulier : formulaires, dialogues, menus, toasts, la ligne du Registre (liste simple, pas de traitement visuel de marque) et le sélecteur multi-immeubles assignés de l'écran Administration (`Combobox`/`Command` shadcn tel quel).

## Do's and Don'ts

| Do | Don't |
| --- | --- |
| Fond `background` chaleureux, jamais blanc pur | Fond blanc froid façon logiciel comptable |
| `tampon` réservé à l'approbation/action positive | `tampon` pour la navigation ou le chrome |
| Badge de Confiance basse toujours avec texte, pas juste une couleur | Coder l'information uniquement par la couleur |
| Espacement généreux entre sections | Densité façon tableur pour paraître "professionnel" |
| Hériter shadcn pour tout composant non listé ici | Réinventer un composant que shadcn couvre déjà |
