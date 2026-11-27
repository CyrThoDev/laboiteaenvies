import { index, integer, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createId } from "./id";

export const status = pgEnum("status", ["libre", "reserve", "achete", "offert"]);

export const people = pgTable("people", {
  id: text("id").primaryKey().$defaultFn(createId),
  name: text("name").notNull(),
  birthday: text("birthday").notNull().default(""), // "YYYY-MM-DD" ou vide
  sizes: text("sizes").notNull().default(""),
  pinHash: text("pin_hash"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const ideas = pgTable(
  "ideas",
  {
    id: text("id").primaryKey().$defaultFn(createId),
    title: text("title").notNull(),
    link: text("link").notNull().default(""),
    note: text("note").notNull().default(""),
    priceCents: integer("price_cents"),
    forId: text("for_id").notNull().references(() => people.id, { onDelete: "cascade" }),
    byId: text("by_id").notNull().references(() => people.id, { onDelete: "cascade" }),
    status: status("status").notNull().default("libre"),
    resById: text("res_by_id"),
    parts: text("parts").array().notNull().default([]),
    eventKey: text("event_key").notNull().default(""),
    offeredAt: text("offered_at"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("ideas_for_idx").on(t.forId)],
);

export const events = pgTable("events", {
  id: text("id").primaryKey().$defaultFn(createId),
  name: text("name").notNull(),
  date: text("date").notNull(), // "YYYY-MM-DD"
  forIds: text("for_ids").array().notNull(),
});

export type IdeaRow = typeof ideas.$inferSelect;
