import { z } from "zod";
import { uuidSchema } from "@/features/workspaces/schemas";

export const taskStatusSchema = z.enum(["todo", "in_progress", "done"]);
export const taskPrioritySchema = z.enum(["low", "medium", "high", "urgent"]);
export const taskSortSchema = z
  .enum(["created_desc", "due_asc", "priority_desc", "title_asc"])
  .default("created_desc");
export const taskDueFilterSchema = z.enum(["all", "overdue", "today", "upcoming", "none"]);
export const taskViewModeSchema = z.enum(["list", "board"]).default("list");

const titleSchema = z
  .string()
  .trim()
  .min(1, "Task title is required.")
  .max(200, "Task title must be 200 characters or fewer.");

const descriptionSchema = z
  .string()
  .trim()
  .max(5000, "Description must be 5,000 characters or fewer.")
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null));

const optionalUuidSchema = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine((value) => value === null || uuidSchema.safeParse(value).success, {
    message: "Select a valid workspace member.",
  });

const optionalDateSchema = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine((value) => value === null || /^\d{4}-\d{2}-\d{2}$/.test(value), {
    message: "Enter a valid date (YYYY-MM-DD).",
  });

export const createTaskSchema = z.object({
  workspaceId: uuidSchema,
  projectId: uuidSchema,
  title: titleSchema,
  description: descriptionSchema,
  status: taskStatusSchema.default("todo"),
  priority: taskPrioritySchema.default("medium"),
  assigneeId: optionalUuidSchema,
  startDate: optionalDateSchema,
  dueDate: optionalDateSchema,
}).refine(
  (value) => !value.startDate || !value.dueDate || value.startDate <= value.dueDate,
  { message: "Due date cannot be before start date.", path: ["dueDate"] },
);

const nullableUuidPatchSchema = z
  .union([z.null(), z.string().trim()])
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine((value) => value === null || uuidSchema.safeParse(value).success, {
    message: "Select a valid workspace member.",
  });

const nullableDatePatchSchema = z
  .union([z.null(), z.string().trim()])
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine((value) => value === null || /^\d{4}-\d{2}-\d{2}$/.test(value), {
    message: "Enter a valid date (YYYY-MM-DD).",
  });

export const updateTaskSchema = z.object({
  workspaceId: uuidSchema,
  taskId: uuidSchema,
  title: titleSchema,
  description: descriptionSchema,
  status: taskStatusSchema,
  priority: taskPrioritySchema.optional(),
  assigneeId: nullableUuidPatchSchema.optional(),
  startDate: nullableDatePatchSchema.optional(),
  dueDate: nullableDatePatchSchema.optional(),
}).refine(
  (value) => !value.startDate || !value.dueDate || value.startDate <= value.dueDate,
  { message: "Due date cannot be before start date.", path: ["dueDate"] },
);

export const updateTaskOwnerFieldsSchema = z
  .object({
    workspaceId: uuidSchema,
    taskId: uuidSchema,
    priority: taskPrioritySchema.optional(),
    assigneeId: nullableUuidPatchSchema.optional(),
    startDate: nullableDatePatchSchema.optional(),
    dueDate: nullableDatePatchSchema.optional(),
  })
  .refine(
    (value) =>
      value.priority !== undefined ||
      value.assigneeId !== undefined ||
      value.startDate !== undefined ||
      value.dueDate !== undefined,
    { message: "Provide at least one field to update." },
  );

export const moveTaskSchema = z.object({
  workspaceId: uuidSchema,
  taskId: uuidSchema,
  status: taskStatusSchema,
  position: z.number().finite().min(0).max(1e14).optional(),
});

export const deleteTaskSchema = z.object({
  workspaceId: uuidSchema,
  taskId: uuidSchema,
});

export interface ParsedTaskFilters {
  status: "all" | "todo" | "in_progress" | "done";
  priority: "all" | "low" | "medium" | "high" | "urgent";
  assignee: string | "all" | "unassigned";
  due: "all" | "overdue" | "today" | "upcoming" | "none";
  projectId: string | "all";
  sort: "created_desc" | "due_asc" | "priority_desc" | "title_asc";
  view: "list" | "board";
  page: number;
}

export function parseTaskFilters(raw: Record<string, string | undefined>): ParsedTaskFilters {
  const statusParsed = taskStatusSchema.safeParse(raw.status);
  const priorityParsed = taskPrioritySchema.safeParse(raw.priority);
  const dueParsed = taskDueFilterSchema.safeParse(raw.due);
  const sortParsed = taskSortSchema.safeParse(raw.sort);
  const viewParsed = taskViewModeSchema.safeParse(raw.view);

  let assignee: ParsedTaskFilters["assignee"] = "all";
  if (raw.assignee === "unassigned") {
    assignee = "unassigned";
  } else if (raw.assignee && uuidSchema.safeParse(raw.assignee).success) {
    assignee = raw.assignee;
  }

  let projectId: ParsedTaskFilters["projectId"] = "all";
  if (raw.project && uuidSchema.safeParse(raw.project).success) {
    projectId = raw.project;
  }

  const parsedPage = Number.parseInt(raw.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  return {
    status: statusParsed.success ? statusParsed.data : "all",
    priority: priorityParsed.success ? priorityParsed.data : "all",
    assignee,
    due: dueParsed.success ? dueParsed.data : "all",
    projectId,
    sort: sortParsed.success ? sortParsed.data : "created_desc",
    view: viewParsed.success ? viewParsed.data : "list",
    page,
  };
}
