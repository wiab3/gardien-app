---
name: 'Web Verification Review — Gardien Architecture Spine'
type: review
target: '_bmad-output/planning-artifacts/architecture/architecture-gardien-app-2026-07-24/ARCHITECTURE-SPINE.md'
reviewer: claude (web-verification pass)
date: '2026-07-24'
---

# Web Verification Review — Stack Table (ARCHITECTURE-SPINE.md)

## Method

For every version claim in the Stack table (lines 93–104 of the spine), I did one or more of:

1. Direct npm registry lookups (`registry.npmjs.org/<pkg>`, `/<pkg>/latest`, `/<pkg>/<version>`) to confirm the version literally exists, is not deprecated, and see what "latest" currently is.
2. Cross-checks against this repo's own `package.json` and `package-lock.json` (ground truth for "(existant)" claims — stronger than a web search for "what's installed here").
3. WebSearch + WebFetch of vendor docs / GitHub repos for the two net-new libraries (better-auth, pg-boss) to check they exist, are actively maintained, and fit the stated purpose (email+password auth with Drizzle adapter; Postgres-native job queue/scheduler).

## Overall Verdict

**No fabricated packages or nonexistent versions.** Every version string in the spine corresponds to a real, published release. The two net-new architectural decisions (better-auth for AD-2, pg-boss for AD-3) are real, current, actively maintained, and fit the stated purpose — this part of the spine was genuinely web-verified, not asserted from memory. However, the "(existant)" stack entries have precision problems: they're package.json floor versions, not what's actually locked/running, and one of them (Next.js 15.1.0) happens to be a version npm has flagged with a critical CVE. None of this is a fabrication — it reads as unverified transcription rather than a fresh check, which is exactly what this pass was asked to catch.

## Findings

### HIGH

**H-1 — Next.js 15.1.0 (the literal version cited) is npm-deprecated for a critical CVE; the spine doesn't note it.**
`registry.npmjs.org/next/15.1.0` carries a `deprecated` field: *"This version has a security vulnerability. Please upgrade to a patched version. See https://nextjs.org/blog/CVE-2025-66478 for more details."* This traces to CVE-2025-55182 (CVSS 9.5) / CVE-2025-66478, a React Server Components vulnerability disclosed December 2025 affecting the Next.js 15.1.x line, fixed only in 15.1.9+/15.1.11+. The actual installed version in this repo's `package-lock.json` is **15.5.21**, which carries no deprecation flag and postdates the fix — so the running app is not exposed. The problem is documentation accuracy: the spine states "Next.js 15.1 (existant)" with no caveat, and `package.json` still floors the range at `^15.1.0`. Anyone taking the spine literally (e.g., pinning exactly to 15.1.0, or reading it as "safe to reference this version") would be pointed at a CVE-flagged release. Recommend the spine cite the actually-locked version (15.5.21) and/or the `package.json` floor be bumped past 15.1.11 to remove the vulnerable range from being satisfiable at all.
Sources: https://registry.npmjs.org/next/15.1.0 (deprecated field), https://nextjs.org/blog/CVE-2025-66478

### MEDIUM

**M-1 — Every "(existant)" stack entry is a package.json floor, not the actually-resolved version; drift is real and untracked by the spine.**
Comparing the spine's Stack table to `package-lock.json`:

| Package | Spine / package.json floor | Actually locked (package-lock.json) |
| --- | --- | --- |
| next | 15.1.0 | **15.5.21** |
| react / react-dom | 19.0.0 | **19.2.8** |
| typescript | 5.7.0 | **5.9.3** |
| drizzle-orm | 0.38.0 | **0.38.4** |
| drizzle-kit | 0.30.0 | **0.30.6** |
| postgres | 3.4.5 | **3.4.9** |

None of this is wrong per se (caret ranges are working as designed), but the spine presents these as settled facts about "what's existant" without distinguishing "declared minimum" from "what's actually running." Given H-1, that distinction matters. Recommend either citing the locked versions or explicitly labeling the table as "package.json floor, see lockfile for resolved version."

**M-2 — TypeScript 5.7.0 was never published as a stable release; only a beta.**
`registry.npmjs.org/typescript/5.7.0` returns **404**. Per the TypeScript release history, 5.7.0 shipped only as a beta tag; the first stable release of the 5.7 line was 5.7.2 (then 5.7.3). `package.json`'s `^5.7.0` still resolves correctly today (npm doesn't require the floor to exist, and it's currently locked to 5.9.3), so nothing is functionally broken — but the spine's literal figure ("TypeScript 5.7") doesn't correspond to any installable release. Minor precision issue, not a runtime risk.

**M-3 — The TypeScript ecosystem has already moved two majors past what's in this stack, and the spine gives no forward note.**
As of this review, TypeScript's own npm `latest` is **7.0.2**. TypeScript 6.0 (March 2026) was announced as the last JavaScript-based release; TypeScript 7.0 (shipped July 8, 2026 — 16 days before this spine) is a full rewrite in Go with reported 8–12x build speedups, and the 5.x line (what this repo runs, locked at 5.9.3) is not slated for further feature work, patch-only at best. This doesn't block V1 — brownfield code doesn't need to chase the latest compiler — but it's a fast-moving, high-impact ecosystem shift that a "reality-checked" architecture doc dated 2026-07-24 should at least flag as a forward-looking consideration (tooling compatibility, eventual migration cost), and it wasn't mentioned.
Sources: https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/, https://github.com/microsoft/typescript-go

### LOW / INFORMATIONAL

**L-1 — better-auth ^1.6.24 and pg-boss ^12.26.1: versions confirmed real, and the spine's "vérifié npm, 2026-07-24" claim checks out.**
Both exact versions exist on the npm registry with valid tarballs/shasums (`registry.npmjs.org/better-auth/1.6.24`, `registry.npmjs.org/pg-boss/12.26.1`). Current `latest` at time of this review is one patch ahead in both cases (better-auth 1.6.25, pg-boss 12.26.2/12.26.1-per-search-index) — consistent with a same-day check plus a patch landing shortly after. Caret ranges pick up the newer patch automatically; no action needed.

**L-2 — better-auth fits AD-2's stated purpose.** Confirmed an official, core-team-maintained Drizzle ORM adapter (`@better-auth/drizzle-adapter`, `provider: "pg"` for Postgres) and native email+password support (`emailAndPassword.enabled: true`, with email verification / password reset flows built in). ~29k GitHub stars, 7,100+ commits, active issue tracker, 4.7M+ weekly npm downloads as of July 2026 — clearly not a toy or abandoned project.
Sources: https://www.better-auth.com/docs/adapters/drizzle, https://www.better-auth.com/docs/authentication/email-password, https://github.com/better-auth/better-auth

**L-3 — pg-boss fits AD-3's stated purpose.** Confirmed as a Postgres-native job queue using `SKIP LOCKED`, explicitly supporting cron scheduling (needed for FR-10's weekly digest) and durable job queues (needed for FR-2's async extraction) with no Redis dependency — matching AD-3's rationale exactly. Actively maintained (timgit/pg-boss, 1,600+ commits, ongoing CI, companion `@pg-boss/dashboard` and `@pg-boss/proxy` packages, several hundred thousand weekly downloads).
Sources: https://github.com/timgit/pg-boss, https://www.npmjs.com/package/pg-boss

**L-4 — Noteworthy event the spine missed: Vercel acquired Better Auth on 2026-07-07, 17 days before this spine was written.** Vercel's announcement commits to keeping it MIT-licensed, framework-agnostic, and under the existing team's independent governance ("remains free and open source under MIT... team continues to lead development with the same open contribution model"). This is net-positive for AD-2 (signals longevity/backing) but is exactly the kind of very-recent, materially relevant fact a genuine web-verification pass should have surfaced, and it wasn't mentioned in the spine. Worth a one-line acknowledgment plus light monitoring for any roadmap shift now that a hosting vendor owns the project.
Source: https://vercel.com/blog/vercel-acquires-better-auth

**L-5 — The six "(existant)" versions were verifiable as ground truth against this repo, and did match.** All six (next 15.1.0, react/react-dom 19.0.0, typescript 5.7.0, drizzle-orm 0.38.0, drizzle-kit 0.30.0, postgres 3.4.5) match `package.json`'s declared dependency ranges exactly. This is a stronger check than a web search for "what does this app use," and it passes — no fabrication in the base numbers themselves, only in the precision/staleness noted in M-1.

**L-6 — Drizzle ORM/Kit are pre-1.0 and approaching a 1.0 release.** Official changelogs reference a `v1.0.0-beta` series for both drizzle-orm and drizzle-kit. The 0.38/0.30 versions in this stack are several minors behind current npm `latest` (drizzle-orm 0.45.2, drizzle-kit 0.31.10) and pre-1.0 packages can carry breaking changes across minors. Not urgent for V1, but worth tracking before any dependency bump, especially for drizzle-kit's CLI/config surface which has shifted across 0.x releases historically.

## Severity Counts

| Severity | Count |
| --- | --- |
| High | 1 |
| Medium | 3 |
| Low / Informational | 6 |

## Bottom Line

AD-2 (better-auth) and AD-3 (pg-boss) — the two actual net-new technology decisions in this spine — hold up under independent web verification: real packages, current versions, active maintenance, correct fit for purpose. The weak point is the "(existant)" stack table: it's accurate as a transcription of `package.json` floors but wasn't reality-checked against what's actually running (`package-lock.json`) or against npm's own deprecation metadata, which is how a CVE-flagged version number (Next.js 15.1.0) ended up committed to an architecture doc dated the same day this review was requested. Recommend a small follow-up edit to the spine's Stack table before treating it as final.
