# PRD Quality Review — Gardien

## Overall verdict

The PRD is disciplined where it chose to be rigorous: glossary-consistent, honest about assumptions, with real trade-offs and a genuine deferred tension (`[NOTE FOR PM]` on the prospecting use case). Its central defect is that it was written as if the project were greenfield when it is not — `gardien-app` already has upload (US-001), a stubbed extraction (US-002), review (US-003), and a registry view (US-004) in the repo, and the PRD's own §4 features silently re-describe that flow without saying what already exists, what's a stub, or what to build first. For a solo builder, that omission is the one that matters most: the document that's supposed to tell William what to do next doesn't tell him the highest-priority piece (real extraction) is the only broken link in an otherwise-scaffolded chain.

## Decision-readiness — adequate

Trade-offs are named honestly where the PRD engages them: §5 states "Pas de connecteur ERP en V1 — surcouche par dépôt de fichiers uniquement," §6.2 carries a `[NOTE FOR PM]` at a real tension (the prospecting tool, "cas d'usage réel identifié mais explicitement écarté"), and SM-C1 is a genuine counter-metric ("ne pas réduire le taux d'Obligations mises « à valider » en assouplissant le seuil de Confiance pour paraître plus fluide"). The five Open Questions (§8) are actually open, not rhetorical — e.g. "Mécanisme d'authentification définitif (email + mot de passe vs magic link)" has no answer smuggled into the next sentence.

### Findings
- **critical** Build-state and priority are absent from the document a solo builder needs to act on (§4, §6.1) — the PRD lets FR-1 through FR-12 read as a flat backlog, when in fact FR-1/FR-2/FR-3–5/FR-9 already have code (see the Shape fit finding below) and the brief the PRD claims to build on states extraction is "la priorité de construction immédiate." A reader of the PRD alone cannot tell what to build next. *Fix:* see Shape fit finding — the fix is the same artifact (an "état actuel" mapping).

## Substance over theater — strong

No findings. Two personas only, and both drive real FRs (the gestionnaire's JTBDs map to FR-9/10/11; the dirigeant's risk/retention concerns motivate §7's RGPD framing and SM framing). §7's NFRs are product-specific, not boilerplate: "le nom de fichier déposé doit être traité comme non fiable (déjà signalé dans `project-context.md` comme faille actuelle à corriger, pas à reproduire)" cites an actual known defect rather than a generic "must be secure" line. The Vision (§1) is grounded in the concrete mechanic (deposit → automatic registry) rather than swappable adjectives.

## Strategic coherence — adequate

### Findings
- **medium** No build-order signal within the MVP (§6.1: "FR-1 à FR-12 — ingestion, extraction, validation, comptes & accès..., registre & pilotage..., interrogation des contrats") — all twelve FRs are presented as equally-weighted MVP scope, but the brief this PRD is meant to build on is explicit that extraction is disproportionately the critical path ("toute la crédibilité commerciale ... en dépend"). The PRD's thesis (registry-from-documents) implies FR-2 should visibly anchor the build sequence; instead the scope section flattens it into an undifferentiated FR range. *Fix:* add a short "ordre de construction" note in §6.1 sequencing FR-2 (and its dependents FR-3–5, FR-9) ahead of the net-new FR-6–8/10–12.

## Done-ness clarity — adequate

Most FRs are genuinely testable: FR-5 ("elle n'apparaît jamais dans le Registre"), FR-8 (scoped visibility by role), FR-9 (sort order specified). The PRD is disciplined about avoiding vague adjectives — no "gracefully," no "user-friendly" found anywhere in §4 or §7.

### Findings
- **high** FR-2 defines Confiance as binary ("haute/basse") but never specifies what determines which bucket an extraction falls into (§4.2). This is the single invariant the PRD calls "non négociable" (Confiance basse → jamais auto-approuvée), and it is also the exact mechanism `extraction.ts` currently stubs out with a hardcoded `confidence: "low"` value — i.e. the real criterion has never been decided, product-side or code-side. *Fix:* add at minimum a product-level rule for what counts as low confidence (e.g., missing required field, OCR/parse uncertainty above a stated bound, extraction not corroborated by a second pass) so downstream implementation of US-002 has something to satisfy.
- **low** FR-10's cadence is "hebdomadaire" with no day/time specified, and no `[ASSUMPTION]` tag covers it (§4.5) — every other soft parameter in this FR (the 30-day window) got an assumption tag; the send-day did not. *Fix:* either tag it as an assumption or state a default (e.g. "chaque lundi matin").

## Scope honesty — adequate

The Assumptions Index (§9) round-trips cleanly against the five inline `[ASSUMPTION]` tags — no drift, nothing indexed that isn't inline and vice versa. The `[NOTE FOR PM]` is placed at a real tension, not a safe checkpoint. Non-Goals (§5) does real work distinguishing "Gardien ne remplace pas l'ERP comptable" from the deferred V2 items.

### Findings
- **low** §5 (Non-objectifs explicites) and §6.2 (Out of Scope pour le MVP) largely restate the same four exclusions (no relances auto, no inventaire, no import auto, no ERP connector) under two different headings. Not wrong, just redundant — a reader has to check both to be sure nothing diverges between them. *Fix:* merge into one list, or make §6.2 explicitly "= §5 plus the following MVP-specific cuts" and only list the delta.

## Downstream usability — adequate

The Glossary (§3) is used consistently: `Obligation`, `Immeuble`, `Contrat`, `Registre`, `Compte`, `Rôle` all carry the same capitalization and meaning everywhere they're used in §4–§10, and cross-references to the addendum ("V2, voir addendum" in §4.1; "voir addendum" in §6.2/§8) all resolve to content that's actually there.

### Findings
- **medium** No User Journeys anywhere in the document — §2.1 gives Jobs-To-Be-Done bullets but no named-protagonist walkthrough of any flow (upload→extraction→review→registry, or the query flow in §4.6). Given this is a multi-stakeholder B2B tool (gestionnaire as daily user, dirigeant as buyer) with a real multi-step UX, the rubric's guidance is that UJs are load-bearing here, not overhead. This also limits how cleanly UX/architecture work downstream can source-extract a concrete flow. *Fix:* at least one UJ per critical flow (deposit-to-registry, and the natural-language query) with a named protagonist.
- **low** FR-12 is presented in §4.5 before FR-11 is introduced in §4.6 — the numeric sequence in reading order is …FR-9, FR-10, FR-12, FR-11, which is easy to misread as a gap or typo on a first pass (§6.1 confirms all 12 IDs exist, so it isn't one). *Fix:* renumber FR-11/FR-12 to match reading order, or add a one-line note explaining the grouping-by-theme rationale.

## Shape fit — thin

This is a brownfield project, not a greenfield one, and the PRD does not read like it knows that. `brief.md` (§"État actuel et scope de la première version") is explicit: "seule la fonctionnalité d'upload/encodage du document (US-001) est en place dans le repo. Le reste du flow prévu — extraction (US-002), review (US-003), registry (US-004) — existe en squelette mais l'extraction ... n'est encore qu'un stub. Ce n'est pas une note de bas de page." The PRD's own §0 claims it builds on the brief and `project-context.md` "sans les dupliquer," but §4.1–4.5 (FR-1, FR-2, FR-3, FR-4, FR-5, FR-9) describe upload, extraction, correction, approval, and the registry as if none of it exists yet — no reference to US-001–US-004, no distinction between what's shipped, what's a stub, and what's unbuilt.

Checking against the actual repo makes the gap concrete and uneven in a way the PRD flattens away: `uploadContract` in `src/lib/actions.ts` is a working implementation of FR-1; `extractObligationsFromContract` in `src/lib/extraction.ts` is a hardcoded stub that always returns one fake low-confidence obligation (FR-2 is entirely unbuilt); the `obligations` table in `src/db/schema.ts` only has a `status` enum of `["pending_review", "approved"]` — there is no `"rejected"` value, so FR-5 ("Rejet d'une Obligation... elle n'apparaît jamais dans le Registre") isn't representable in the current schema either. Meanwhile FR-6/7/8 (accounts & roles) have no schema or code at all — they're as "new" as FR-10/11/12. The PRD presents all twelve FRs at the same level of freshness when the actual distance-to-done ranges from "shipped" to "hardcoded fake" to "doesn't exist."

### Findings
- **critical** No brownfield/existing-code disclosure anywhere in the PRD (§4 throughout) — see analysis above. *Fix:* add an "État actuel" subsection (mirroring the brief's) that maps FR-1/2/3/4/5/9 to US-001–US-004 and states their real status (shipped / stub / schema gap for reject), and treats FR-6–8/10–12 explicitly as net-new. This single addition would also resolve the Decision-readiness and Strategic-coherence findings above, since they stem from the same missing fact.
- **medium** Absence of UJs — see Downstream usability finding; also a shape-fit signal, since a multi-stakeholder B2B tool with real UX (not a single-operator internal tool) is where the rubric treats UJs as load-bearing rather than optional.

## Mechanical notes

- **Glossary**: no drift found. Capitalized domain nouns (`Obligation`, `Immeuble`, `Contrat`, `Registre`, `Confiance`, `Compte`, `Rôle`, `Équipement technique`) are used identically everywhere they appear across §2–§10.
- **ID continuity**: FR-1–FR-12 all present, unique, no gaps (confirmed by §6.1's "FR-1 à FR-12"). One ordering quirk: FR-12 is introduced in §4.5 ahead of FR-11 in §4.6 (see Downstream usability, low).
- **Assumptions Index roundtrip**: clean. All 5 inline `[ASSUMPTION]` tags (§4.1 FR-1, §4.4 FR-6, §4.5 FR-10, §4.6 FR-11, §4.5 FR-12) are indexed in §9, and all 5 index entries appear inline. No orphans either direction.
- **UJ protagonist naming**: n/a — no UJs present in the document (see Shape fit, medium).
- **Required sections**: present for the agreed stakes (solo-builder, standalone-but-brownfield PRD) — Vision, target users, Glossary, Features w/ nested FRs, Non-Goals, MVP scope, cross-cutting constraints, Open Questions, Assumptions Index, Success Metrics. No formal "Acceptance Criteria" section, but FR-level bullets substitute adequately per rubric guidance. Missing: any "État actuel / existing implementation" section, which given the brownfield status is the one omission that matters (see Shape fit).
