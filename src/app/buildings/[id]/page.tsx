import Link from "next/link";
import { redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { buildings, obligations } from "@/db/schema";
import { requireBuildingAccess } from "@/lib/access";

export const dynamic = "force-dynamic";

// US-004: registry view — approved obligations only, sorted by next due date
export default async function BuildingRegistryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const buildingId = Number(id);

  try {
    await requireBuildingAccess(buildingId);
  } catch {
    redirect("/");
  }

  const [building] = await db
    .select()
    .from(buildings)
    .where(eq(buildings.id, buildingId));

  const registry = await db
    .select()
    .from(obligations)
    .where(and(eq(obligations.buildingId, buildingId), eq(obligations.status, "approved")))
    .orderBy(asc(obligations.nextDueDate));

  if (!building) {
    return <p>Immeuble introuvable.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{building.name}</h1>
          <p className="text-sm text-slate-600">
            {building.address}, {building.postalCode}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/buildings/${buildingId}/ask`}
            className="rounded border border-slate-300 px-4 py-2 text-sm font-medium"
          >
            Poser une question
          </Link>
          <a
            href={`/buildings/${buildingId}/ppt-export`}
            className="rounded border border-slate-300 px-4 py-2 text-sm font-medium"
          >
            Générer la base de PPT
          </a>
          <Link
            href={`/buildings/${buildingId}/upload`}
            className="rounded bg-tampon px-4 py-2 text-sm font-medium text-white"
          >
            Envoyer un contrat
          </Link>
        </div>
      </div>

      <table className="w-full border-collapse overflow-hidden rounded-lg border border-slate-200 bg-white text-sm">
        <thead className="bg-slate-50 text-left">
          <tr>
            <th className="p-3">Obligation</th>
            <th className="p-3">Périodicité</th>
            <th className="p-3">Prochaine échéance</th>
            <th className="p-3">Prestataire</th>
          </tr>
        </thead>
        <tbody>
          {registry.map((o) => (
            <tr key={o.id} className="border-t border-slate-200">
              <td className="p-3">{o.label}</td>
              <td className="p-3">{o.periodicity}</td>
              <td className="p-3">{o.nextDueDate}</td>
              <td className="p-3">{o.provider ?? "—"}</td>
            </tr>
          ))}
          {registry.length === 0 && (
            <tr>
              <td colSpan={4} className="p-3 text-slate-500">
                Aucune obligation validée pour cet immeuble.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
