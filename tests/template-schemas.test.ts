import { describe, expect, it } from "vitest";
import {
  createBlankTemplateSchema,
  createProjectFromTemplateInputSchema,
  templateTaskSchema,
} from "@/features/templates/schemas";

const WS_ID = "11111111-1111-4111-8111-111111111111";
const TPL_ID = "22222222-2222-4222-8222-222222222222";
const IDEMPOTENCY_KEY = "33333333-3333-4333-8333-333333333333";

describe("template schemas", () => {
  it("accepts valid blank template metadata and rejects invalid hex colors or visibility", () => {
    const ok = createBlankTemplateSchema.safeParse({
      workspaceId: WS_ID,
      name: "Sprint Template",
      category: "Software",
      visibility: "private",
      color: "#0f6e6e",
    });
    expect(ok.success).toBe(true);

    const badVisibility = createBlankTemplateSchema.safeParse({
      workspaceId: WS_ID,
      name: "Sprint Template",
      visibility: "public", // public catalog not enabled
    });
    expect(badVisibility.success).toBe(false);

    const badColor = createBlankTemplateSchema.safeParse({
      workspaceId: WS_ID,
      name: "Sprint Template",
      color: "red",
    });
    expect(badColor.success).toBe(false);
  });

  it("rejects template tasks whose start date is after due date", () => {
    const bad = templateTaskSchema.safeParse({
      key: "task_1",
      title: "Inverted task",
      startDate: "2026-05-10",
      dueDate: "2026-05-01",
    });
    expect(bad.success).toBe(false);
  });

  it("requires newStartDate when dateMode is shift", () => {
    const missing = createProjectFromTemplateInputSchema.safeParse({
      workspaceId: WS_ID,
      templateId: TPL_ID,
      idempotencyKey: IDEMPOTENCY_KEY,
      projectName: "New Project",
      dateMode: "shift",
    });
    expect(missing.success).toBe(false);

    const valid = createProjectFromTemplateInputSchema.safeParse({
      workspaceId: WS_ID,
      templateId: TPL_ID,
      idempotencyKey: IDEMPOTENCY_KEY,
      projectName: "New Project",
      dateMode: "shift",
      newStartDate: "2026-06-01",
      skipWeekends: true,
    });
    expect(valid.success).toBe(true);
  });
});
