import { z } from "zod";
import { WORKSPACE_ROLES } from "@/lib/constants";

export const uuidSchema = z.string().uuid("Invalid identifier.");

export const workspaceNameSchema = z
  .string()
  .trim()
  .min(1, "Workspace name is required.")
  .max(80, "Workspace name must be 80 characters or fewer.");

export const workspaceSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/,
    "Slug must be 3–64 characters using lowercase letters, numbers, and hyphens.",
  );

export { slugifyWorkspaceName } from "@/features/workspaces/slug";

export const createWorkspaceSchema = z.object({
  name: workspaceNameSchema,
  slug: workspaceSlugSchema.optional(),
});

export const updateWorkspaceSchema = z.object({
  workspaceId: uuidSchema,
  name: workspaceNameSchema,
  slug: workspaceSlugSchema,
});

export const deleteWorkspaceSchema = z.object({
  workspaceId: uuidSchema,
  confirmName: z.string().trim().min(1, "Type the workspace name to confirm."),
});

export const switchWorkspaceSchema = z.object({
  workspaceId: uuidSchema,
});

export const updateMemberRoleSchema = z.object({
  workspaceId: uuidSchema,
  userId: uuidSchema,
  role: z.enum(WORKSPACE_ROLES),
});

export const removeMemberSchema = z.object({
  workspaceId: uuidSchema,
  userId: uuidSchema,
});

export const transferOwnershipSchema = z.object({
  workspaceId: uuidSchema,
  newOwnerId: uuidSchema,
});
