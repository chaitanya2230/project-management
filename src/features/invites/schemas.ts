import { z } from "zod";
import { INVITE_RULES } from "@/lib/constants";
import { uuidSchema } from "@/features/workspaces/schemas";

export const inviteRoleSchema = z.enum(INVITE_RULES.allowedRoles);

export const createInviteSchema = z.object({
  workspaceId: uuidSchema,
  role: inviteRoleSchema,
});

export const revokeInviteSchema = z.object({
  workspaceId: uuidSchema,
  inviteId: uuidSchema,
});

export const inviteTokenSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{32,128}$/, "Invalid invitation link.");
