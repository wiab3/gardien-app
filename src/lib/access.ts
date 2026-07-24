import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { buildings, assignments } from "@/db/schema";

// Not building-scoped — see requireBuildingAccess (AD-6), added by Story 1.5.
// This checks Role only: "is the caller an Administrateur at all".
export async function requireAdministrateur() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session || session.user.role !== "administrateur") {
    throw new Error("Action réservée aux Administrateurs");
  }

  return session;
}

// AD-6: the single entry point for any read/write scoped to one Immeuble.
// Session read internally (not passed as a `compte` arg) to match the
// convention already established by requireAdministrateur().
export async function requireBuildingAccess(buildingId: number) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    throw new Error("Connexion requise");
  }

  const [building] = await db.select().from(buildings).where(eq(buildings.id, buildingId));

  if (!building || building.cabinetId !== session.user.cabinetId) {
    throw new Error("Accès refusé à cet Immeuble");
  }

  if (session.user.role === "gestionnaire") {
    const [assignment] = await db
      .select()
      .from(assignments)
      .where(and(eq(assignments.userId, session.user.id), eq(assignments.buildingId, buildingId)));

    if (!assignment) {
      throw new Error("Accès refusé à cet Immeuble");
    }
  }

  return session;
}
