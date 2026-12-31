import { describe, expect, it } from "vitest";
import {
  createProjectSchema,
  deleteProjectSchema,
  projectStatusFilterSchema,
  setProjectStatusSchema,
  updateProjectSchema,
} from "@/features/projects/schemas";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const PROJECT_ID = "22222222-2222-4222-8222-222222222222";

describe("project validation schemas", () => {
  it("normalizes empty description to null on create", () => {
    const parsed = createProjectSchema.safeParse({
      workspaceId: WS_ID,
      name: "  Website Redesign  ",
      description: "   ",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe("Website Redesign");
      expect(parsed.data.description).toBeNull();
    }
  });

  it("rejects empty or overly long project names and descriptions", () => {
    expect(createProjectSchema.safeParse({ workspaceId: WS_ID, name: "   " }).success).toBe(false);
    expect(
      createProjectSchema.safeParse({ workspaceId: WS_ID, name: "a".repeat(101) }).success,
    ).toBe(false);
    expect(
      updateProjectSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        name: "Valid",
        description: "x".repeat(2001),
      }).success,
    ).toBe(false);
  });

  it("validates status filter and status updates", () => {
    expect(projectStatusFilterSchema.safeParse(undefined).data).toBe("active");
    expect(projectStatusFilterSchema.safeParse("archived").data).toBe("archived");
    expect(projectStatusFilterSchema.safeParse("deleted").success).toBe(false);
    expect(
      setProjectStatusSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        status: "archived",
      }).success,
    ).toBe(true);
  });

  it("requires confirmation name for delete", () => {
    expect(
      deleteProjectSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        confirmName: "   ",
      }).success,
    ).toBe(false);
    expect(
      deleteProjectSchema.safeParse({
        workspaceId: WS_ID,
        projectId: PROJECT_ID,
        confirmName: "Alpha",
      }).success,
    ).toBe(true);
  });
});
