import { headers } from "next/headers";
import { auth } from "@/lib/auth";

// Not building-scoped — see requireBuildingAccess (AD-6), added by Story 1.5.
// This checks Role only: "is the caller an Administrateur at all".
export async function requireAdministrateur() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session || session.user.role !== "administrateur") {
    throw new Error("Action réservée aux Administrateurs");
  }

  return session;
}
