export type ExtractedObligation = {
  label: string;
  periodicity: string;
  nextDueDate: string; // YYYY-MM-DD
  provider: string | null;
  confidence: "high" | "low";
};

/**
 * TODO(US-002): replace this stub with a real extraction pipeline
 * (OCR for scans + LLM parsing) that reads `storagePath` and returns
 * the obligations found in the contract. Low-confidence extractions
 * must be flagged so they go through manual review (see US-003)
 * instead of being auto-committed to the registry.
 */
export async function extractObligationsFromContract(
  storagePath: string,
): Promise<ExtractedObligation[]> {
  void storagePath;

  return [
    {
      label: "Visite obligatoire ascenseur",
      periodicity: "annuelle",
      nextDueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30)
        .toISOString()
        .slice(0, 10),
      provider: "À confirmer",
      confidence: "low",
    },
  ];
}
