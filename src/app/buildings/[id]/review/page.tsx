import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { obligations } from "@/db/schema";
import { approveObligation, discardObligation, updateObligation } from "@/lib/actions";
import { requireBuildingAccess } from "@/lib/access";

// US-003: review & validate extracted obligations before they hit the registry
export default async function ReviewObligationsPage({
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

  const pending = await db
    .select()
    .from(obligations)
    .where(and(eq(obligations.buildingId, buildingId), eq(obligations.status, "pending_review")));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Obligations extraites à valider</h1>
      {pending.length === 0 && (
        <p className="text-slate-600">Rien à valider pour le moment.</p>
      )}
      <div className="space-y-4">
        {pending.map((o) => {
          const update = updateObligation.bind(null, o.id, buildingId);
          const approve = approveObligation.bind(null, o.id, buildingId);
          const discard = discardObligation.bind(null, o.id, buildingId);

          return (
            <div
              key={o.id}
              className={`rounded-lg border bg-white p-4 ${
                o.confidence === "low" ? "border-alerte" : "border-slate-200"
              }`}
            >
              {o.confidence === "low" && (
                <p className="mb-2 text-xs font-medium text-alerte">
                  ⚠ Confiance faible — à vérifier avant validation
                </p>
              )}
              <form action={update} className="grid grid-cols-2 gap-3">
                <input name="label" defaultValue={o.label} className="col-span-2 rounded border border-slate-300 p-2" />
                <input name="periodicity" defaultValue={o.periodicity} className="rounded border border-slate-300 p-2" />
                <input name="nextDueDate" type="date" defaultValue={o.nextDueDate} className="rounded border border-slate-300 p-2" />
                <input name="provider" defaultValue={o.provider ?? ""} className="col-span-2 rounded border border-slate-300 p-2" />
                <button type="submit" className="col-span-2 rounded border border-slate-300 px-3 py-1.5 text-sm">
                  Enregistrer les modifications
                </button>
              </form>
              <div className="mt-3 flex gap-2">
                <form action={approve}>
                  <button type="submit" className="rounded bg-tampon px-3 py-1.5 text-sm font-medium text-white">
                    Valider dans le registre
                  </button>
                </form>
                <form action={discard}>
                  <button type="submit" className="rounded border border-slate-300 px-3 py-1.5 text-sm">
                    Supprimer
                  </button>
                </form>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
