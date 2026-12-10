import { integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

// Recettes sauvegardées (configuration complète du configurateur)
export const recipes = pgTable("recipes", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  config: jsonb("config").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Carnet de bord : fournées passées
export const journal = pgTable("journal", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  config: jsonb("config"),
  bakedAt: timestamp("baked_at").defaultNow().notNull(),
  rating: integer("rating").notNull().default(3),
  crust: integer("crust").notNull().default(3),
  crumb: integer("crumb").notNull().default(3),
  notes: text("notes").notNull().default(""),
  adjustments: text("adjustments").notNull().default(""),
  photo: text("photo"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
