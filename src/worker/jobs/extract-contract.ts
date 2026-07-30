import { eq } from "drizzle-orm";
import type { Job } from "pg-boss";
import { db } from "@/db";
import { contracts, obligations } from "@/db/schema";
import { extractObligationsFromContract } from "@/lib/extraction";

// AD-3: job payload is an id reference only — reload everything from Drizzle.
export async function handleExtractContract(job: Job<{ contractId: number }>) {
  const { contractId } = job.data;
  if (!Number.isInteger(contractId)) {
    throw new Error(`Invalid contractId in job payload: ${JSON.stringify(job.data)}`);
  }

  const [contract] = await db.select().from(contracts).where(eq(contracts.id, contractId));
  if (!contract) {
    // Real processing failure (not "nothing found") — let pg-boss fail the job.
    throw new Error(`Contract ${contractId} not found`);
  }

  const result = await extractObligationsFromContract(contract.storagePath);

  await db.transaction(async (tx) => {
    // AD-7: persist the raw text regardless of whether obligations were found.
    await tx
      .update(contracts)
      .set({ extractedText: result.text })
      .where(eq(contracts.id, contractId));

    // AC 4: no identifiable obligation is a normal outcome, not an error — the
    // contract stays deposited with zero obligations and the job still completes.
    if (result.obligations.length === 0) {
      return;
    }

    // Idempotency: pg-boss delivers at-least-once, so a retry/redelivery of an
    // already-processed job must not duplicate obligation rows.
    const [alreadyProcessed] = await tx
      .select({ id: obligations.id })
      .from(obligations)
      .where(eq(obligations.contractId, contractId))
      .limit(1);
    if (alreadyProcessed) {
      return;
    }

    await tx.insert(obligations).values(
      result.obligations.map((o) => ({
        contractId,
        buildingId: contract.buildingId,
        label: o.label,
        periodicity: o.periodicity,
        nextDueDate: o.nextDueDate,
        provider: o.provider,
        confidence: o.confidence,
        // Never auto-approved, regardless of confidence (NFR2).
        status: "pending_review" as const,
      })),
    );
  });
}
