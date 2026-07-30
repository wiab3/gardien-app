import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { buildings } from "@/db/schema";
import { requireBuildingAccess } from "@/lib/access";
import { AskForm } from "./ask-form";

// Story 4.1 (FR12): natural-language Q&A over a building's contracts.
export default async function AskContractsPage({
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

  const [building] = await db.select().from(buildings).where(eq(buildings.id, buildingId));

  if (!building) {
    return <p>Immeuble introuvable.</p>;
  }

  return (
    <div className="max-w-lg space-y-6">
      <h1 className="text-2xl font-semibold">Poser une question — {building.name}</h1>
      <AskForm buildingId={buildingId} />
    </div>
  );
}
