import { eq, isNull } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { cabinets, buildings, user } from "@/db/schema";

// Internal provisioning script — no public route, no Server Action (AC 3).
// Usage: tsx src/scripts/provision-cabinet.ts "<nom du cabinet>" <email> <mot de passe>
async function main() {
  const [cabinetName, email, password] = process.argv.slice(2);

  if (!cabinetName || !email || !password) {
    console.error(
      'Usage: tsx src/scripts/provision-cabinet.ts "<nom du cabinet>" <email> <mot de passe>',
    );
    process.exit(1);
  }

  const [cabinet] = await db
    .insert(cabinets)
    .values({ name: cabinetName })
    .returning();

  // signUpEmail cannot receive `role`/`cabinetId` (input: false) — it creates
  // the row with role defaulted to "gestionnaire" and cabinetId=NULL. Patched
  // immediately below via a direct DB write (see src/lib/auth.ts).
  await auth.api.signUpEmail({
    body: { name: cabinetName, email, password },
  });

  await db
    .update(user)
    .set({ role: "administrateur", cabinetId: cabinet.id })
    .where(eq(user.email, email));

  // One-time backfill: only when this is the very first Cabinet ever
  // provisioned, attach pre-existing (brownfield) Immeubles to it. Any later
  // provisioning (2nd pilot cabinet, etc.) must never touch Immeubles already
  // attached to another Cabinet — see Story 1.1 AC 2.
  const allCabinets = await db.select().from(cabinets);
  const isFirstCabinet = allCabinets.length === 1;
  if (isFirstCabinet) {
    await db
      .update(buildings)
      .set({ cabinetId: cabinet.id })
      .where(isNull(buildings.cabinetId));
  }

  console.log(`Cabinet "${cabinetName}" provisionné (id ${cabinet.id}).`);
  console.log(`Compte Administrateur créé : ${email}.`);
  if (isFirstCabinet) {
    console.log("Immeubles existants rattachés à ce Cabinet (premier provisionnement).");
  }

  // The shared `db` client (src/db/index.ts) keeps a pooled connection open,
  // which would otherwise keep this script's process alive indefinitely.
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
