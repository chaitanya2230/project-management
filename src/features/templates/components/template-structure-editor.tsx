"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, Plus, Trash2 } from "lucide-react";
import { updateTemplateAction, type TemplateActionState } from "@/features/templates/actions";
import type { ProjectTemplateItem } from "@/features/templates/queries";
import {
  PROJECT_COLOR_PRESETS,
  TEMPLATE_CATEGORIES,
  type EnabledModulesConfig,
  type TemplateDependency,
  type TemplateMilestone,
  type TemplatePayload,
  type TemplateTask,
  type TemplateTaskList,
  type TemplateVisibility,
} from "@/features/templates/schemas";
import { TASK_PRIORITIES, TASK_STATUSES, TASK_STATUS_LABELS } from "@/lib/constants";
import { TASK_PRIORITY_LABELS } from "@/features/tasks/utils";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { TaskPriority, TaskStatus } from "@/types/domain";

const INITIAL_STATE: TemplateActionState = { status: "idle" };

const selectClass =
  "flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-sm text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50";

interface TemplateStructureEditorProps {
  workspaceId: string;
  template: ProjectTemplateItem;
  isCreator: boolean;
}

function makeShortKey(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function wouldCreateDependencyCycle(
  dependencies: TemplateDependency[],
  predecessorKey: string,
  successorKey: string,
): boolean {
  const adjacency = new Map<string, string[]>();
  for (const d of dependencies) {
    const list = adjacency.get(d.predecessorKey) ?? [];
    list.push(d.successorKey);
    adjacency.set(d.predecessorKey, list);
  }
  const visited = new Set<string>();
  const stack = [successorKey];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === predecessorKey) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    for (const next of adjacency.get(current) ?? []) {
      stack.push(next);
    }
  }
  return false;
}

export function TemplateStructureEditor({
  workspaceId,
  template,
  isCreator,
}: TemplateStructureEditorProps) {
  const [state, formAction, isPending] = React.useActionState(updateTemplateAction, INITIAL_STATE);

  const [name, setName] = React.useState(template.name);
  const [description, setDescription] = React.useState(template.description ?? "");
  const [category, setCategory] = React.useState(template.category);
  const [visibility, setVisibility] = React.useState<TemplateVisibility>(template.visibility);
  const [color, setColor] = React.useState(template.color ?? PROJECT_COLOR_PRESETS[0]);
  const [enabledModules, setEnabledModules] = React.useState<EnabledModulesConfig>(
    template.payload.enabledModules,
  );

  const [taskLists, setTaskLists] = React.useState<TemplateTaskList[]>(template.payload.taskLists);
  const [tasks, setTasks] = React.useState<TemplateTask[]>(template.payload.tasks);
  const [milestones, setMilestones] = React.useState<TemplateMilestone[]>(
    template.payload.milestones,
  );
  const [dependencies, setDependencies] = React.useState<TemplateDependency[]>(
    template.payload.dependencies,
  );

  // Quick-add local form states
  const [newListName, setNewListName] = React.useState("");
  const [newTaskTitle, setNewTaskTitle] = React.useState("");
  const [newTaskListKey, setNewTaskListKey] = React.useState("");
  const [newTaskParentKey, setNewTaskParentKey] = React.useState("");
  const [newTaskPriority, setNewTaskPriority] = React.useState<TaskPriority>("medium");
  const [newTaskStatus, setNewTaskStatus] = React.useState<TaskStatus>("todo");
  const [newTaskStartDate, setNewTaskStartDate] = React.useState("");
  const [newTaskDueDate, setNewTaskDueDate] = React.useState("");

  const [newMilestoneTitle, setNewMilestoneTitle] = React.useState("");
  const [newMilestoneDate, setNewMilestoneDate] = React.useState("");

  const [newDepPred, setNewDepPred] = React.useState("");
  const [newDepSucc, setNewDepSucc] = React.useState("");
  const [listError, setListError] = React.useState<string | null>(null);
  const [taskError, setTaskError] = React.useState<string | null>(null);
  const [milestoneError, setMilestoneError] = React.useState<string | null>(null);
  const [dependencyError, setDependencyError] = React.useState<string | null>(null);

  const payloadJson = React.useMemo(() => {
    const payload: TemplatePayload = {
      version: 1,
      projectDescription: description.trim() || null,
      enabledModules,
      taskLists,
      tasks,
      milestones,
      dependencies,
    };
    return JSON.stringify(payload);
  }, [dependencies, description, enabledModules, milestones, taskLists, tasks]);

  const handleAddList = () => {
    const trimmed = newListName.trim();
    if (!trimmed) {
      setListError("Enter a task list name before adding.");
      return;
    }
    setListError(null);
    setTaskLists((prev) => [
      ...prev,
      {
        key: makeShortKey("list"),
        name: trimmed.slice(0, 100),
        description: null,
        position: (prev.length + 1) * 1000,
      },
    ]);
    setNewListName("");
  };

  const handleRemoveList = (key: string) => {
    setTaskLists((prev) => prev.filter((l) => l.key !== key));
    setTasks((prev) => prev.map((t) => (t.listKey === key ? { ...t, listKey: null } : t)));
    if (newTaskListKey === key) setNewTaskListKey("");
  };

  const handleAddTask = () => {
    const trimmed = newTaskTitle.trim();
    if (!trimmed) {
      setTaskError("Enter a task title before adding.");
      return;
    }
    if (newTaskStartDate && newTaskDueDate && newTaskStartDate > newTaskDueDate) {
      setTaskError("Start date cannot be after due date.");
      return;
    }
    setTaskError(null);
    setTasks((prev) => [
      ...prev,
      {
        key: makeShortKey("task"),
        listKey: newTaskListKey || null,
        milestoneKey: null,
        parentKey: newTaskParentKey || null,
        title: trimmed.slice(0, 200),
        description: null,
        status: newTaskStatus,
        priority: newTaskPriority,
        position: (prev.length + 1) * 1000,
        startDate: newTaskStartDate || null,
        dueDate: newTaskDueDate || null,
        assigneeId: null,
      },
    ]);
    setNewTaskTitle("");
    setNewTaskStartDate("");
    setNewTaskDueDate("");
  };

  const handleRemoveTask = (key: string) => {
    setTasks((prev) =>
      prev
        .filter((t) => t.key !== key)
        .map((t) => (t.parentKey === key ? { ...t, parentKey: null } : t)),
    );
    setDependencies((prev) =>
      prev.filter((d) => d.predecessorKey !== key && d.successorKey !== key),
    );
    if (newTaskParentKey === key) setNewTaskParentKey("");
    if (newDepPred === key) setNewDepPred("");
    if (newDepSucc === key) setNewDepSucc("");
  };

  const handleAddMilestone = () => {
    const trimmed = newMilestoneTitle.trim();
    if (!trimmed) {
      setMilestoneError("Enter a milestone title before adding.");
      return;
    }
    setMilestoneError(null);
    setMilestones((prev) => [
      ...prev,
      {
        key: makeShortKey("ms"),
        title: trimmed.slice(0, 120),
        description: null,
        dueDate: newMilestoneDate || null,
      },
    ]);
    setNewMilestoneTitle("");
    setNewMilestoneDate("");
  };

  const handleAddDependency = () => {
    if (!newDepPred || !newDepSucc) {
      setDependencyError("Choose both a predecessor and a successor task.");
      return;
    }
    if (newDepPred === newDepSucc) {
      setDependencyError("A task cannot depend on itself.");
      return;
    }
    const exists = dependencies.some(
      (d) => d.predecessorKey === newDepPred && d.successorKey === newDepSucc,
    );
    if (exists) {
      setDependencyError("That dependency link already exists.");
      return;
    }
    if (wouldCreateDependencyCycle(dependencies, newDepPred, newDepSucc)) {
      setDependencyError("Circular dependencies are not allowed.");
      return;
    }
    setDependencyError(null);
    setDependencies((prev) => [...prev, { predecessorKey: newDepPred, successorKey: newDepSucc }]);
    setNewDepPred("");
    setNewDepSucc("");
  };

  const taskTitleByKey = new Map(tasks.map((t) => [t.key, t.title]));
  const listNameByKey = new Map(taskLists.map((l) => [l.key, l.name]));

  return (
    <form action={formAction} noValidate className="flex flex-col gap-6">
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="templateId" value={template.id} />
      <input type="hidden" name="color" value={color} />
      <input type="hidden" name="payloadJson" value={payloadJson} />

      {state.status === "error" && state.message ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </Alert>
      ) : null}
      {state.status === "success" && state.message ? (
        <Alert variant="success" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Template details</CardTitle>
          <CardDescription>Metadata, visibility, and enabled project modules.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-tpl-name">Template name</Label>
              <Input
                id="edit-tpl-name"
                name="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={100}
                disabled={isPending}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-tpl-category">Category</Label>
                <select
                  id="edit-tpl-category"
                  name="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={isPending}
                  className={selectClass}
                >
                  {TEMPLATE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-tpl-visibility">Visibility</Label>
                <select
                  id="edit-tpl-visibility"
                  name="visibility"
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as TemplateVisibility)}
                  disabled={isPending || !isCreator}
                  className={selectClass}
                >
                  <option value="workspace">Workspace</option>
                  {isCreator ? <option value="private">Private</option> : null}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="edit-tpl-desc">Description</Label>
            <textarea
              id="edit-tpl-desc"
              name="description"
              rows={2}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isPending}
              className="flex w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:opacity-50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <div className="flex flex-col gap-1.5">
              <Label>Accent color</Label>
              <div className="flex items-center gap-2">
                {PROJECT_COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    aria-label={`Select color ${preset}`}
                    onClick={() => setColor(preset)}
                    className={`h-6 w-6 rounded-full border-2 ${
                      color === preset
                        ? "scale-110 border-[var(--foreground)]"
                        : "border-transparent"
                    }`}
                    style={{ backgroundColor: preset }}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Enabled modules</Label>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--foreground)]">
                {(["tasks", "kanban", "calendar", "discussions"] as const).map((mod) => (
                  <label key={mod} className="inline-flex items-center gap-1.5 capitalize">
                    <input
                      type="checkbox"
                      checked={enabledModules[mod]}
                      onChange={(e) =>
                        setEnabledModules((prev) => ({ ...prev, [mod]: e.target.checked }))
                      }
                    />
                    {mod}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Task lists ({taskLists.length})</CardTitle>
          <CardDescription>Group template tasks into reusable phases or sections.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex gap-2">
            <Input
              aria-label="New task list name"
              placeholder="e.g. Discovery & Planning"
              value={newListName}
              onChange={(e) => {
                setNewListName(e.target.value);
                if (listError) setListError(null);
              }}
              maxLength={100}
            />
            <Button type="button" variant="outline" size="sm" onClick={handleAddList}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add list
            </Button>
          </div>
          {listError ? (
            <p role="alert" className="text-xs text-[var(--destructive)]">
              {listError}
            </p>
          ) : null}
          {taskLists.length > 0 ? (
            <ul className="divide-y divide-[var(--border)] rounded-md border border-[var(--border)]">
              {taskLists.map((list) => (
                <li key={list.key} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span className="font-medium text-[var(--foreground)]">{list.name}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove list ${list.name}`}
                    onClick={() => handleRemoveList(list.key)}
                  >
                    <Trash2 className="h-4 w-4 text-[var(--destructive)]" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tasks &amp; subtasks ({tasks.length})</CardTitle>
          <CardDescription>
            Define starter tasks, optional parent subtask links, and relative dates.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3 sm:grid-cols-6">
            <div className="sm:col-span-2">
              <Label htmlFor="tpl-new-task-title" className="text-xs">
                Title
              </Label>
              <Input
                id="tpl-new-task-title"
                placeholder="Kickoff meeting"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                maxLength={200}
              />
            </div>
            <div>
              <Label htmlFor="tpl-new-task-list" className="text-xs">
                Task list
              </Label>
              <select
                id="tpl-new-task-list"
                value={newTaskListKey}
                onChange={(e) => setNewTaskListKey(e.target.value)}
                className={selectClass}
              >
                <option value="">General</option>
                {taskLists.map((l) => (
                  <option key={l.key} value={l.key}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="tpl-new-task-parent" className="text-xs">
                Subtask of
              </Label>
              <select
                id="tpl-new-task-parent"
                value={newTaskParentKey}
                onChange={(e) => setNewTaskParentKey(e.target.value)}
                className={selectClass}
              >
                <option value="">Top-level</option>
                {tasks.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="tpl-new-task-priority" className="text-xs">
                Priority
              </Label>
              <select
                id="tpl-new-task-priority"
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                className={selectClass}
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="tpl-new-task-status" className="text-xs">
                Status
              </Label>
              <select
                id="tpl-new-task-status"
                value={newTaskStatus}
                onChange={(e) => setNewTaskStatus(e.target.value as TaskStatus)}
                className={selectClass}
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="tpl-new-task-start" className="text-xs">
                Start date (optional)
              </Label>
              <Input
                id="tpl-new-task-start"
                type="date"
                value={newTaskStartDate}
                onChange={(e) => setNewTaskStartDate(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="tpl-new-task-due" className="text-xs">
                Due date (optional)
              </Label>
              <Input
                id="tpl-new-task-due"
                type="date"
                value={newTaskDueDate}
                onChange={(e) => setNewTaskDueDate(e.target.value)}
              />
            </div>
            <div className="flex items-end sm:col-span-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={handleAddTask}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add task
              </Button>
            </div>
            {taskError ? (
              <p role="alert" className="text-xs text-[var(--destructive)] sm:col-span-6">
                {taskError}
              </p>
            ) : null}
          </div>

          {tasks.length > 0 ? (
            <ul className="divide-y divide-[var(--border)] rounded-md border border-[var(--border)]">
              {tasks.map((t) => (
                <li
                  key={t.key}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--foreground)]">
                      {t.parentKey ? "↳ " : ""}
                      {t.title}
                    </p>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {t.listKey ? (listNameByKey.get(t.listKey) ?? "List") : "General"} ·{" "}
                      {TASK_STATUS_LABELS[t.status]} · {TASK_PRIORITY_LABELS[t.priority]}
                      {t.startDate || t.dueDate
                        ? ` · ${t.startDate ?? "—"} → ${t.dueDate ?? "—"}`
                        : ""}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove task ${t.title}`}
                    onClick={() => handleRemoveTask(t.key)}
                  >
                    <Trash2 className="h-4 w-4 text-[var(--destructive)]" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Milestones ({milestones.length})</CardTitle>
            <CardDescription>Key checkpoints carried into new projects.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <Input
                aria-label="Milestone title"
                placeholder="Beta launch"
                value={newMilestoneTitle}
                onChange={(e) => setNewMilestoneTitle(e.target.value)}
                maxLength={120}
              />
              <Input
                aria-label="Milestone target date"
                type="date"
                value={newMilestoneDate}
                onChange={(e) => setNewMilestoneDate(e.target.value)}
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAddMilestone}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add milestone
              </Button>
            </div>
            {milestoneError ? (
              <p role="alert" className="text-xs text-[var(--destructive)]">
                {milestoneError}
              </p>
            ) : null}
            {milestones.length > 0 ? (
              <ul className="divide-y divide-[var(--border)] rounded-md border border-[var(--border)]">
                {milestones.map((m) => (
                  <li key={m.key} className="flex items-center justify-between px-3 py-2 text-sm">
                    <div>
                      <p className="font-medium text-[var(--foreground)]">{m.title}</p>
                      <p className="font-mono text-xs text-[var(--muted-foreground)]">
                        {m.dueDate ?? "No date"}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove milestone ${m.title}`}
                      onClick={() =>
                        setMilestones((prev) => prev.filter((item) => item.key !== m.key))
                      }
                    >
                      <Trash2 className="h-4 w-4 text-[var(--destructive)]" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dependencies ({dependencies.length})</CardTitle>
            <CardDescription>Finish-to-start links between template tasks.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <select
                aria-label="Predecessor task"
                value={newDepPred}
                onChange={(e) => setNewDepPred(e.target.value)}
                className={selectClass}
              >
                <option value="">Predecessor</option>
                {tasks.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.title}
                  </option>
                ))}
              </select>
              <select
                aria-label="Successor task"
                value={newDepSucc}
                onChange={(e) => setNewDepSucc(e.target.value)}
                className={selectClass}
              >
                <option value="">Successor</option>
                {tasks.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.title}
                  </option>
                ))}
              </select>
              <Button type="button" variant="outline" size="sm" onClick={handleAddDependency}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Link
              </Button>
            </div>
            {dependencyError ? (
              <p role="alert" className="text-xs text-[var(--destructive)]">
                {dependencyError}
              </p>
            ) : null}
            {dependencies.length > 0 ? (
              <ul className="divide-y divide-[var(--border)] rounded-md border border-[var(--border)]">
                {dependencies.map((d, idx) => (
                  <li
                    key={`${d.predecessorKey}-${d.successorKey}-${idx}`}
                    className="flex items-center justify-between px-3 py-2 text-xs"
                  >
                    <span className="truncate text-[var(--foreground)]">
                      {taskTitleByKey.get(d.predecessorKey) ?? d.predecessorKey} →{" "}
                      {taskTitleByKey.get(d.successorKey) ?? d.successorKey}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove dependency"
                      onClick={() => setDependencies((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2
                        className="h-3.5 w-3.5 text-[var(--destructive)]"
                        aria-hidden="true"
                      />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Saving template…
            </>
          ) : (
            "Save template changes"
          )}
        </Button>
      </div>
    </form>
  );
}
