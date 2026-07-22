# gardien-app

Next.js (App Router, TypeScript) + PostgreSQL via Drizzle ORM.

## Quality checks

- Typecheck: `npm run typecheck`
- Lint: `npm run lint`
- Migrations: `npm run db:generate` then `npm run db:migrate`

## Conventions

- Server actions live in `src/lib/actions.ts`, one exported async function per action.
- DB schema in `src/db/schema.ts` (Drizzle). Run `db:generate` after any schema change to produce a migration under `drizzle/`, then `db:migrate` to apply it.
- Obligation extraction lives in `src/lib/extraction.ts` — currently a stub (US-002). Low-confidence extractions must stay `status: "pending_review"`, never auto-approved.
- Uploaded contract files are written to `UPLOAD_DIR` (default `./storage/contracts`), not committed to git.
- Pages under `src/app/buildings/[id]/` follow the flow: `upload` (US-001) → extraction (US-002) → `review` (US-003) → registry at `src/app/buildings/[id]/page.tsx` (US-004).
