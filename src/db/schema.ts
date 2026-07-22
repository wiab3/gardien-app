import {
  pgTable,
  serial,
  text,
  timestamp,
  integer,
  date,
} from "drizzle-orm/pg-core";

export const buildings = pgTable("buildings", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  postalCode: text("postal_code").notNull(),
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
});

// status: 'pending_review' -> shown for validation (US-003)
//         'approved'       -> part of the official registry (US-004)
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
  status: text("status", { enum: ["pending_review", "approved"] })
    .notNull()
    .default("pending_review"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
