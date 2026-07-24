"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/db";
import {
  buildings,
  contracts,
  obligations,
  user as userTable,
  assignments,
} from "@/db/schema";
import { extractObligationsFromContract } from "@/lib/extraction";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { requireAdministrateur, requireBuildingAccess } from "@/lib/access";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? "./storage/contracts";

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

// US-001: upload a contract for a building, then kick off extraction (US-002)
export async function uploadContract(buildingId: number, formData: FormData) {
  await requireBuildingAccess(buildingId);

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
  await requireBuildingAccess(buildingId);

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
  await requireBuildingAccess(buildingId);

  await db
    .update(obligations)
    .set({ status: "approved" })
    .where(eq(obligations.id, obligationId));

  revalidatePath(`/buildings/${buildingId}/review`);
  revalidatePath(`/buildings/${buildingId}`);
}

export async function discardObligation(obligationId: number, buildingId: number) {
  await requireBuildingAccess(buildingId);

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
