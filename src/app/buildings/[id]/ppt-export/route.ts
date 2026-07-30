import { NextResponse } from "next/server";
import { and, asc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { buildings, obligations } from "@/db/schema";
import { requireBuildingAccess } from "@/lib/access";
import { sanitizeFilename } from "@/lib/filename";

// FR11: "PPT" = Plan Pluriannuel de Travaux (French co-ownership works plan),
// not a PowerPoint file. CSV export, no cost estimation (out of scope, see
// PRD §4.5) — a starting point for the regulatory PPT, not a finished one.
//
// `;` delimiter (not `,`): the target audience is French-locale Excel, where
// `,` is the decimal separator and `;` is what a direct double-click CSV
// import expects as the list separator.
function csvEscape(value: string): string {
  // A leading =/+/-/@ is interpreted as a formula by Excel/Sheets on open
  // (CSV/formula injection) — label/provider are editable free text (Story
  // 2.3), so this must be neutralized, not just quoted.
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  if (/[",;\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const buildingId = Number(id);

  try {
    await requireBuildingAccess(buildingId);
  } catch {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // requireBuildingAccess already throws if the building doesn't exist —
  // this reload is only to get `.name` for the filename, not to re-check
  // existence.
  const [building] = await db.select().from(buildings).where(eq(buildings.id, buildingId));

  const today = new Date().toISOString().slice(0, 10);
  const registry = await db
    .select()
    .from(obligations)
    .where(
      and(
        eq(obligations.buildingId, buildingId),
        eq(obligations.status, "approved"),
        // AC 1: "travaux à venir" — excludes obligations whose due date has
        // already passed, same convention as send-weekly-digest.ts.
        gte(obligations.nextDueDate, today),
      ),
    )
    .orderBy(asc(obligations.nextDueDate));

  const header = ["Obligation", "Périodicité", "Prochaine échéance", "Prestataire"];
  const rows = registry.map((o) => [o.label, o.periodicity, o.nextDueDate, o.provider ?? ""]);
  // UTF-8 BOM so Excel (the likely consumer) reads accented characters
  // correctly instead of mis-detecting the encoding.
  const csv = "\uFEFF" + [header, ...rows].map((row) => row.map(csvEscape).join(";")).join("\n");

  // Building id prefix avoids two differently-accented/punctuated building
  // names colliding on the same sanitized filename, and guarantees a
  // non-empty, identifiable filename even if the name has no ASCII-mappable
  // characters left after sanitizeFilename.
  const safeName = sanitizeFilename(building.name);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ppt-${buildingId}-${safeName}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
