import { describe, expect, it } from "vitest";
import {
  aiPlanProposalSchema,
  generatePlanProposalDisabledSafe,
  isAiAssistantEnabled,
} from "@/features/ai/provider";

describe("optional AI assistant guardrails", () => {
  it("stays disabled by default without explicit flag and server API key", () => {
    expect(isAiAssistantEnabled({})).toBe(false);
    expect(
      isAiAssistantEnabled({ AI_ASSISTANT_ENABLED: "false", AI_PROVIDER_API_KEY: "test" }),
    ).toBe(false);
    expect(isAiAssistantEnabled({ AI_ASSISTANT_ENABLED: "true" })).toBe(false);
  });

  it("returns disabled safely when invoked without an approved provider", async () => {
    const res = await generatePlanProposalDisabledSafe({
      workspaceId: "11111111-1111-4111-8111-111111111111",
      goal: "Launch v1 safely",
    });
    expect(res).toEqual({ ok: false, reason: "disabled" });
  });

  it("validates structured proposal payloads strictly", () => {
    const ok = aiPlanProposalSchema.safeParse({
      summary: "Draft plan",
      suggestedTasks: [{ title: "Set up QA", priority: "high" }],
    });
    expect(ok.success).toBe(true);

    const tooMany = aiPlanProposalSchema.safeParse({
      summary: "Too big",
      suggestedTasks: Array.from({ length: 21 }, (_, i) => ({ title: `Task ${i}` })),
    });
    expect(tooMany.success).toBe(false);
  });
});
