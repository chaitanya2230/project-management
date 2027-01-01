import { z } from "zod";
import { uuidSchema } from "@/features/workspaces/schemas";

const optionalUuidSchema = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || uuidSchema.safeParse(v).success, {
    message: "Invalid list reference.",
  });

export const createDiscussionListSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  name: z.string().trim().min(1, "List name is required.").max(80),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const setDiscussionListArchivedSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  listId: uuidSchema,
  archived: z.boolean(),
});

export const createDiscussionSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  listId: optionalUuidSchema,
  title: z.string().trim().min(1, "Discussion title is required.").max(200),
  body: z.string().trim().min(1, "Discussion content is required.").max(10000),
  isPinned: z.boolean().default(false),
  isPrivate: z.boolean().default(false),
  participantIds: z.array(uuidSchema).max(50).default([]),
});

export const updateDiscussionSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  discussionId: uuidSchema,
  listId: optionalUuidSchema,
  title: z.string().trim().min(1, "Discussion title is required.").max(200),
  body: z.string().trim().min(1, "Discussion content is required.").max(10000),
  isPrivate: z.boolean().optional(),
  participantIds: z.array(uuidSchema).max(50).optional(),
});

export const moveDiscussionListSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  discussionId: uuidSchema,
  listId: optionalUuidSchema,
});

export const toggleDiscussionPinSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  discussionId: uuidSchema,
  isPinned: z.boolean(),
});

export const deleteDiscussionSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  discussionId: uuidSchema,
});

export const createReplySchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  discussionId: uuidSchema,
  body: z.string().trim().min(1, "Reply cannot be empty.").max(8000),
});

export const updateReplySchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  discussionId: uuidSchema,
  replyId: uuidSchema,
  body: z.string().trim().min(1, "Reply cannot be empty.").max(8000),
});

export const deleteReplySchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  discussionId: uuidSchema,
  replyId: uuidSchema,
});
