import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { user as userTable } from "@/db/schema";
import { createGestionnaireAccount } from "@/lib/actions";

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
              <li key={g.id} className="p-4 text-sm">
                {g.email}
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
