import { z } from "zod";
import { uuidSchema } from "@/features/workspaces/schemas";

export const projectStatusFilterSchema = z.enum(["active", "archived"]).default("active");

const projectNameSchema = z
  .string()
  .trim()
  .min(1, "Project name is required.")
  .max(100, "Project name must be 100 characters or fewer.");

const projectDescriptionSchema = z
  .string()
  .trim()
  .max(2000, "Description must be 2,000 characters or fewer.")
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null));

export const createProjectSchema = z.object({
  workspaceId: uuidSchema,
  name: projectNameSchema,
  description: projectDescriptionSchema,
});

export const updateProjectSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  name: projectNameSchema,
  description: projectDescriptionSchema,
});

export const setProjectStatusSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  status: z.enum(["active", "archived"]),
});

export const deleteProjectSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  confirmName: z.string().trim().min(1, "Type the project name to confirm deletion."),
});
