import { z } from "zod";
import { uuidSchema } from "@/features/workspaces/schemas";

const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date (YYYY-MM-DD).");

const timeHHMMSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time (HH:MM).");

const eventFieldsSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  title: z.string().trim().min(1, "Event title is required.").max(150),
  description: z
    .string()
    .trim()
    .max(3000)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  isAllDay: z.boolean().default(true),
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  startTime: z.string().trim().optional().default(""),
  endTime: z.string().trim().optional().default(""),
  eventTimezone: z.string().trim().min(1).max(64).default("UTC"),
  location: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  participantIds: z.array(uuidSchema).max(50).default([]),
});

function validateEventDates(
  data: z.infer<typeof eventFieldsSchema>,
  ctx: z.RefinementCtx,
) {
  if (data.endDate < data.startDate) {
    ctx.addIssue({
      code: "custom",
      path: ["endDate"],
      message: "End date cannot be before start date.",
    });
  }

  if (!data.isAllDay) {
    if (!timeHHMMSchema.safeParse(data.startTime).success) {
      ctx.addIssue({
        code: "custom",
        path: ["startTime"],
        message: "Enter a valid start time (HH:MM).",
      });
    }
    if (!timeHHMMSchema.safeParse(data.endTime).success) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "Enter a valid end time (HH:MM).",
      });
    }
    if (
      data.startDate === data.endDate &&
      data.startTime &&
      data.endTime &&
      data.endTime <= data.startTime
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "End time must be after start time.",
      });
    }
  }
}

export const createCalendarEventSchema = eventFieldsSchema.superRefine(validateEventDates);

export const updateCalendarEventSchema = eventFieldsSchema
  .extend({ eventId: uuidSchema })
  .superRefine(validateEventDates);

export const deleteCalendarEventSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  eventId: uuidSchema,
});

export const rescheduleCalendarItemSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  kind: z.enum(["task", "milestone", "event"]),
  itemId: uuidSchema,
  targetDate: isoDateSchema,
});
