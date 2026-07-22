"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/db";
import { buildings, contracts, obligations } from "@/db/schema";
import { extractObligationsFromContract } from "@/lib/extraction";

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
