import { PgBoss } from "pg-boss";

export const EXTRACT_CONTRACT_QUEUE = "extract-contract";
export const SEND_WEEKLY_DIGEST_QUEUE = "send-weekly-digest";

// Lazy singleton: one PgBoss instance per process. Safe across the web and
// worker containers (Story 2.2, AD-5) — pg-boss is multi-master compatible,
// each process starts its own instance against the same Postgres.
let bossPromise: Promise<PgBoss> | null = null;

// Exported so the worker (Story 2.2, src/worker/index.ts) can register
// `.work(...)` on the same instance/startup logic instead of duplicating it.
export async function getBoss(): Promise<PgBoss> {
  if (!bossPromise) {
    bossPromise = (async () => {
      if (!process.env.DATABASE_URL) {
        throw new Error("DATABASE_URL is required for pg-boss");
      }
      const boss = new PgBoss(process.env.DATABASE_URL);
      // pg-boss extends EventEmitter — an "error" event with no listener
      // throws synchronously and crashes the whole process.
      boss.on("error", (err) => console.error("pg-boss error", err));
      await boss.start();
      // Required since pg-boss >=10.8: sending to a queue that hasn't been
      // created throws instead of auto-creating it.
      await boss.createQueue(EXTRACT_CONTRACT_QUEUE);
      await boss.createQueue(SEND_WEEKLY_DIGEST_QUEUE);
      return boss;
    })().catch((err) => {
      // Don't cache a permanently-rejected promise — let the next call retry
      // (e.g. after a transient DB outage recovers).
      bossPromise = null;
      throw err;
    });
  }
  return bossPromise;
}

// AD-3: Server Actions only enqueue — the extraction logic itself runs in
// src/worker/* (Story 2.2). Payload is an id reference only (Consistency
// Conventions, ARCHITECTURE-SPINE.md) — the handler reloads from Drizzle.
export async function enqueueContractExtraction(contractId: number) {
  const boss = await getBoss();
  await boss.send(EXTRACT_CONTRACT_QUEUE, { contractId });
}
