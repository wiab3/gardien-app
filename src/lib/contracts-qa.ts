import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { contracts } from "@/db/schema";

export type ContractsQaAnswer = {
  answer: string;
  sourceContractFilename: string | null;
};

/**
 * TODO(FR12): replace with a real LLM call once a provider is chosen
 * (Deferred, ARCHITECTURE-SPINE.md). Until then, this stub still applies
 * AD-4 (full persisted context, no RAG/vector index) and AD-7 (reads only
 * `extractedText`, never re-runs OCR) — only the final "ask the LLM" step
 * is faked. The one invariant it must get right even as a stub is AC 2:
 * never invent an answer when no Contract has extracted text.
 */
export async function answerQuestionAboutBuilding(
  buildingId: number,
  question: string,
): Promise<ContractsQaAnswer> {
  void question;

  // Post-review: ordered by id so `firstContract` below is deterministic
  // (Postgres row order is otherwise incidental) — same convention as the
  // Registry's own ordered query.
  const buildingContracts = await db
    .select()
    .from(contracts)
    .where(eq(contracts.buildingId, buildingId))
    .orderBy(asc(contracts.id));

  // Post-review: `.trim()` excludes a Contract whose extraction produced an
  // empty/whitespace-only string, not just `null` — an empty string is not
  // "information found" any more than a null one is (AC 2's invariant).
  const withText = buildingContracts.filter(
    (contract): contract is typeof contract & { extractedText: string } =>
      contract.extractedText != null && contract.extractedText.trim() !== "",
  );

  if (withText.length === 0) {
    return {
      answer: "Aucune information trouvée dans les Contrats de cet Immeuble.",
      sourceContractFilename: null,
    };
  }

  // AD-4: the full persisted text of every Contract is concatenated into the
  // context a real LLM call would receive — materialized here even though
  // this stub doesn't reason over it yet, so swapping in a real provider
  // later only changes the final step, not the context-gathering above it.
  const context = withText.map((contract) => contract.extractedText).join("\n\n---\n\n");
  void context;

  const [firstContract] = withText;
  return {
    answer:
      "Réponse factice (stub FR-12) — à remplacer par un vrai appel LLM une fois le fournisseur choisi.",
    sourceContractFilename: firstContract.filename,
  };
}
