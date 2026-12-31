import { z } from "zod";
import { uuidSchema } from "@/features/workspaces/schemas";

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/csv",
] as const;

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

export const createCommentSchema = z.object({
  workspaceId: uuidSchema,
  taskId: uuidSchema,
  body: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty.")
    .max(4000, "Comment must be 4,000 characters or fewer."),
});

export const updateCommentSchema = z.object({
  workspaceId: uuidSchema,
  commentId: uuidSchema,
  body: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty.")
    .max(4000, "Comment must be 4,000 characters or fewer."),
});

export const deleteCommentSchema = z.object({
  workspaceId: uuidSchema,
  commentId: uuidSchema,
});

export const notificationIdSchema = z.object({
  workspaceId: uuidSchema,
  notificationId: uuidSchema,
});

export const attachmentReferenceSchema = z.object({
  workspaceId: uuidSchema,
  attachmentId: uuidSchema,
});

export function sanitizeAttachmentFilename(raw: string): string {
  const cleaned = raw
    .trim()
    .replaceAll(/[^a-zA-Z0-9._-]/g, "-")
    .replaceAll(/-+/g, "-")
    .replace(/^\.+/, "");
  return (cleaned || "attachment").slice(0, 120);
}

export function isAllowedAttachment(mimeType: string, sizeBytes: number): boolean {
  return (
    sizeBytes >= 1 &&
    sizeBytes <= MAX_ATTACHMENT_BYTES &&
    (ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes(mimeType)
  );
}
