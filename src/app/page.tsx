import Link from "next/link";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { buildings } from "@/db/schema";
import { createBuilding } from "@/lib/actions";
import { LoginForm } from "./login-form";
import { LogoutButton } from "./logout-button";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <LoginForm />
      </div>
    );
  }

  const allBuildings = await db.select().from(buildings);

  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">Connecté en tant que {session.user.email}</p>
        <div className="flex items-center gap-4">
          {session.user.role === "administrateur" ? (
            <Link href="/administration" className="text-sm text-muted hover:underline">
              Administration
            </Link>
          ) : null}
          <LogoutButton />
        </div>
      </div>

      <section>
        <h1 className="mb-4 text-2xl font-semibold">Portefeuille d'immeubles</h1>
        {allBuildings.length === 0 ? (
          <p className="text-slate-600">Aucun immeuble pour le moment.</p>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
            {allBuildings.map((b) => (
              <li key={b.id} className="p-4">
                <Link href={`/buildings/${b.id}`} className="font-medium hover:underline">
                  {b.name}
                </Link>
                <p className="text-sm text-slate-600">
                  {b.address}, {b.postalCode}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold">Ajouter un immeuble</h2>
        <form action={createBuilding} className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4">
          <input name="name" placeholder="Nom de l'immeuble" required className="rounded border border-slate-300 p-2" />
          <input name="address" placeholder="Adresse" required className="rounded border border-slate-300 p-2" />
          <input name="postalCode" placeholder="Code postal" required className="rounded border border-slate-300 p-2" />
          <button type="submit" className="rounded bg-tampon px-4 py-2 font-medium text-white">
            Créer
          </button>
        </form>
      </section>
    </div>
  );
}
