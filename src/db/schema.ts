import { relations } from "drizzle-orm";
import {
  pgTable,
  serial,
  text,
  timestamp,
  integer,
  date,
  boolean,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const cabinets = pgTable("cabinets", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const buildings = pgTable("buildings", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  postalCode: text("postal_code").notNull(),
  // Nullable: no Cabinet-scoped building-creation UI exists yet (createBuilding
  // predates Cabinet/auth). Backfilled once per first provisioning — see
  // src/scripts/provision-cabinet.ts. Do not tighten to NOT NULL until
  // createBuilding is updated to require a Compte's cabinetId.
  cabinetId: integer("cabinet_id").references(() => cabinets.id, {
    onDelete: "cascade",
  }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const contracts = pgTable("contracts", {
  id: serial("id").primaryKey(),
  buildingId: integer("building_id")
    .notNull()
    .references(() => buildings.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  storagePath: text("storage_path").notNull(),
  uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
  // AD-7: raw OCR'd/read text, persisted by the extraction job (Story 2.2) so
  // contracts-qa (FR-12, later) never re-runs OCR. Null until the job runs;
  // can stay null if extraction couldn't read anything (unreadable scan).
  extractedText: text("extracted_text"),
});

// status: 'pending_review' -> shown for validation (US-003)
//         'approved'       -> part of the official registry (US-004)
//         'rejected'       -> excluded from the registry, never shown again (Story 2.4)
export const obligations = pgTable("obligations", {
  id: serial("id").primaryKey(),
  contractId: integer("contract_id")
    .notNull()
    .references(() => contracts.id, { onDelete: "cascade" }),
  buildingId: integer("building_id")
    .notNull()
    .references(() => buildings.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  periodicity: text("periodicity").notNull(),
  nextDueDate: date("next_due_date").notNull(),
  provider: text("provider"),
  confidence: text("confidence", { enum: ["high", "low"] }).notNull(),
  status: text("status", { enum: ["pending_review", "approved", "rejected"] })
    .notNull()
    .default("pending_review"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Better Auth tables (generated via `npx @better-auth/cli generate`, see
// src/lib/auth.ts for config). `role` and `cabinetId` are additionalFields
// declared with `input: false` — never settable by the client, only by
// src/scripts/provision-cabinet.ts or a future admin-only action.
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
  role: text("role", { enum: ["gestionnaire", "administrateur"] }).notNull(),
  // Nullable: Better Auth's signUpEmail cannot supply an input:false field, so
  // the row is created with cabinetId=NULL and patched immediately after by
  // src/scripts/provision-cabinet.ts. Never left null in practice — see script.
  cabinetId: integer("cabinet_id").references(() => cabinets.id, {
    onDelete: "cascade",
  }),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_userId_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("account_userId_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

// ASSIGNATION (ARCHITECTURE-SPINE.md ERD) — Compte (Gestionnaire) ↔ Immeuble.
// Consumed by requireBuildingAccess (AD-6, Story 1.5) — this story only
// manages the rows, it doesn't enforce access with them yet.
export const assignments = pgTable(
  "assignments",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    buildingId: integer("building_id")
      .notNull()
      .references(() => buildings.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("assignments_user_building_idx").on(table.userId, table.buildingId),
  ],
);

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));
