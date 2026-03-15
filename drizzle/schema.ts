import {
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  decimal,
  boolean,
  date,
  json,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extended with role field for role-based access control.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin", "factory_head", "operator", "management"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Projects table - stores furniture manufacturing projects
 */
export const projects = mysqlTable("projects", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  type: mysqlEnum("type", ["kitchen", "wardrobe", "loose_furniture"]).notNull(),
  status: mysqlEnum("status", ["planning", "in_progress", "completed", "on_hold"]).default("planning").notNull(),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Project = typeof projects.$inferSelect;
export type InsertProject = typeof projects.$inferInsert;

/**
 * Machines table - stores available production machines
 */
export const machines = mysqlTable("machines", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  type: mysqlEnum("type", ["CNC1", "CNC2", "Beamsaw", "Edgebanding"]).notNull(),
  status: mysqlEnum("status", ["active", "inactive", "maintenance"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Machine = typeof machines.$inferSelect;
export type InsertMachine = typeof machines.$inferInsert;

/**
 * Cutting lists table - stores uploaded cutting list files and metadata
 */
export const cuttingLists = mysqlTable("cuttingLists", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull(),
  fileName: varchar("fileName", { length: 255 }).notNull(),
  fileUrl: text("fileUrl").notNull(),
  fileKey: text("fileKey").notNull(),
  totalSheets: int("totalSheets").notNull().default(0),
  uploadedBy: int("uploadedBy").notNull(),
  uploadedAt: timestamp("uploadedAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type CuttingList = typeof cuttingLists.$inferSelect;
export type InsertCuttingList = typeof cuttingLists.$inferInsert;

/**
 * Cutting list details - stores parsed cutting list data with machine assignments
 */
export const cuttingListDetails = mysqlTable("cuttingListDetails", {
  id: int("id").autoincrement().primaryKey(),
  cuttingListId: int("cuttingListId").notNull(),
  machineId: int("machineId").notNull(),
  sheetsRequired: int("sheetsRequired").notNull(),
  description: text("description"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type CuttingListDetail = typeof cuttingListDetails.$inferSelect;
export type InsertCuttingListDetail = typeof cuttingListDetails.$inferInsert;

/**
 * Production plans table - stores daily production plans
 */
export const productionPlans = mysqlTable("productionPlans", {
  id: int("id").autoincrement().primaryKey(),
  planDate: date("planDate").notNull(),
  status: mysqlEnum("status", ["draft", "active", "completed", "cancelled"]).default("draft").notNull(),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ProductionPlan = typeof productionPlans.$inferSelect;
export type InsertProductionPlan = typeof productionPlans.$inferInsert;

/**
 * Production plan details - stores target sheets per machine and project for a plan
 */
export const productionPlanDetails = mysqlTable("productionPlanDetails", {
  id: int("id").autoincrement().primaryKey(),
  planId: int("planId").notNull(),
  projectId: int("projectId").notNull(),
  machineId: int("machineId").notNull(),
  targetSheets: int("targetSheets").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ProductionPlanDetail = typeof productionPlanDetails.$inferSelect;
export type InsertProductionPlanDetail = typeof productionPlanDetails.$inferInsert;

/**
 * Actual outputs table - stores end-of-day actual production output records
 */
export const actualOutputs = mysqlTable("actualOutputs", {
  id: int("id").autoincrement().primaryKey(),
  outputDate: date("outputDate").notNull(),
  uploadedBy: int("uploadedBy").notNull(),
  fileUrl: text("fileUrl"),
  fileKey: text("fileKey"),
  uploadMethod: mysqlEnum("uploadMethod", ["file_upload", "manual_entry"]).notNull(),
  uploadedAt: timestamp("uploadedAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ActualOutput = typeof actualOutputs.$inferSelect;
export type InsertActualOutput = typeof actualOutputs.$inferInsert;

/**
 * Actual output details - stores actual sheets produced per machine and project
 */
export const actualOutputDetails = mysqlTable("actualOutputDetails", {
  id: int("id").autoincrement().primaryKey(),
  outputId: int("outputId").notNull(),
  projectId: int("projectId").notNull(),
  machineId: int("machineId").notNull(),
  actualSheets: int("actualSheets").notNull(),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ActualOutputDetail = typeof actualOutputDetails.$inferSelect;
export type InsertActualOutputDetail = typeof actualOutputDetails.$inferInsert;

/**
 * Project progress tracking - denormalized view for quick access to progress metrics
 */
export const projectProgress = mysqlTable("projectProgress", {
  id: int("id").autoincrement().primaryKey(),
  projectId: int("projectId").notNull().unique(),
  totalPlannedSheets: int("totalPlannedSheets").notNull().default(0),
  totalActualSheets: int("totalActualSheets").notNull().default(0),
  completionPercentage: decimal("completionPercentage", { precision: 5, scale: 2 }).notNull().default("0"),
  lastUpdated: timestamp("lastUpdated").defaultNow().onUpdateNow().notNull(),
});

export type ProjectProgress = typeof projectProgress.$inferSelect;
export type InsertProjectProgress = typeof projectProgress.$inferInsert;
