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
  getAllCuttingLists,
  getAllProductionPlans,
  getAllActualOutputs,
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
          name: z.string().min(1).optional(),
          description: z.string().optional(),
          type: z.enum(["kitchen", "wardrobe", "loose_furniture"]).optional(),
          status: z.enum(["planning", "in_progress", "completed", "on_hold"]).optional(),
        })
      )
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");

        const { id, ...updateFields } = input;
        const updateData: Record<string, string | undefined> = {};
        if (updateFields.name !== undefined) updateData.name = updateFields.name;
        if (updateFields.description !== undefined) updateData.description = updateFields.description;
        if (updateFields.type !== undefined) updateData.type = updateFields.type;
        if (updateFields.status !== undefined) updateData.status = updateFields.status;

        if (Object.keys(updateData).length > 0) {
          await db.update(projects).set(updateData).where(eq(projects.id, id));
        }
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");

        await db.delete(projectProgress).where(eq(projectProgress.projectId, input.id));
        await db.delete(projects).where(eq(projects.id, input.id));
        return { success: true };
      }),
  }),

  /**
   * Cutting Lists Router
   */
  cuttingLists: router({
    listAll: protectedProcedure.query(async () => {
      const lists = await getAllCuttingLists();
      const allProjects = await getAllProjects();
      const projectMap = new Map(allProjects.map(p => [p.id, p]));

      return lists.map(list => ({
        ...list,
        projectName: projectMap.get(list.projectId)?.name ?? "Unknown",
      }));
    }),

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

    update: protectedProcedure
      .input(
        z.object({
          id: z.number(),
          name: z.string().min(1).optional(),
          type: z.enum(["CNC1", "CNC2", "Beamsaw", "Edgebanding"]).optional(),
          status: z.enum(["active", "inactive", "maintenance"]).optional(),
        })
      )
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");

        const { id, ...updateFields } = input;
        const updateData: Record<string, string | undefined> = {};
        if (updateFields.name !== undefined) updateData.name = updateFields.name;
        if (updateFields.type !== undefined) updateData.type = updateFields.type;
        if (updateFields.status !== undefined) updateData.status = updateFields.status;

        if (Object.keys(updateData).length > 0) {
          await db.update(machines).set(updateData).where(eq(machines.id, id));
        }
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");

        await db.delete(machines).where(eq(machines.id, input.id));
        return { success: true };
      }),
  }),

  /**
   * Production Plans Router
   */
  productionPlans: router({
    list: protectedProcedure.query(async () => {
      return await getAllProductionPlans();
    }),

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
              projectName: project?.name ?? "Unknown",
              machineName: machine[0]?.name ?? "Unknown",
              machineType: machine[0]?.type ?? "Unknown",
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
              targetSheets: z.number().min(1),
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

    deletePlan: protectedProcedure
      .input(z.object({ planId: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");

        await db.delete(productionPlanDetails).where(eq(productionPlanDetails.planId, input.planId));
        await db.delete(productionPlans).where(eq(productionPlans.id, input.planId));
        return { success: true };
      }),
  }),

  /**
   * Actual Outputs Router
   */
  actualOutputs: router({
    list: protectedProcedure.query(async () => {
      return await getAllActualOutputs();
    }),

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
              projectName: project?.name ?? "Unknown",
              machineName: machine[0]?.name ?? "Unknown",
              machineType: machine[0]?.type ?? "Unknown",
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

    dailyReport: protectedProcedure
      .input(z.object({ date: z.date() }))
      .query(async ({ input }) => {
        const plan = await getProductionPlanByDate(input.date);
        const output = await getActualOutputByDate(input.date);

        let planDetails: Array<{
          id: number;
          planId: number;
          projectId: number;
          machineId: number;
          targetSheets: number;
          projectName: string;
          machineName: string;
        }> = [];

        let outputDetails: Array<{
          id: number;
          outputId: number;
          projectId: number;
          machineId: number;
          actualSheets: number;
          notes: string | null;
          projectName: string;
          machineName: string;
        }> = [];

        const db = await getDb();

        if (plan && db) {
          const details = await getProductionPlanDetails(plan.id);
          planDetails = await Promise.all(
            details.map(async (detail) => {
              const project = await getProjectById(detail.projectId);
              const machine = await db
                .select()
                .from(machines)
                .where(eq(machines.id, detail.machineId))
                .limit(1);

              return {
                id: detail.id,
                planId: detail.planId,
                projectId: detail.projectId,
                machineId: detail.machineId,
                targetSheets: detail.targetSheets,
                projectName: project?.name ?? "Unknown",
                machineName: machine[0]?.name ?? "Unknown",
              };
            })
          );
        }

        if (output && db) {
          const details = await getActualOutputDetailsByOutputId(output.id);
          outputDetails = await Promise.all(
            details.map(async (detail) => {
              const project = await getProjectById(detail.projectId);
              const machine = await db
                .select()
                .from(machines)
                .where(eq(machines.id, detail.machineId))
                .limit(1);

              return {
                id: detail.id,
                outputId: detail.outputId,
                projectId: detail.projectId,
                machineId: detail.machineId,
                actualSheets: detail.actualSheets,
                notes: detail.notes,
                projectName: project?.name ?? "Unknown",
                machineName: machine[0]?.name ?? "Unknown",
              };
            })
          );
        }

        // Build comparison data
        const comparisonMap = new Map<string, {
          projectId: number;
          machineId: number;
          projectName: string;
          machineName: string;
          targetSheets: number;
          actualSheets: number;
          variance: number;
          achievement: number;
        }>();

        for (const pd of planDetails) {
          const key = `${pd.projectId}-${pd.machineId}`;
          comparisonMap.set(key, {
            projectId: pd.projectId,
            machineId: pd.machineId,
            projectName: pd.projectName,
            machineName: pd.machineName,
            targetSheets: pd.targetSheets,
            actualSheets: 0,
            variance: -pd.targetSheets,
            achievement: 0,
          });
        }

        for (const od of outputDetails) {
          const key = `${od.projectId}-${od.machineId}`;
          const existing = comparisonMap.get(key);
          if (existing) {
            existing.actualSheets = od.actualSheets;
            existing.variance = od.actualSheets - existing.targetSheets;
            existing.achievement = existing.targetSheets > 0
              ? Math.round((od.actualSheets / existing.targetSheets) * 100)
              : 0;
          } else {
            comparisonMap.set(key, {
              projectId: od.projectId,
              machineId: od.machineId,
              projectName: od.projectName,
              machineName: od.machineName,
              targetSheets: 0,
              actualSheets: od.actualSheets,
              variance: od.actualSheets,
              achievement: 100,
            });
          }
        }

        const comparison = Array.from(comparisonMap.values());
        const totalTarget = comparison.reduce((sum, c) => sum + c.targetSheets, 0);
        const totalActual = comparison.reduce((sum, c) => sum + c.actualSheets, 0);

        return {
          date: input.date.toISOString().split("T")[0],
          plan,
          output,
          planDetails,
          outputDetails,
          comparison,
          summary: {
            totalTarget,
            totalActual,
            overallAchievement: totalTarget > 0
              ? Math.round((totalActual / totalTarget) * 100)
              : 0,
            variance: totalActual - totalTarget,
          },
        };
      }),
  }),
});

export type AppRouter = typeof appRouter;
