import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { db } from "@/db";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg" }),
  emailAndPassword: {
    enabled: true,
  },
  user: {
    additionalFields: {
      // Server-owned (input: false): never settable by a client request, only
      // by src/scripts/provision-cabinet.ts (direct DB update after signUpEmail)
      // or a future admin-only action. `role` defaults to the least-privileged
      // value so a row is never left ambiguous between insert and patch.
      role: {
        type: ["gestionnaire", "administrateur"],
        required: true,
        input: false,
        defaultValue: "gestionnaire",
      },
      // No safe default exists (would violate the FK to `cabinets`) — stays
      // nullable at the DB level and is patched immediately after creation.
      cabinetId: {
        type: "number",
        required: false,
        input: false,
      },
    },
  },
});
