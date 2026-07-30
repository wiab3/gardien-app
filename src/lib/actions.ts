"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/db";
import {
  buildings,
  contracts,
  obligations,
  user as userTable,
  assignments,
} from "@/db/schema";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { requireAdministrateur, requireBuildingAccess } from "@/lib/access";
import { enqueueContractExtraction } from "@/lib/queue";
import { sanitizeFilename } from "@/lib/filename";
import { answerQuestionAboutBuilding, type ContractsQaAnswer } from "@/lib/contracts-qa";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? "./storage/contracts";
// FR1/AC1: PDF, scan (image), or Excel. Matches the upload page's `accept` list.
const ALLOWED_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png", ".xlsx", ".xls", ".csv"];
// Matches the Server Actions `bodySizeLimit: "20mb"` (next.config) — reject
// earlier with a clear message instead of letting the framework cut it off.
const MAX_FILE_SIZE = 20 * 1024 * 1024;

// Story 1.5: cabinetId must be set from the caller's session, not left null —
// the Portefeuille (src/app/page.tsx) now filters by cabinetId, so an
// unscoped Immeuble would vanish from everyone's view immediately.
// Any authenticated Compte (Administrateur or Gestionnaire) may create one —
// nothing in the PRD/epics restricts this to Administrateur.
export async function createBuilding(formData: FormData) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.cabinetId == null) {
    throw new Error("Connexion requise");
  }

  const name = String(formData.get("name") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const postalCode = String(formData.get("postalCode") ?? "").trim();

  if (!name || !address || !postalCode) {
    throw new Error("Nom, adresse et code postal sont requis");
  }

  await db.insert(buildings).values({ name, address, postalCode, cabinetId: session.user.cabinetId });
  revalidatePath("/");
  redirect("/");
}

// Story 2.1: upload a contract for a building, then enqueue extraction (AD-3,
// Story 2.2) instead of running it inline in the Server Action.
export async function uploadContract(buildingId: number, formData: FormData) {
  await requireBuildingAccess(buildingId);

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("Aucun fichier envoyé");
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("Fichier trop volumineux (20 Mo maximum)");
  }
  if (!ALLOWED_EXTENSIONS.includes(path.extname(file.name).toLowerCase())) {
    throw new Error("Type de fichier non autorisé (PDF, scan ou Excel uniquement)");
  }

  await mkdir(UPLOAD_DIR, { recursive: true });
  // NFR3: file.name is untrusted client input. path.basename strips any
  // directory components (defeats "../../etc/..." traversal) before
  // sanitizeFilename transliterates accents and restricts characters.
  const safeName = sanitizeFilename(path.basename(file.name));
  const storagePath = path.join(UPLOAD_DIR, `${Date.now()}-${safeName}`);
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(storagePath, buffer);

  const [contract] = await db
    .insert(contracts)
    .values({ buildingId, filename: file.name, storagePath })
    .returning();

  try {
    await enqueueContractExtraction(contract.id);
  } catch {
    // Don't leave an orphaned contract row with no queued job (AC 2) —
    // roll back so the user gets a clear error and can retry the deposit.
    await db.delete(contracts).where(eq(contracts.id, contract.id));
    await unlink(storagePath).catch(() => {});
    throw new Error("Échec de l'enfilage de l'extraction, merci de réessayer");
  }

  revalidatePath(`/buildings/${buildingId}`);
  redirect(`/buildings/${buildingId}/review`);
}

// Story 4.1: not a mutation (no DB write, no revalidatePath) — an assumed
// exception to AD-1's letter ("every mutation goes through actions.ts").
// actions.ts is the project's only "use server" boundary, and this needs to
// be called directly from a client component with a captured return value
// (src/app/buildings/[id]/ask/ask-form.tsx), which a classic <form action>
// mutation doesn't give inline.
export type AskAboutBuildingContractsResult =
  | { ok: true; result: ContractsQaAnswer }
  | { ok: false; error: string };

// Post-review: errors are returned as data, not thrown — Next.js redacts the
// message of an uncaught Server Action error in production builds (generic
// "An error occurred..." + digest), which would silence exactly the French
// messages this action is designed to surface (AD-6/AC 3's "accès refusé",
// AC 2's empty-question guard). requireBuildingAccess still runs first.
export async function askAboutBuildingContracts(
  buildingId: number,
  question: string,
): Promise<AskAboutBuildingContractsResult> {
  try {
    await requireBuildingAccess(buildingId);
  } catch {
    return { ok: false, error: "Accès refusé à cet Immeuble" };
  }

  if (!question.trim()) {
    return { ok: false, error: "La question ne peut pas être vide" };
  }

  const result = await answerQuestionAboutBuilding(buildingId, question);
  return { ok: true, result };
}

// Shared by updateObligation/approveObligation/rejectObligation: reload the
// Obligation, authorize against its *real* buildingId (never a caller-supplied
// one), and use one indistinguishable error for "doesn't exist" vs "exists but
// caller has no access" so a bad id can't be used as an existence oracle.
async function loadOwnedObligation(obligationId: number) {
  if (!Number.isInteger(obligationId)) {
    throw new Error("Obligation introuvable ou accès refusé");
  }

  const [obligation] = await db.select().from(obligations).where(eq(obligations.id, obligationId));
  if (!obligation) {
    throw new Error("Obligation introuvable ou accès refusé");
  }

  try {
    await requireBuildingAccess(obligation.buildingId);
  } catch {
    throw new Error("Obligation introuvable ou accès refusé");
  }

  return obligation;
}

// Story 2.3: manager edits an extracted obligation before it hits the registry.
export async function updateObligation(obligationId: number, formData: FormData) {
  const obligation = await loadOwnedObligation(obligationId);

  if (obligation.status !== "pending_review") {
    throw new Error("Seules les Obligations à valider peuvent être modifiées");
  }

  const label = String(formData.get("label") ?? "").trim();
  const periodicity = String(formData.get("periodicity") ?? "").trim();
  const nextDueDate = String(formData.get("nextDueDate") ?? "").trim();
  const provider = String(formData.get("provider") ?? "").trim();

  if (!label || !periodicity || !nextDueDate || Number.isNaN(Date.parse(nextDueDate))) {
    throw new Error("Libellé, périodicité et échéance (date valide) sont requis");
  }

  // Status re-checked atomically with the write: if the obligation was
  // approved/discarded/edited concurrently since loadOwnedObligation's read,
  // this matches zero rows instead of silently overwriting that change.
  const [updated] = await db
    .update(obligations)
    .set({ label, periodicity, nextDueDate, provider: provider || null })
    .where(and(eq(obligations.id, obligationId), eq(obligations.status, "pending_review")))
    .returning();

  if (!updated) {
    throw new Error("Cette Obligation a été modifiée entre-temps, merci de réessayer");
  }

  revalidatePath(`/buildings/${obligation.buildingId}/review`);
}

export async function approveObligation(obligationId: number) {
  const obligation = await loadOwnedObligation(obligationId);

  const [updated] = await db
    .update(obligations)
    .set({ status: "approved" })
    .where(and(eq(obligations.id, obligationId), eq(obligations.status, "pending_review")))
    .returning();

  if (!updated) {
    throw new Error("Seules les Obligations à valider peuvent être approuvées");
  }

  revalidatePath(`/buildings/${obligation.buildingId}/review`);
  revalidatePath(`/buildings/${obligation.buildingId}`);
}

// Story 2.4: soft-reject — status change, not a delete, so the row (and the
// fact it was considered and rejected) is preserved instead of destroyed.
export async function rejectObligation(obligationId: number) {
  const obligation = await loadOwnedObligation(obligationId);

  const [updated] = await db
    .update(obligations)
    .set({ status: "rejected" })
    .where(and(eq(obligations.id, obligationId), eq(obligations.status, "pending_review")))
    .returning();

  if (!updated) {
    throw new Error("Cette Obligation a été modifiée entre-temps, merci de réessayer");
  }

  revalidatePath(`/buildings/${obligation.buildingId}/review`);
}

// Story 1.3: an Administrateur creates a Gestionnaire account, rattaché to
// their own Cabinet. requireAdministrateur() is the real enforcement point
// (AC 2) — the /administration page redirect is UX only, not protection.
export async function createGestionnaireAccount(formData: FormData) {
  const adminSession = await requireAdministrateur();

  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "").trim();

  if (!email || !password) {
    throw new Error("Email et mot de passe sont requis");
  }

  // signUpEmail cannot receive role/cabinetId (input: false, see auth.ts) —
  // patched immediately after, same pattern as provision-cabinet.ts.
  await auth.api.signUpEmail({
    body: { name: email, email, password },
  });

  await db
    .update(userTable)
    .set({ role: "gestionnaire", cabinetId: adminSession.user.cabinetId })
    .where(eq(userTable.email, email));

  revalidatePath("/administration");
}

// Story 1.4: verifies both the target Gestionnaire and the target Immeuble
// belong to the calling Administrateur's own Cabinet — this check IS AC 1
// ("des Immeubles de mon Cabinet"), not a nice-to-have on top of it.
async function assertSameCabinet(cabinetId: number, gestionnaireId: string, buildingId: number) {
  const [gestionnaire] = await db
    .select()
    .from(userTable)
    .where(
      and(
        eq(userTable.id, gestionnaireId),
        eq(userTable.role, "gestionnaire"),
        eq(userTable.cabinetId, cabinetId),
      ),
    );
  if (!gestionnaire) {
    throw new Error("Ce Compte n'est pas un Gestionnaire de votre Cabinet");
  }

  const [building] = await db
    .select()
    .from(buildings)
    .where(and(eq(buildings.id, buildingId), eq(buildings.cabinetId, cabinetId)));
  if (!building) {
    throw new Error("Cet Immeuble n'appartient pas à votre Cabinet");
  }
}

export async function assignBuildingToGestionnaire(gestionnaireId: string, buildingId: number) {
  const adminSession = await requireAdministrateur();
  if (adminSession.user.cabinetId == null) {
    throw new Error("Votre Compte n'est rattaché à aucun Cabinet");
  }

  await assertSameCabinet(adminSession.user.cabinetId, gestionnaireId, buildingId);

  await db
    .insert(assignments)
    .values({ userId: gestionnaireId, buildingId })
    .onConflictDoNothing();

  revalidatePath("/administration");
}

export async function unassignBuildingFromGestionnaire(
  gestionnaireId: string,
  buildingId: number,
) {
  const adminSession = await requireAdministrateur();
  if (adminSession.user.cabinetId == null) {
    throw new Error("Votre Compte n'est rattaché à aucun Cabinet");
  }

  await assertSameCabinet(adminSession.user.cabinetId, gestionnaireId, buildingId);

  await db
    .delete(assignments)
    .where(and(eq(assignments.userId, gestionnaireId), eq(assignments.buildingId, buildingId)));

  revalidatePath("/administration");
}
