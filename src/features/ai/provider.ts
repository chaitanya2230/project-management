import { z } from "zod";

/**
 * Optional AI Assistant boundary (Phase 9).
 *
 * Security & free-tier guarantees:
 * - Disabled by default unless AI_ASSISTANT_ENABLED === "true" on the server.
 * - Reads AI_PROVIDER_API_KEY strictly on the server (never NEXT_PUBLIC_*).
 * - Never writes, edits, deletes, assigns, or reschedules tasks automatically.
 * - All proposals must be schema-validated and explicitly approved by a user.
 */

export const aiTaskProposalSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
});

export const aiPlanProposalSchema = z.object({
  summary: z.string().trim().min(1).max(1000),
  suggestedTasks: z.array(aiTaskProposalSchema).max(20),
});

export type AiPlanProposal = z.infer<typeof aiPlanProposalSchema>;

export function isAiAssistantEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.AI_ASSISTANT_ENABLED === "true" && Boolean(env.AI_PROVIDER_API_KEY?.trim());
}

export async function generatePlanProposalDisabledSafe(params: {
  workspaceId: string;
  goal: string;
}): Promise<
  { ok: true; proposal: AiPlanProposal } | { ok: false; reason: "disabled" | "invalid" }
> {
  if (!isAiAssistantEnabled()) {
    return { ok: false, reason: "disabled" };
  }

  const trimmedGoal = params.goal.trim();
  if (!trimmedGoal || trimmedGoal.length > 2000) {
    return { ok: false, reason: "invalid" };
  }

  // Provider execution is intentionally NOT wired to any paid external API.
  // Enable only after explicit user approval of provider, cost, and privacy terms.
  return { ok: false, reason: "disabled" };
}
