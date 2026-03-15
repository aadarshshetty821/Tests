import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import {
  getAllProjects,
  getProjectById,
  getCuttingListsByProjectId,
  getCuttingListDetails,
  getAllMachines,
  getProductionPlanByDate,
  getProductionPlanDetails,
  getActualOutputByDate,
  getActualOutputDetailsByOutputId,
  getProjectProgressByProjectId,
} from "./db";
import { getDb } from "./db";
import {
  projects,
  cuttingLists,
  cuttingListDetails,
  machines,
  productionPlans,
  productionPlanDetails,
  actualOutputs,
  actualOutputDetails,
  projectProgress,
  InsertProject,
  InsertCuttingList,
  InsertCuttingListDetail,
  InsertProductionPlan,
  InsertProductionPlanDetail,
  InsertActualOutput,
  InsertActualOutputDetail,
} from "../drizzle/schema";
import { eq } from "drizzle-orm";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  /**
   * Projects Router
   */
  projects: router({
    list: protectedProcedure.query(async () => {
      return await getAllProjects();
    }),

    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return await getProjectById(input.id);
      }),

    create: protectedProcedure
      .input(
        z.object({
          name: z.string().min(1),
          description: z.string().optional(),
          type: z.enum(["kitchen", "wardrobe", "loose_furniture"]),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");

        const newProject: InsertProject = {
          name: input.name,
          description: input.description,
          type: input.type,
          createdBy: ctx.user!.id,
        };

        const result = await db.insert(projects).values(newProject);
        const projectId = typeof result === 'object' && 'insertId' in result ? result.insertId : (result as any)[0];

        // Create project progress record
        if (typeof projectId === 'number') {
          await db.insert(projectProgress).values({
            projectId,
            totalPlannedSheets: 0,
            totalActualSheets: 0,
            completionPercentage: "0",
          });
        }

        return { id: projectId, ...newProject };
      }),

    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          name: z.string().optional(),
          description: z.string().optional(),
          status: z.enum(["planning", "in_progress", "completed", "on_hold"]).optional(),
        })
      )
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");

        const updateData: Record<string, any> = {};
        if (input.name) updateData.name = input.name;
        if (input.description) updateData.description = input.description;
        if (input.status) updateData.status = input.status;

        await db.update(projects).set(updateData).where(eq(projects.id, input.id));
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");

        await db.delete(projects).where(eq(projects.id, input.id));
        return { success: true };
      }),
  }),

  /**
   * Cutting Lists Router
   */
  cuttingLists: router({
    listByProject: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .query(async ({ input }) => {
        return await getCuttingListsByProjectId(input.projectId);
      }),

    getDetails: protectedProcedure
      .input(z.object({ cuttingListId: z.number() }))
      .query(async ({ input }) => {
        return await getCuttingListDetails(input.cuttingListId);
      }),

    create: protectedProcedure
      .input(
        z.object({
          projectId: z.number(),
          fileName: z.string(),
          fileUrl: z.string(),
          fileKey: z.string(),
          details: z.array(
            z.object({
              machineId: z.number(),
              sheetsRequired: z.number(),
              description: z.string().optional(),
            })
          ),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");

        // Calculate total sheets
        const totalSheets = input.details.reduce((sum, detail) => sum + detail.sheetsRequired, 0);

        // Create cutting list
        const newCuttingList: InsertCuttingList = {
          projectId: input.projectId,
          fileName: input.fileName,
          fileUrl: input.fileUrl,
          fileKey: input.fileKey,
          totalSheets,
          uploadedBy: ctx.user!.id,
        };

        const result = await db.insert(cuttingLists).values(newCuttingList);
        const cuttingListId = typeof result === 'object' && 'insertId' in result ? result.insertId : (result as any)[0];

        // Create cutting list details
        for (const detail of input.details) {
          const newDetail: InsertCuttingListDetail = {
            cuttingListId,
            machineId: detail.machineId,
            sheetsRequired: detail.sheetsRequired,
            description: detail.description,
          };
          await db.insert(cuttingListDetails).values(newDetail);
        }

        // Update project progress
        const progress = await getProjectProgressByProjectId(input.projectId);
        if (progress) {
          const newTotalPlanned = (progress.totalPlannedSheets || 0) + totalSheets;
          const completionPercentage =
            newTotalPlanned > 0
              ? ((progress.totalActualSheets || 0) / newTotalPlanned * 100).toFixed(2)
              : "0";

          await db
            .update(projectProgress)
            .set({
              totalPlannedSheets: newTotalPlanned,
              completionPercentage,
            })
            .where(eq(projectProgress.projectId, input.projectId));
        }

        return { id: cuttingListId, totalSheets };
      }),
  }),

  /**
   * Machines Router
   */
  machines: router({
    list: protectedProcedure.query(async () => {
      return await getAllMachines();
    }),

    create: protectedProcedure
      .input(
        z.object({
          name: z.string().min(1),
          type: z.enum(["CNC1", "CNC2", "Beamsaw", "Edgebanding"]),
        })
      )
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");

        const newMachine = {
          name: input.name,
          type: input.type,
        };

        const result = await db.insert(machines).values(newMachine);
        const machineId = typeof result === 'object' && 'insertId' in result ? result.insertId : (result as any)[0];
        return { id: machineId, ...newMachine };
      }),
  }),

  /**
   * Production Plans Router
   */
  productionPlans: router({
    getByDate: protectedProcedure
      .input(z.object({ date: z.date() }))
      .query(async ({ input }) => {
        return await getProductionPlanByDate(input.date);
      }),

    getDetails: protectedProcedure
      .input(z.object({ planId: z.number() }))
      .query(async ({ input }) => {
        const details = await getProductionPlanDetails(input.planId);
        // Enrich with project and machine names
        const db = await getDb();
        if (!db) return details;

        return Promise.all(
          details.map(async (detail) => {
            const project = await getProjectById(detail.projectId);
            const machine = await db
              .select()
              .from(machines)
              .where(eq(machines.id, detail.machineId))
              .limit(1);

            return {
              ...detail,
              projectName: project?.name,
              machineName: machine[0]?.name,
            };
          })
        );
      }),

    create: protectedProcedure
      .input(
        z.object({
          planDate: z.date(),
          details: z.array(
            z.object({
              projectId: z.number(),
              machineId: z.number(),
              targetSheets: z.number(),
            })
          ),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");

        // Create production plan
        const newPlan: InsertProductionPlan = {
          planDate: input.planDate.toISOString().split("T")[0] as any,
          createdBy: ctx.user!.id,
          status: "draft",
        };

        const result = await db.insert(productionPlans).values(newPlan);
        const planId = typeof result === 'object' && 'insertId' in result ? result.insertId : (result as any)[0];

        // Create plan details
        for (const detail of input.details) {
          const newDetail: InsertProductionPlanDetail = {
            planId,
            projectId: detail.projectId,
            machineId: detail.machineId,
            targetSheets: detail.targetSheets,
          };
          await db.insert(productionPlanDetails).values(newDetail);
        }

        return { id: planId, planDate: input.planDate };
      }),

    updateStatus: protectedProcedure
      .input(
        z.object({
          planId: z.number(),
          status: z.enum(["draft", "active", "completed", "cancelled"]),
        })
      )
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");

        await db
          .update(productionPlans)
          .set({ status: input.status })
          .where(eq(productionPlans.id, input.planId));

        return { success: true };
      }),
  }),

  /**
   * Actual Outputs Router
   */
  actualOutputs: router({
    getByDate: protectedProcedure
      .input(z.object({ date: z.date() }))
      .query(async ({ input }) => {
        return await getActualOutputByDate(input.date);
      }),

    getDetails: protectedProcedure
      .input(z.object({ outputId: z.number() }))
      .query(async ({ input }) => {
        const details = await getActualOutputDetailsByOutputId(input.outputId);
        const db = await getDb();
        if (!db) return details;

        return Promise.all(
          details.map(async (detail) => {
            const project = await getProjectById(detail.projectId);
            const machine = await db
              .select()
              .from(machines)
              .where(eq(machines.id, detail.machineId))
              .limit(1);

            return {
              ...detail,
              projectName: project?.name,
              machineName: machine[0]?.name,
            };
          })
        );
      }),

    create: protectedProcedure
      .input(
        z.object({
          outputDate: z.date(),
          uploadMethod: z.enum(["file_upload", "manual_entry"]),
          fileUrl: z.string().optional(),
          fileKey: z.string().optional(),
          details: z.array(
            z.object({
              projectId: z.number(),
              machineId: z.number(),
              actualSheets: z.number(),
              notes: z.string().optional(),
            })
          ),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");

        // Create actual output record
        const newOutput: InsertActualOutput = {
          outputDate: input.outputDate.toISOString().split("T")[0] as any,
          uploadedBy: ctx.user!.id,
          uploadMethod: input.uploadMethod,
          fileUrl: input.fileUrl,
          fileKey: input.fileKey,
        };

        const result = await db.insert(actualOutputs).values(newOutput);
        const outputId = typeof result === 'object' && 'insertId' in result ? result.insertId : (result as any)[0];

        // Create output details and update project progress
        for (const detail of input.details) {
          const newDetail: InsertActualOutputDetail = {
            outputId,
            projectId: detail.projectId,
            machineId: detail.machineId,
            actualSheets: detail.actualSheets,
            notes: detail.notes,
          };
          await db.insert(actualOutputDetails).values(newDetail);

          // Update project progress
          const progress = await getProjectProgressByProjectId(detail.projectId);
          if (progress) {
            const newTotalActual = (progress.totalActualSheets || 0) + detail.actualSheets;
            const completionPercentage =
              progress.totalPlannedSheets > 0
                ? (newTotalActual / progress.totalPlannedSheets * 100).toFixed(2)
                : "0";

            await db
              .update(projectProgress)
              .set({
                totalActualSheets: newTotalActual,
                completionPercentage,
              })
              .where(eq(projectProgress.projectId, detail.projectId));
          }
        }

        return { id: outputId, outputDate: input.outputDate };
      }),
  }),

  /**
   * Dashboard Router
   */
  dashboard: router({
    projectProgress: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .query(async ({ input }) => {
        const progress = await getProjectProgressByProjectId(input.projectId);
        const project = await getProjectById(input.projectId);

        return {
          project,
          progress,
        };
      }),

    allProjectsProgress: protectedProcedure.query(async () => {
      const allProjects = await getAllProjects();
      const db = await getDb();
      if (!db) return [];

      return Promise.all(
        allProjects.map(async (project) => {
          const progress = await getProjectProgressByProjectId(project.id);
          return {
            project,
            progress,
          };
        })
      );
    }),

    machineUtilization: protectedProcedure
      .input(z.object({ startDate: z.date(), endDate: z.date() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];

        const allMachines = await getAllMachines();
        const startDateStr = input.startDate.toISOString().split("T")[0];
        const endDateStr = input.endDate.toISOString().split("T")[0];

        return Promise.all(
          allMachines.map(async (machine) => {
            // Get planned sheets for this machine
            const plannedDetails = await db
              .select()
              .from(productionPlanDetails)
              .where(eq(productionPlanDetails.machineId, machine.id));

            const plannedSheets = plannedDetails.reduce((sum, d) => sum + d.targetSheets, 0);

            // Get actual sheets for this machine
            const actualDetails = await db
              .select()
              .from(actualOutputDetails)
              .where(eq(actualOutputDetails.machineId, machine.id));

            const actualSheets = actualDetails.reduce((sum, d) => sum + d.actualSheets, 0);

            return {
              machine,
              plannedSheets,
              actualSheets,
              utilization:
                plannedSheets > 0 ? ((actualSheets / plannedSheets) * 100).toFixed(2) : "0",
            };
          })
        );
      }),
  }),
});

export type AppRouter = typeof appRouter;
