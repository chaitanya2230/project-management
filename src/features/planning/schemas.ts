import { z } from "zod";
import { uuidSchema } from "@/features/workspaces/schemas";

const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date (YYYY-MM-DD).");

export const createMilestoneSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  title: z.string().trim().min(1, "Milestone title is required.").max(120),
  description: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  dueDate: isoDateSchema,
});

export const updateMilestoneStatusSchema = z.object({
  workspaceId: uuidSchema,
  milestoneId: uuidSchema,
  status: z.enum(["open", "completed"]),
});

export const deleteMilestoneSchema = z.object({
  workspaceId: uuidSchema,
  milestoneId: uuidSchema,
});

export const addDependencySchema = z
  .object({
    workspaceId: uuidSchema,
    projectId: uuidSchema,
    predecessorTaskId: uuidSchema,
    successorTaskId: uuidSchema,
  })
  .refine((d) => d.predecessorTaskId !== d.successorTaskId, {
    message: "A task cannot depend on itself.",
    path: ["successorTaskId"],
  });

export const removeDependencySchema = z.object({
  workspaceId: uuidSchema,
  dependencyId: uuidSchema,
});
