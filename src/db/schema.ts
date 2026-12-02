import {
  pgTable,
  unique,
  serial,
  varchar,
  text,
  integer,
  timestamp,
  doublePrecision,
  boolean,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 40 }).notNull().unique(),
  displayName: varchar("display_name", { length: 80 }).notNull(),
  passwordHash: text("password_hash").notNull(),
  language: varchar("language", { length: 5 }).notNull().default("en"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  token: varchar("token", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  reporter: varchar("reporter", { length: 80 }).notNull().default("Citizen"),
  type: varchar("type", { length: 40 }).notNull(),
  title: varchar("title", { length: 140 }).notNull(),
  description: text("description").notNull().default(""),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  area: varchar("area", { length: 80 }).notNull().default("Pune"),
  severity: varchar("severity", { length: 10 }).notNull().default("medium"),
  status: varchar("status", { length: 20 }).notNull().default("open"),
  upvotes: integer("upvotes").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const reportVotes = pgTable(
  "report_votes",
  {
    id: serial("id").primaryKey(),
    reportId: integer("report_id")
      .notNull()
      .references(() => reports.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [unique("report_votes_report_user_uq").on(t.reportId, t.userId)],
);

export const disruptions = pgTable("disruptions", {
  id: serial("id").primaryKey(),
  kind: varchar("kind", { length: 30 }).notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description").notNull().default(""),
  severity: varchar("severity", { length: 10 }).notNull().default("medium"),
  area: varchar("area", { length: 80 }).notNull().default("Pune"),
  mode: varchar("mode", { length: 20 }).notNull().default("all"),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  source: varchar("source", { length: 120 }).notNull().default("Community"),
  active: boolean("active").notNull().default(true),
  startsAt: timestamp("starts_at").notNull().defaultNow(),
  endsAt: timestamp("ends_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const trips = pgTable("trips", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  travelerName: varchar("traveler_name", { length: 80 }).notNull(),
  shareCode: varchar("share_code", { length: 16 }).notNull().unique(),
  origin: varchar("origin", { length: 140 }).notNull(),
  destination: varchar("destination", { length: 140 }).notNull(),
  mode: varchar("mode", { length: 20 }).notNull().default("metro"),
  etaMinutes: integer("eta_minutes").notNull().default(30),
  progress: integer("progress").notNull().default(0),
  status: varchar("status", { length: 20 }).notNull().default("active"),
  lastLat: doublePrecision("last_lat"),
  lastLng: doublePrecision("last_lng"),
  sosAt: timestamp("sos_at"),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const emergencyContacts = pgTable("emergency_contacts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 80 }).notNull(),
  phone: varchar("phone", { length: 20 }).notNull(),
  relation: varchar("relation", { length: 40 }).notNull().default("Family"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type Report = typeof reports.$inferSelect;
export type Disruption = typeof disruptions.$inferSelect;
export type Trip = typeof trips.$inferSelect;
export type EmergencyContact = typeof emergencyContacts.$inferSelect;
