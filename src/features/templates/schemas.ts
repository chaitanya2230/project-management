import { z } from "zod";
import { uuidSchema } from "@/features/workspaces/schemas";

export const templateVisibilitySchema = z.enum(["private", "workspace"]);
export const templateDateModeSchema = z.enum(["keep", "clear", "shift"]);
export const templateAssignmentModeSchema = z.enum(["preserve", "clear", "later"]);

export const TEMPLATE_CATEGORIES = [
  "General",
  "Software",
  "Marketing",
  "Operations",
  "Design",
  "Product",
  "Onboarding",
  "Event",
] as const;

export const PROJECT_COLOR_PRESETS = [
  "#0f6e6e",
  "#2563eb",
  "#7c3aed",
  "#db2777",
  "#d97706",
  "#059669",
  "#dc2626",
  "#475569",
] as const;

const hexColorSchema = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || /^#[0-9a-fA-F]{6}$/.test(v), {
    message: "Select a valid hex color (e.g. #0f6e6e).",
  });

const optionalIsoDateSchema = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), {
    message: "Enter a valid date (YYYY-MM-DD).",
  });

const requiredIsoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date (YYYY-MM-DD).");

const itemKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/, "Invalid template item key.");

export const enabledModulesSchema = z.object({
  tasks: z.boolean().default(true),
  kanban: z.boolean().default(true),
  calendar: z.boolean().default(true),
  discussions: z.boolean().default(true),
});

export const templateTaskListSchema = z.object({
  key: itemKeySchema,
  name: z.string().trim().min(1, "Task list name is required.").max(100),
  description: z.string().trim().max(1000).nullable().optional().default(null),
  position: z.number().finite().min(0).max(1e14).default(1000),
});

export const templateTaskSchema = z
  .object({
    key: itemKeySchema,
    listKey: itemKeySchema.nullable().optional().default(null),
    milestoneKey: itemKeySchema.nullable().optional().default(null),
    parentKey: itemKeySchema.nullable().optional().default(null),
    title: z.string().trim().min(1, "Task title is required.").max(200),
    description: z.string().trim().max(5000).nullable().optional().default(null),
    status: z.enum(["todo", "in_progress", "done"]).default("todo"),
    priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
    position: z.number().finite().min(0).max(1e14).default(1000),
    startDate: optionalIsoDateSchema.default(null),
    dueDate: optionalIsoDateSchema.default(null),
    assigneeId: z
      .string()
      .trim()
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null))
      .refine((v) => v === null || uuidSchema.safeParse(v).success, {
        message: "Invalid assignee reference.",
      })
      .default(null),
  })
  .refine((t) => !t.startDate || !t.dueDate || t.startDate <= t.dueDate, {
    message: "Task start date cannot be after due date.",
    path: ["dueDate"],
  });

export const templateMilestoneSchema = z.object({
  key: itemKeySchema,
  title: z.string().trim().min(1, "Milestone title is required.").max(120),
  description: z.string().trim().max(2000).nullable().optional().default(null),
  dueDate: optionalIsoDateSchema.default(null),
});

export const templateDependencySchema = z
  .object({
    predecessorKey: itemKeySchema,
    successorKey: itemKeySchema,
  })
  .refine((d) => d.predecessorKey !== d.successorKey, {
    message: "A task cannot depend on itself.",
  });

export const templatePayloadSchema = z.object({
  version: z.literal(1).default(1),
  projectDescription: z.string().trim().max(2000).nullable().optional().default(null),
  enabledModules: enabledModulesSchema.default({
    tasks: true,
    kanban: true,
    calendar: true,
    discussions: true,
  }),
  taskLists: z.array(templateTaskListSchema).max(100).default([]),
  tasks: z.array(templateTaskSchema).max(500).default([]),
  milestones: z.array(templateMilestoneSchema).max(200).default([]),
  dependencies: z.array(templateDependencySchema).max(500).default([]),
});

export type TemplateVisibility = z.infer<typeof templateVisibilitySchema>;
export type TemplateDateMode = z.infer<typeof templateDateModeSchema>;
export type TemplateAssignmentMode = z.infer<typeof templateAssignmentModeSchema>;
export type EnabledModulesConfig = z.infer<typeof enabledModulesSchema>;
export type TemplateTaskList = z.infer<typeof templateTaskListSchema>;
export type TemplateTask = z.infer<typeof templateTaskSchema>;
export type TemplateMilestone = z.infer<typeof templateMilestoneSchema>;
export type TemplateDependency = z.infer<typeof templateDependencySchema>;
export type TemplatePayload = z.infer<typeof templatePayloadSchema>;

export const createBlankTemplateSchema = z.object({
  workspaceId: uuidSchema,
  name: z.string().trim().min(1, "Template name is required.").max(100),
  description: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  category: z.string().trim().min(1, "Category is required.").max(60).default("General"),
  visibility: templateVisibilitySchema.default("workspace"),
  color: hexColorSchema,
  icon: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const createTemplateFromProjectSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  name: z.string().trim().min(1, "Template name is required.").max(100),
  description: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  category: z.string().trim().min(1, "Category is required.").max(60).default("General"),
  visibility: templateVisibilitySchema.default("workspace"),
  color: hexColorSchema,
  includeAssignees: z.boolean().default(false),
  includeDates: z.boolean().default(true),
  includeMilestones: z.boolean().default(true),
  includeDependencies: z.boolean().default(true),
});

export const updateTemplateSchema = z.object({
  workspaceId: uuidSchema,
  templateId: uuidSchema,
  name: z.string().trim().min(1, "Template name is required.").max(100),
  description: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  category: z.string().trim().min(1, "Category is required.").max(60).default("General"),
  visibility: templateVisibilitySchema,
  color: hexColorSchema,
  payload: templatePayloadSchema.optional(),
});

export const duplicateTemplateSchema = z.object({
  workspaceId: uuidSchema,
  templateId: uuidSchema,
  name: z.string().trim().min(1).max(100).optional(),
  visibility: templateVisibilitySchema.optional(),
});

export const setTemplateArchivedSchema = z.object({
  workspaceId: uuidSchema,
  templateId: uuidSchema,
  archived: z.boolean(),
});

export const deleteTemplateSchema = z.object({
  workspaceId: uuidSchema,
  templateId: uuidSchema,
});

export const createProjectFromTemplateInputSchema = z
  .object({
    workspaceId: uuidSchema,
    templateId: uuidSchema,
    idempotencyKey: uuidSchema,
    projectName: z.string().trim().min(1, "Project name is required.").max(100),
    projectDescription: z
      .string()
      .trim()
      .max(2000)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    projectColor: hexColorSchema,
    enabledModules: enabledModulesSchema.default({
      tasks: true,
      kanban: true,
      calendar: true,
      discussions: true,
    }),
    includedTaskListKeys: z.array(itemKeySchema).max(100).default([]),
    includedTaskKeys: z.array(itemKeySchema).max(500).default([]),
    includedMilestoneKeys: z.array(itemKeySchema).max(200).default([]),
    includeDependencies: z.boolean().default(true),
    dateMode: templateDateModeSchema.default("keep"),
    newStartDate: optionalIsoDateSchema.default(null),
    skipWeekends: z.boolean().default(false),
    clearModeMilestoneDate: optionalIsoDateSchema.default(null),
    assignmentMode: templateAssignmentModeSchema.default("clear"),
  })
  .superRefine((data, ctx) => {
    if (data.dateMode === "shift" && !data.newStartDate) {
      ctx.addIssue({
        code: "custom",
        path: ["newStartDate"],
        message: "Select a new starting date when shifting dates.",
      });
    }
    if (data.dateMode === "shift" && data.newStartDate) {
      const check = requiredIsoDateSchema.safeParse(data.newStartDate);
      if (!check.success) {
        ctx.addIssue({
          code: "custom",
          path: ["newStartDate"],
          message: "Enter a valid start date (YYYY-MM-DD).",
        });
      }
    }
  });
