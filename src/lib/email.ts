export type DigestObligation = {
  buildingName: string;
  label: string;
  periodicity: string;
  nextDueDate: string;
  provider: string | null;
};

/**
 * TODO(FR10): replace this stub with a real email provider (SMTP/API — not
 * decided, see ARCHITECTURE-SPINE.md §Deferred) once chosen. For now, just
 * logs what would have been sent.
 */
export async function sendWeeklyDigestEmail(to: string, obligations: DigestObligation[]) {
  console.log(`[digest stub] Email à ${to} — ${obligations.length} Obligation(s) à échéance proche`, obligations);
}
