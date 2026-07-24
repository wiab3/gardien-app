# Spine Pair Review — Gardien

## Overall verdict

The spine pair is well-disciplined where it counts most: both PRD user journeys are inherited verbatim with full climax/failure-path structure, every design token resolves cleanly with no missing hex values, and the file scope carefully honors the visual/behavioral split (DESIGN.md never encodes behavior, EXPERIENCE.md never re-specifies color/radius values). It is not broken, but it is not a clean source-extract either: three components referenced in EXPERIENCE.md have no visual spec in DESIGN.md — one of them (the PPT export button) is a genuine ambiguity because the Do's/Don'ts rule forbids the one button style that would otherwise be the obvious default — and two full IA surfaces (Connexion, Administration) carry zero entries in the State Patterns table. A downstream consumer building those three surfaces will have to invent decisions the spine should have committed to.

## 1. Flow coverage — strong

Checked: PRD §2.2 defines exactly two UJs (UJ-1 Marc, UJ-2 Léa). EXPERIENCE.md frontmatter `sources` cites the PRD correctly (line 7).

- UJ-1 "Marc dépose un contrat et Gardien en extrait l'obligation." — verbatim match (PRD line 37, EXPERIENCE.md line 104). Named protagonist (Marc), 6 numbered steps, explicit **Climax** (step 4), explicit **Cas limite** failure path (step 6, scan illisible).
- UJ-2 "Léa répond en direct à un copropriétaire au téléphone." — verbatim match (PRD line 45, EXPERIENCE.md line 115). Named protagonist (Léa), 5 numbered steps, explicit **Climax** (step 4), explicit **Cas limite** (step 5, aucune information trouvée).
- A third flow ("Flow 3 — Un Administrateur intègre un nouveau Gestionnaire") is present at EXPERIENCE.md line 125 but correctly *not* labeled as a UJ — it's sourced from epics.md Story 1.3/1.4 rather than the PRD's JTBD list, and doesn't misrepresent itself as PRD-derived. Not a miss.

No misses. Both PRD-sourced flows are fully structured.

## 2. Token completeness — strong

Checked: full frontmatter token set against every `{path.to.token}` reference in DESIGN.md prose.

- Colors (11 tokens: `background`, `surface`, `encre`, `muted`, `zinc`, `tampon`, `tampon-foreground`, `alerte`, `alerte-foreground`, `danger`, `danger-foreground`) — all carry hex values (DESIGN.md lines 8–18). None missing.
- Typography (5 tokens: `display`, `heading`, `body`, `label`, `muted`), `rounded` (4), `spacing` (7) — all defined.
- Every `{colors.*}` and `{rounded.*}` reference in the Components frontmatter block (lines 61–87) and in prose (lines 135–141) resolves to a token defined in the same frontmatter. Cross-checked: `{colors.tampon}`, `{colors.tampon-foreground}`, `{colors.danger}`, `{colors.danger-foreground}`, `{colors.alerte}`, `{colors.alerte-foreground}`, `{colors.zinc}`, `{colors.muted}`, `{colors.surface}`, `{rounded.md}`, `{rounded.lg}`, `{rounded.full}` — all present, all resolve.

No misses. Minor observation (not a defect): `spacing` tokens (`1`–`8`, `section-gap`) are defined but never referenced via `{spacing.*}` path notation anywhere in prose — Layout & Spacing (line 121–123) describes the scale narratively instead. Harmless since the section still documents the base-4 rule and the 48px section-gap value directly.

## 3. Component coverage — thin

Checked: every component name in DESIGN.md Components (lines 133–142) and frontmatter `components:` block, cross-referenced against EXPERIENCE.md Component Patterns table (lines 49–56).

Covered with real behavioral + visual rules on both sides: `file-drop-zone`, `qa-answer-card` (as the answer sub-element), `button-primary`/`button-destructive` (via the Obligation row), `badge-confidence-low`. Covered as explicit shadcn-inherit-unstyled: "Ligne du Registre" (DESIGN.md line 142) and the Administration multi-building selector (DESIGN.md line 142, "`Combobox`/`Command` shadcn tel quel" ↔ EXPERIENCE.md line 55 "Sélecteur d'Immeuble assignés").

Misses:
- **"Ligne d'Obligation « à valider »"** (EXPERIENCE.md line 52) — the row container itself has no DESIGN.md entry and is not covered by the shadcn-inherit catch-all (line 142 lists "formulaires, dialogues, menus, toasts, la ligne du Registre..." — this row is conspicuously absent from that list, even though the sibling "Ligne du Registre" is explicitly named). Its sub-elements (badge, buttons) are specified, but the row's own background/border/layout treatment is not. Medium severity — a story-dev consumer can probably infer "inherit shadcn list item" but the spine doesn't say so.
- **"Panneau Interrogation des contrats"** (EXPERIENCE.md line 54) — the panel container (question field + button) has no DESIGN.md visual entry; only its `qa-answer-card` sub-component is specified. Medium severity, same reasoning as above.
- **"Bouton « Exporter la base de PPT »"** (EXPERIENCE.md line 56) — no DESIGN.md entry at all, and none of the shadcn-inherit list. This is the most consequential miss: DESIGN.md's Do's/Don'ts (line 149) explicitly forbids using `tampon`/`button-primary` for anything but approval actions, and `button-destructive` clearly doesn't fit an export action either. DESIGN.md defines no third button variant (no `button-secondary`/neutral). A downstream builder has no committed answer for what this very concrete, named button (FR-11) looks like. **High severity** — this is a load-bearing gap, not a nitpick.

Fix: add a "Ligne d'Obligation" row to DESIGN.md Components (or explicitly fold it into the shadcn-inherit list alongside "Ligne du Registre"); same for the Interrogation panel container; and either define a `button-secondary`/neutral token+component for the PPT export action, or explicitly state it inherits shadcn's default (non-branded) button.

## 4. State coverage — thin

Checked: every IA surface (EXPERIENCE.md lines 21–27) against the State Patterns table (lines 58–69).

- **Connexion** (line 23) — zero rows in State Patterns. No error state (invalid credentials), no loading state during authentication. This is a real, user-facing surface (FR-6) with a form — its failure mode is unaddressed.
- **Administration** (line 27) — zero rows in State Patterns. No empty state (no Gestionnaire accounts yet), no error state for account creation, no loading state. Administration is a full CRUD surface (Epic 1, Story 1.3/1.4) with no state coverage at all.
- **Fiche Immeuble / dépôt** — UJ-1's cas limite (line 113) covers a post-extraction failure (scan illisible) but there is no State Patterns row for an *upload-time* failure (oversized file, wrong format, storage error) on the `file-drop-zone` itself — the entry point of the entire product (FR-1). Given the codebase's own recent history around upload body-size limits, this is a plausible real failure mode left unaddressed.
- **Validation des extractions** (line 26, a distinct IA surface reached "depuis la Fiche Immeuble, ou notification") — no explicit row for its own empty state (nothing pending review). It's arguably implied by "Registre vide" (line 66) but that row is scoped to the Registre, not the Validation queue — these are different surfaces per the IA table.

Covered well: Portefeuille (loading + empty), Fiche Immeuble (loading, extraction-in-progress, no-obligation-found, registre-vide), Interrogation (no-answer-found), cross-cutting access-denied, and the digest's "nothing to report" non-state. Accessibility floor's `aria-live` note (line 85) is a nice implicit coupling to the Interrogation state row.

Fix: add State Patterns rows for Connexion (auth error) and Administration (empty/error), and either an explicit upload-failure state for the drop zone or a note that it's out of scope for V1.

## 5. Visual reference coverage — expected, as documented

Checked: `mockups/`, `wireframes/`, `imports/` under the ux-designs folder.

- `imports/` exists but is empty.
- `mockups/` and `wireframes/` do not exist.

This matches the expected Fast-path behavior (creative tools skipped) and is not a defect.

## 6. Bloat & overspecification — strong

Both files are lean relative to their scope. The visual/behavioral split is respected consistently: EXPERIENCE.md explicitly defers to DESIGN.md for color/spec details ("Comportemental. Les specs visuelles vivent dans `DESIGN.md.Components`," line 47; "Le contraste visuel vit dans `DESIGN.md`," line 79) rather than duplicating them. `[ASSUMPTION]` tags are used sparingly and only where genuinely undecided. One minor, low-severity redundancy: DESIGN.md's "Interdit" bullet (line 109) restates the Do's/Don'ts table (lines 146–152) almost 1:1 — reinforcement rather than harmful bloat, no action needed.

## 7. Inheritance discipline — adequate

- UJ names verbatim from PRD: confirmed exact string match for both UJ-1 and UJ-2 (see §1).
- Component names identical across files: mostly clean (`File drop zone`, `button-primary`, `button-destructive`, `badge-confidence-low` referenced consistently). Two minor drifts, low severity: DESIGN.md's "sélecteur multi-immeubles de l'écran Administration" (line 142) vs. EXPERIENCE.md's "Sélecteur d'Immeuble assignés (Administrateur)" (line 55) — same component, non-identical label; an automated exact-name matcher would miss the link even though a human reader won't.
- Token references resolve to DESIGN.md tokens by name: confirmed clean in §2, no dangling references.

## 8. Shape fit — adequate

- **EXPERIENCE.md**: all required default sections present — Foundation (15), Information Architecture (19), Voice and Tone (33), Component Patterns (45), State Patterns (58), Interaction Primitives (71), Accessibility Floor (77), Key Flows (102) — plus both triggered sections, Responsive & Platform (87) and Inspiration & Anti-patterns (95). Full compliance.
- **DESIGN.md**: canonical order is Brand & Style, Colors, Typography, Layout & Spacing, Elevation & Depth, Shapes, Components, Do's and Don'ts. Actual header sequence is Brand & Style (90) → Typography (111) → Layout & Spacing (121) → Elevation & Depth (125) → Shapes (129) → Components (133) → Do's and Don'ts (144) — **there is no standalone `## Colors` header**. All eleven color tokens are fully documented with hex + rationale, but as bullets nested inside Brand & Style (lines 100–107) rather than as their own canonical section. Content-complete, structurally non-conformant. Medium severity: a consumer or tool that walks DESIGN.md by canonical section name (e.g., "read the Colors section") won't find one — it has to know to look inside Brand & Style instead.

Fix: promote the color bullet list (lines 100–107) to its own `## Colors` section, or explicitly note in Brand & Style that Colors is intentionally merged for this spine.

## Mechanical notes

- Cross-doc reference integrity outside the two spines checked out clean: EXPERIENCE.md frontmatter `sources` (lines 6–9) cites `prd.md`, `addendum.md`, `ARCHITECTURE-SPINE.md`, and `epics.md`, all of which exist. In-prose citations resolve: AD-3 and AD-6 exist in ARCHITECTURE-SPINE.md; Story 1.3, Story 1.4, Story 3.1, and Epic 1 all exist in epics.md; PRD §2.2, §8.6 exist in prd.md.
- Finding counts by severity: 1 high (PPT export button styling, §3), 3 medium (Obligation-row + Interrogation-panel visual specs §3; Connexion/Administration state gaps §4; missing Colors section §8), remainder low/informational (spacing tokens unreferenced §2, minor naming drift §7, Do's/Don'ts duplication §6).
