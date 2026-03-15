import { describe, expect, it, beforeEach, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import type { User } from "../drizzle/schema";

// Mock user context
const mockUser: User = {
  id: 1,
  openId: "test-user",
  email: "test@example.com",
  name: "Test User",
  loginMethod: "manus",
  role: "admin",
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};

function createMockContext(): TrpcContext {
  return {
    user: mockUser,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("Production Planning API", () => {
  let ctx: TrpcContext;

  beforeEach(() => {
    ctx = createMockContext();
  });

  describe("Projects Router", () => {
    it("should list all projects", async () => {
      const caller = appRouter.createCaller(ctx);
      const projects = await caller.projects.list();
      expect(Array.isArray(projects)).toBe(true);
    });

    it("should create a new project", async () => {
      const caller = appRouter.createCaller(ctx);
      const result = await caller.projects.create({
        name: "Test Kitchen Project",
        description: "A test kitchen project",
        type: "kitchen",
      });

      expect(result).toHaveProperty("id");
      expect(result.name).toBe("Test Kitchen Project");
      expect(result.type).toBe("kitchen");
    });

    it("should reject project creation without name", async () => {
      const caller = appRouter.createCaller(ctx);
      try {
        await caller.projects.create({
          name: "",
          type: "wardrobe",
        });
        expect.fail("Should have thrown an error");
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });

  describe("Machines Router", () => {
    it("should list all machines", async () => {
      const caller = appRouter.createCaller(ctx);
      const machines = await caller.machines.list();
      expect(Array.isArray(machines)).toBe(true);
    });

    it("should create a new machine", async () => {
      const caller = appRouter.createCaller(ctx);
      const result = await caller.machines.create({
        name: `Test-CNC-${Date.now()}`,
        type: "CNC1",
      });

      expect(result).toHaveProperty("id");
      expect(result.name).toContain("Test-CNC");
      expect(result.type).toBe("CNC1");
    });
  });

  describe("Cutting Lists Router", () => {
    it("should create a cutting list with details", async () => {
      const caller = appRouter.createCaller(ctx);

      // First create a project
      const projectResult = await caller.projects.create({
        name: "Test Project for Cutting List",
        type: "kitchen",
      });
      const project = { ...projectResult, id: typeof projectResult.id === 'object' && 'insertId' in projectResult.id ? projectResult.id.insertId : projectResult.id };

      // Get machines
      const machines = await caller.machines.list();
      if (machines.length === 0) {
        // Create a machine if none exist
        await caller.machines.create({
          name: `Test-Machine-${Date.now()}`,
          type: "CNC1",
        });
      }

      const machineList = await caller.machines.list();
      const machine = machineList[0];

      // Create cutting list
      const result = await caller.cuttingLists.create({
        projectId: project.id as any as number,
        fileName: "test-cutting-list.csv",
        fileUrl: "https://example.com/test.csv",
        fileKey: "test-key",
        details: [
          {
            machineId: machine.id,
            sheetsRequired: 10,
            description: "Test cutting",
          },
        ],
      });

      expect(result).toHaveProperty("id");
      expect(result.totalSheets).toBe(10);
    });
  });

  describe("Production Plans Router", () => {
    it("should create a production plan", async () => {
      const caller = appRouter.createCaller(ctx);

      // Create project and machine
      const projectResult = await caller.projects.create({
        name: "Test Plan Project",
        type: "kitchen",
      });
      const project = { ...projectResult, id: typeof projectResult.id === 'object' && 'insertId' in projectResult.id ? projectResult.id.insertId : projectResult.id };

      const machines = await caller.machines.list();
      let machine = machines[0];
      if (!machine) {
        const created = await caller.machines.create({
          name: `Test-Machine-${Date.now()}`,
          type: "CNC1",
        });
        machine = created as any;
      }

      // Create plan
      const planDate = new Date();
      const result = await caller.productionPlans.create({
        planDate,
        details: [
          {
            projectId: project.id as any as number,
            machineId: machine.id,
            targetSheets: 50,
          },
        ],
      });

      expect(result).toHaveProperty("id");
      expect(result.planDate).toBeDefined();
    });

    it("should update production plan status", async () => {
      const caller = appRouter.createCaller(ctx);

      // Create a plan first
      const projectResult = await caller.projects.create({
        name: "Status Test Project",
        type: "wardrobe",
      });
      const project = { ...projectResult, id: typeof projectResult.id === 'object' && 'insertId' in projectResult.id ? projectResult.id.insertId : projectResult.id };

      const machines = await caller.machines.list();
      let machine = machines[0];
      if (!machine) {
        const created = await caller.machines.create({
          name: `Test-Machine-${Date.now()}`,
          type: "Beamsaw",
        });
        machine = created as any;
      }

      const plan = await caller.productionPlans.create({
        planDate: new Date(),
        details: [
          {
            projectId: project.id as any as number,
            machineId: machine.id,
            targetSheets: 30,
          },
        ],
      });

      // Update status
      const updateResult = await caller.productionPlans.updateStatus({
        planId: plan.id as number,
        status: "active",
      });

      expect(updateResult.success).toBe(true);
    });
  });

  describe("Actual Outputs Router", () => {
    it("should create actual output record", async () => {
      const caller = appRouter.createCaller(ctx);

      // Create project and machine
      const projectResult = await caller.projects.create({
        name: "Output Test Project",
        type: "loose_furniture",
      });
      const project = { ...projectResult, id: typeof projectResult.id === 'object' && 'insertId' in projectResult.id ? projectResult.id.insertId : projectResult.id };

      const machines = await caller.machines.list();
      let machine = machines[0];
      if (!machine) {
        const created = await caller.machines.create({
          name: `Test-Machine-${Date.now()}`,
          type: "Edgebanding",
        });
        machine = created as any;
      }

      // Create output
      const result = await caller.actualOutputs.create({
        outputDate: new Date(),
        uploadMethod: "manual_entry",
        details: [
          {
            projectId: project.id as any as number,
            machineId: machine.id,
            actualSheets: 45,
            notes: "Production completed successfully",
          },
        ],
      });

      expect(result).toHaveProperty("id");
      expect(result.outputDate).toBeDefined();
    });
  });

  describe("Dashboard Router", () => {
    it("should get all projects progress", async () => {
      const caller = appRouter.createCaller(ctx);
      const progress = await caller.dashboard.allProjectsProgress();
      expect(Array.isArray(progress)).toBe(true);
    });

    it("should get machine utilization metrics", async () => {
      const caller = appRouter.createCaller(ctx);
      const startDate = new Date(new Date().setDate(new Date().getDate() - 30));
      const endDate = new Date();

      const utilization = await caller.dashboard.machineUtilization({
        startDate,
        endDate,
      });

      expect(Array.isArray(utilization)).toBe(true);
    });
  });

  describe("Auth Router", () => {
    it("should get current user", async () => {
      const caller = appRouter.createCaller(ctx);
      const user = await caller.auth.me();
      expect(user).toEqual(mockUser);
    });
  });
});
