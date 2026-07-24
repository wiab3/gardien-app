"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/db";
import { buildings, contracts, obligations, user as userTable } from "@/db/schema";
import { extractObligationsFromContract } from "@/lib/extraction";
import { auth } from "@/lib/auth";
import { requireAdministrateur } from "@/lib/access";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? "./storage/contracts";

export async function createBuilding(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const postalCode = String(formData.get("postalCode") ?? "").trim();

  if (!name || !address || !postalCode) {
    throw new Error("Nom, adresse et code postal sont requis");
  }

  await db.insert(buildings).values({ name, address, postalCode });
  revalidatePath("/");
  redirect("/");
}

// US-001: upload a contract for a building, then kick off extraction (US-002)
export async function uploadContract(buildingId: number, formData: FormData) {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    throw new Error("Aucun fichier envoyé");
  }

  await mkdir(UPLOAD_DIR, { recursive: true });
  const storagePath = path.join(UPLOAD_DIR, `${Date.now()}-${file.name}`);
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(storagePath, buffer);

  const [contract] = await db
    .insert(contracts)
    .values({ buildingId, filename: file.name, storagePath })
    .returning();

  const extracted = await extractObligationsFromContract(storagePath);

  if (extracted.length > 0) {
    await db.insert(obligations).values(
      extracted.map((o) => ({
        contractId: contract.id,
        buildingId,
        label: o.label,
        periodicity: o.periodicity,
        nextDueDate: o.nextDueDate,
        provider: o.provider,
        confidence: o.confidence,
        status: "pending_review" as const,
      })),
    );
  }

  revalidatePath(`/buildings/${buildingId}`);
  redirect(`/buildings/${buildingId}/review`);
}

// US-003: manager edits/approves extracted obligations before they hit the registry
export async function updateObligation(
  obligationId: number,
  buildingId: number,
  formData: FormData,
) {
  const label = String(formData.get("label") ?? "").trim();
  const periodicity = String(formData.get("periodicity") ?? "").trim();
  const nextDueDate = String(formData.get("nextDueDate") ?? "").trim();
  const provider = String(formData.get("provider") ?? "").trim();

  await db
    .update(obligations)
    .set({ label, periodicity, nextDueDate, provider: provider || null })
    .where(eq(obligations.id, obligationId));

  revalidatePath(`/buildings/${buildingId}/review`);
}

export async function approveObligation(obligationId: number, buildingId: number) {
  await db
    .update(obligations)
    .set({ status: "approved" })
    .where(eq(obligations.id, obligationId));

  revalidatePath(`/buildings/${buildingId}/review`);
  revalidatePath(`/buildings/${buildingId}`);
}

export async function discardObligation(obligationId: number, buildingId: number) {
  await db.delete(obligations).where(eq(obligations.id, obligationId));

  revalidatePath(`/buildings/${buildingId}/review`);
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
