import { redirect } from "next/navigation";
import { uploadContract } from "@/lib/actions";
import { requireBuildingAccess } from "@/lib/access";

// US-001: send a contract document for a building
export default async function UploadContractPage({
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

  const action = uploadContract.bind(null, buildingId);

  return (
    <div className="max-w-lg space-y-6">
      <h1 className="text-2xl font-semibold">Envoyer un contrat</h1>
      <form action={action} className="space-y-4 rounded-lg border border-slate-200 bg-white p-6">
        <input
          type="file"
          name="file"
          accept=".pdf,.jpg,.jpeg,.png,.xlsx,.xls,.csv"
          required
          className="block w-full text-sm"
        />
        <button type="submit" className="rounded bg-tampon px-4 py-2 font-medium text-white">
          Envoyer et extraire les obligations
        </button>
      </form>
    </div>
  );
}
