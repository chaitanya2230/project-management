import { z } from "zod";
import { uuidSchema } from "@/features/workspaces/schemas";

export const logTimeEntrySchema = z.object({
  workspaceId: uuidSchema,
  taskId: uuidSchema,
  durationMinutes: z.coerce
    .number()
    .int()
    .min(1, "Duration must be at least 1 minute.")
    .max(1440, "Duration cannot exceed 24 hours (1440 minutes)."),
  workDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date (YYYY-MM-DD)."),
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const deleteTimeEntrySchema = z.object({
  workspaceId: uuidSchema,
  entryId: uuidSchema,
});

export const createSavedViewSchema = z.object({
  workspaceId: uuidSchema,
  name: z.string().trim().min(1, "View name is required.").max(80),
  filterParams: z.record(z.string(), z.string()),
});
