import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, projects, cuttingLists, cuttingListDetails, machines, productionPlans, productionPlanDetails, actualOutputs, actualOutputDetails, projectProgress } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

/**
 * Project queries
 */
export async function getProjectById(projectId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getAllProjects() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(projects);
}

/**
 * Cutting list queries
 */
export async function getCuttingListsByProjectId(projectId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(cuttingLists).where(eq(cuttingLists.projectId, projectId));
}

export async function getCuttingListDetails(cuttingListId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(cuttingListDetails).where(eq(cuttingListDetails.cuttingListId, cuttingListId));
}

/**
 * Machine queries
 */
export async function getAllMachines() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(machines);
}

export async function getMachineById(machineId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(machines).where(eq(machines.id, machineId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

/**
 * Production plan queries
 */
export async function getProductionPlanByDate(planDate: Date) {
  const db = await getDb();
  if (!db) return undefined;
  const dateStr = planDate.toISOString().split('T')[0];
  const result = await db.select().from(productionPlans).where(eq(productionPlans.planDate, dateStr as any)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getProductionPlanDetails(planId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(productionPlanDetails).where(eq(productionPlanDetails.planId, planId));
}

/**
 * Actual output queries
 */
export async function getActualOutputByDate(outputDate: Date) {
  const db = await getDb();
  if (!db) return undefined;
  const dateStr = outputDate.toISOString().split('T')[0];
  const result = await db.select().from(actualOutputs).where(eq(actualOutputs.outputDate, dateStr as any)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getActualOutputDetailsByOutputId(outputId: number) {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(actualOutputDetails).where(eq(actualOutputDetails.outputId, outputId));
}

/**
 * Project progress queries
 */
export async function getProjectProgressByProjectId(projectId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(projectProgress).where(eq(projectProgress.projectId, projectId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

/**
 * All cutting lists across projects
 */
export async function getAllCuttingLists() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(cuttingLists);
}

/**
 * All production plans
 */
export async function getAllProductionPlans() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(productionPlans);
}

/**
 * All actual outputs
 */
export async function getAllActualOutputs() {
  const db = await getDb();
  if (!db) return [];
  return await db.select().from(actualOutputs);
}
