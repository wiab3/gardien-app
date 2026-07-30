import { and, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import { buildings, obligations, user } from "@/db/schema";
import { getAccessibleBuildingIds } from "@/lib/access";
import { sendWeeklyDigestEmail } from "@/lib/email";

// FR10: no request context here (cron-triggered, not enqueued from a
// Server Action) — recomputes accessible buildings per Compte via the same
// shared AD-6 rule (getAccessibleBuildingIds) src/app/page.tsx uses per
// session, just passing the reloaded row instead of a session.
export async function handleSendWeeklyDigest() {
  const today = new Date().toISOString().slice(0, 10);
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const accounts = await db.select().from(user);

  for (const u of accounts) {
    try {
      if (u.cabinetId == null) {
        continue;
      }

      const buildingIds = await getAccessibleBuildingIds({ id: u.id, role: u.role, cabinetId: u.cabinetId });
      if (buildingIds.length === 0) {
        // AC 3 — also avoids inArray([]) producing invalid SQL ("IN ()").
        continue;
      }

      const items = await db
        .select({
          buildingName: buildings.name,
          label: obligations.label,
          periodicity: obligations.periodicity,
          nextDueDate: obligations.nextDueDate,
          provider: obligations.provider,
        })
        .from(obligations)
        .innerJoin(buildings, eq(obligations.buildingId, buildings.id))
        .where(
          and(
            eq(obligations.status, "approved"),
            inArray(obligations.buildingId, buildingIds),
            gte(obligations.nextDueDate, today),
            lte(obligations.nextDueDate, in30Days),
          ),
        );

      if (items.length === 0) {
        continue;
      }

      await sendWeeklyDigestEmail(u.email, items);
    } catch (err) {
      // One Compte's failure must not silently skip every account after it.
      console.error(`[digest] failed for ${u.email}`, err);
    }
  }
}
