import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { user as userTable, buildings, assignments } from "@/db/schema";
import {
  createGestionnaireAccount,
  assignBuildingToGestionnaire,
  unassignBuildingFromGestionnaire,
} from "@/lib/actions";

export const dynamic = "force-dynamic";

export default async function AdministrationPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  // Silent redirect, not an error page — a non-Administrateur shouldn't even
  // know this surface exists (cf. EXPERIENCE.md "accès refusé" pattern).
  // cabinetId is nullable at the type level (additionalField, required:
  // false — see auth.ts) even though every real Administrateur always has
  // one set (patched right after signUpEmail); guard defensively rather
  // than assert, a Compte without one can't use this page regardless of role.
  if (!session || session.user.role !== "administrateur" || session.user.cabinetId == null) {
    redirect("/");
  }

  const cabinetId = session.user.cabinetId;

  const gestionnaires = await db
    .select()
    .from(userTable)
    .where(and(eq(userTable.cabinetId, cabinetId), eq(userTable.role, "gestionnaire")));

  const cabinetBuildings = await db
    .select()
    .from(buildings)
    .where(eq(buildings.cabinetId, cabinetId));

  // Only assignments on this Cabinet's Immeubles can exist for this Cabinet's
  // Gestionnaires (Server Action enforces it), so joining on buildings.cabinetId
  // is enough to scope the assigned set — no need to also filter by gestionnaire ids.
  const assignedRows = await db
    .select({ userId: assignments.userId, buildingId: assignments.buildingId })
    .from(assignments)
    .innerJoin(buildings, eq(assignments.buildingId, buildings.id))
    .where(eq(buildings.cabinetId, cabinetId));

  const assignedSet = new Set(assignedRows.map((r) => `${r.userId}-${r.buildingId}`));

  return (
    <div className="space-y-10">
      <h1 className="text-2xl font-semibold text-encre">Administration</h1>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-encre">Comptes Gestionnaire</h2>
        {gestionnaires.length === 0 ? (
          <p className="text-muted">Aucun Gestionnaire pour le moment.</p>
        ) : (
          <ul className="divide-y divide-zinc rounded-lg border border-zinc bg-surface">
            {gestionnaires.map((g) => (
              <li key={g.id} className="space-y-3 p-4 text-sm">
                <p className="font-medium text-encre">{g.email}</p>
                {cabinetBuildings.length === 0 ? (
                  <p className="text-muted">Aucun Immeuble à assigner dans ce Cabinet.</p>
                ) : (
                  <ul className="space-y-1">
                    {cabinetBuildings.map((b) => {
                      const isAssigned = assignedSet.has(`${g.id}-${b.id}`);
                      return (
                        <li key={b.id} className="flex items-center justify-between gap-3">
                          <span className="text-muted">{b.name}</span>
                          <form
                            action={
                              isAssigned
                                ? unassignBuildingFromGestionnaire.bind(null, g.id, b.id)
                                : assignBuildingToGestionnaire.bind(null, g.id, b.id)
                            }
                          >
                            <button
                              type="submit"
                              className={
                                isAssigned
                                  ? "rounded border border-danger px-3 py-1 text-danger"
                                  : "rounded bg-tampon px-3 py-1 text-white"
                              }
                            >
                              {isAssigned ? "Retirer" : "Assigner"}
                            </button>
                          </form>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-encre">Créer un Compte Gestionnaire</h2>
        <form
          action={createGestionnaireAccount}
          className="grid gap-3 rounded-lg border border-zinc bg-surface p-4"
        >
          <input
            type="email"
            name="email"
            placeholder="Email"
            required
            className="rounded border border-zinc p-2"
          />
          <input
            type="password"
            name="password"
            placeholder="Mot de passe initial"
            required
            className="rounded border border-zinc p-2"
          />
          <button
            type="submit"
            className="rounded bg-tampon px-4 py-2 font-medium text-white"
          >
            Créer
          </button>
        </form>
      </section>
    </div>
  );
}
