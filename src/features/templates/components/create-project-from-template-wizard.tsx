"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Loader2,
  Users,
} from "lucide-react";
import { createProjectFromTemplateAction } from "@/features/templates/actions";
import type { ProjectTemplateItem } from "@/features/templates/queries";
import {
  PROJECT_COLOR_PRESETS,
  type EnabledModulesConfig,
  type TemplateAssignmentMode,
  type TemplateDateMode,
} from "@/features/templates/schemas";
import { buildProjectStructureFromTemplate } from "@/features/templates/utils";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface WizardProps {
  workspaceId: string;
  workspaceName: string;
  eligibleWorkspaces?: { id: string; name: string }[];
  defaultStartDate?: string;
  template: ProjectTemplateItem;
  members: { userId: string; displayName: string }[];
}

const STEPS = [
  { id: 1, title: "Project Info" },
  { id: 2, title: "Structure" },
  { id: 3, title: "Dates" },
  { id: 4, title: "Assignments" },
  { id: 5, title: "Review" },
] as const;

export function CreateProjectFromTemplateWizard({
  workspaceId,
  workspaceName,
  eligibleWorkspaces,
  defaultStartDate = "",
  template,
  members,
}: WizardProps) {
  const [step, setStep] = React.useState(1);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const workspaceOptions = React.useMemo(
    () =>
      eligibleWorkspaces && eligibleWorkspaces.length > 0
        ? eligibleWorkspaces
        : [{ id: workspaceId, name: workspaceName }],
    [eligibleWorkspaces, workspaceId, workspaceName],
  );
  const [targetWorkspaceId, setTargetWorkspaceId] = React.useState(workspaceId);
  const targetWorkspaceName =
    workspaceOptions.find((w) => w.id === targetWorkspaceId)?.name ?? workspaceName;
  const usesRelativeOffsets =
    template.isSystem || (template.stats.maxOffsetDays !== null && !template.stats.earliestDate);

  // Stable idempotency key per wizard mount so retries/double-clicks never duplicate projects.
  const [idempotencyKey] = React.useState(() =>
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : "00000000-0000-4000-8000-000000000001",
  );

  // Step 1
  const [projectName, setProjectName] = React.useState(template.name);
  const [projectDescription, setProjectDescription] = React.useState(
    template.payload.projectDescription ?? template.description ?? "",
  );
  const [projectColor, setProjectColor] = React.useState<string>(
    template.color ?? PROJECT_COLOR_PRESETS[0],
  );
  const [enabledModules, setEnabledModules] = React.useState<EnabledModulesConfig>(
    template.payload.enabledModules,
  );

  // Step 2
  const [selectedListKeys, setSelectedListKeys] = React.useState<string[]>(() =>
    template.payload.taskLists.map((l) => l.key),
  );
  const [selectedTaskKeys, setSelectedTaskKeys] = React.useState<string[]>(() =>
    template.payload.tasks.map((t) => t.key),
  );
  const [selectedMilestoneKeys, setSelectedMilestoneKeys] = React.useState<string[]>(() =>
    template.payload.milestones.map((m) => m.key),
  );
  const [includeDependencies, setIncludeDependencies] = React.useState(true);

  // Step 3
  const [dateMode, setDateMode] = React.useState<TemplateDateMode>(
    usesRelativeOffsets ? "shift" : "keep",
  );
  const [newStartDate, setNewStartDate] = React.useState(
    usesRelativeOffsets ? defaultStartDate : "",
  );
  const [skipWeekends, setSkipWeekends] = React.useState(false);
  const [clearModeMilestoneDate, setClearModeMilestoneDate] = React.useState("");

  // Step 4
  const [assignmentMode, setAssignmentMode] = React.useState<TemplateAssignmentMode>("clear");
  const isDifferentWorkspace = targetWorkspaceId !== workspaceId;

  const validMemberIds = React.useMemo(
    () => (isDifferentWorkspace ? new Set<string>() : new Set(members.map((m) => m.userId))),
    [isDifferentWorkspace, members],
  );

  const assigneeStats = React.useMemo(() => {
    let totalAssigned = 0;
    let validInWorkspace = 0;
    for (const t of template.payload.tasks) {
      if (!selectedTaskKeys.includes(t.key) || !t.assigneeId) continue;
      totalAssigned += 1;
      if (validMemberIds.has(t.assigneeId)) validInWorkspace += 1;
    }
    return {
      totalAssigned,
      validInWorkspace,
      droppedCount: totalAssigned - validInWorkspace,
    };
  }, [selectedTaskKeys, template.payload.tasks, validMemberIds]);

  const previewStructure = React.useMemo(
    () =>
      buildProjectStructureFromTemplate({
        payload: template.payload,
        includedTaskListKeys: selectedListKeys,
        includedTaskKeys: selectedTaskKeys,
        includedMilestoneKeys: selectedMilestoneKeys,
        includeDependencies,
        dateOptions: {
          mode: dateMode,
          newStartDate: newStartDate || null,
          skipWeekends,
          clearModeMilestoneDate: clearModeMilestoneDate || null,
        },
        assignmentMode,
        validMemberIds,
      }),
    [
      assignmentMode,
      clearModeMilestoneDate,
      dateMode,
      includeDependencies,
      newStartDate,
      selectedListKeys,
      selectedMilestoneKeys,
      selectedTaskKeys,
      skipWeekends,
      template.payload,
      validMemberIds,
    ],
  );

  const collectWithDescendants = (rootKeys: string[]): Set<string> => {
    const result = new Set(rootKeys);
    const queue = [...rootKeys];
    while (queue.length > 0) {
      const current = queue.pop()!;
      for (const t of template.payload.tasks) {
        if (t.parentKey === current && !result.has(t.key)) {
          result.add(t.key);
          queue.push(t.key);
        }
      }
    }
    return result;
  };

  const toggleList = (listKey: string) => {
    const isIncluded = selectedListKeys.includes(listKey);
    const listTaskKeys = template.payload.tasks
      .filter((t) => t.listKey === listKey)
      .map((t) => t.key);

    if (isIncluded) {
      const toRemove = collectWithDescendants(listTaskKeys);
      setSelectedListKeys((prev) => prev.filter((k) => k !== listKey));
      setSelectedTaskKeys((prev) => prev.filter((k) => !toRemove.has(k)));
    } else {
      setSelectedListKeys((prev) => [...prev, listKey]);
      setSelectedTaskKeys((prev) => Array.from(new Set([...prev, ...listTaskKeys])));
    }
  };

  const toggleTask = (taskKey: string) => {
    setSelectedTaskKeys((prev) => {
      if (prev.includes(taskKey)) {
        const toRemove = collectWithDescendants([taskKey]);
        return prev.filter((k) => !toRemove.has(k));
      }
      return [...prev, taskKey];
    });
  };

  const toggleMilestone = (msKey: string) => {
    setSelectedMilestoneKeys((prev) =>
      prev.includes(msKey) ? prev.filter((k) => k !== msKey) : [...prev, msKey],
    );
  };

  const validateCurrentStep = (): string | null => {
    if (step === 1 && !projectName.trim()) {
      return "Enter a project name before continuing.";
    }
    if (step === 3 && dateMode === "shift" && !newStartDate) {
      return "Choose a new starting date when shifting dates.";
    }
    return null;
  };

  const goNext = () => {
    const err = validateCurrentStep();
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg(null);
    setStep((s) => Math.min(5, s + 1));
  };

  const handleConfirmCreate = async () => {
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const result = await createProjectFromTemplateAction({
        workspaceId: targetWorkspaceId,
        templateId: template.id,
        idempotencyKey,
        projectName: projectName.trim(),
        projectDescription: projectDescription.trim() || undefined,
        projectColor,
        enabledModules,
        includedTaskListKeys: selectedListKeys,
        includedTaskKeys: selectedTaskKeys,
        includedMilestoneKeys: selectedMilestoneKeys,
        includeDependencies,
        dateMode,
        newStartDate: newStartDate || null,
        skipWeekends,
        clearModeMilestoneDate: clearModeMilestoneDate || null,
        assignmentMode,
      });

      if (result && result.status === "error") {
        setErrorMsg(result.message ?? "Could not create project from template.");
        setSubmitting(false);
      }
    } catch (err) {
      // Allow Next.js redirect errors to propagate silently
      if (
        err &&
        typeof err === "object" &&
        "digest" in err &&
        typeof (err as { digest?: unknown }).digest === "string" &&
        (err as { digest: string }).digest.startsWith("NEXT_REDIRECT")
      ) {
        throw err;
      }
      setErrorMsg("Could not create project. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Wizard steps" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {STEPS.map((s) => {
          const isCurrent = step === s.id;
          const isDone = step > s.id;
          return (
            <div
              key={s.id}
              className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium ${
                isCurrent
                  ? "border-[var(--primary)] bg-[var(--primary-subtle)] text-[var(--primary)]"
                  : isDone
                    ? "border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)]"
                    : "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted-foreground)]"
              }`}
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-[11px]">
                {isDone ? <Check className="h-3 w-3" aria-hidden="true" /> : s.id}
              </span>
              <span className="truncate">{s.title}</span>
            </div>
          );
        })}
      </nav>

      {errorMsg ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </Alert>
      ) : null}

      <Card>
        {step === 1 ? (
          <>
            <CardHeader>
              <CardTitle>Step 1: Project Information</CardTitle>
              <CardDescription>
                Destination workspace: <strong>{targetWorkspaceName}</strong>.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {workspaceOptions.length > 1 ? (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="wiz-workspace">Destination workspace</Label>
                  <select
                    id="wiz-workspace"
                    value={targetWorkspaceId}
                    onChange={(e) => {
                      setTargetWorkspaceId(e.target.value);
                      if (e.target.value !== workspaceId) {
                        setAssignmentMode("clear");
                      }
                    }}
                    className="flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                  >
                    {workspaceOptions.map((ws) => (
                      <option key={ws.id} value={ws.id}>
                        {ws.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="wiz-name">Project name</Label>
                <Input
                  id="wiz-name"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  maxLength={100}
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="wiz-desc">Description</Label>
                <textarea
                  id="wiz-desc"
                  rows={3}
                  maxLength={2000}
                  value={projectDescription}
                  onChange={(e) => setProjectDescription(e.target.value)}
                  className="flex w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label>Project color</Label>
                <div className="flex flex-wrap gap-2">
                  {PROJECT_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      aria-label={`Select color ${preset}`}
                      onClick={() => setProjectColor(preset)}
                      className={`h-7 w-7 rounded-full border-2 ${
                        projectColor === preset
                          ? "scale-110 border-[var(--foreground)]"
                          : "border-transparent"
                      }`}
                      style={{ backgroundColor: preset }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Label>Enabled modules</Label>
                <div className="flex flex-wrap gap-4 text-sm text-[var(--foreground)]">
                  {(["tasks", "kanban", "calendar", "discussions"] as const).map((mod) => (
                    <label key={mod} className="inline-flex items-center gap-2 capitalize">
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
            </CardContent>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <CardHeader>
              <CardTitle>Step 2: Template Structure</CardTitle>
              <CardDescription>
                Choose which task lists, tasks, milestones, and dependencies to include.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {template.payload.taskLists.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold text-[var(--foreground)]">Task Lists</h3>
                  {template.payload.taskLists.map((list) => (
                    <label
                      key={list.key}
                      className="flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={selectedListKeys.includes(list.key)}
                        onChange={() => toggleList(list.key)}
                      />
                      <span className="font-medium text-[var(--foreground)]">{list.name}</span>
                    </label>
                  ))}
                </div>
              ) : null}

              {template.payload.tasks.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold text-[var(--foreground)]">
                    Tasks &amp; Subtasks ({selectedTaskKeys.length}/{template.payload.tasks.length})
                  </h3>
                  <div className="max-h-64 divide-y divide-[var(--border)] overflow-y-auto rounded-md border border-[var(--border)]">
                    {template.payload.tasks.map((task) => (
                      <label
                        key={task.key}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={selectedTaskKeys.includes(task.key)}
                            onChange={() => toggleTask(task.key)}
                          />
                          <span
                            className={
                              task.parentKey
                                ? "pl-4 text-[var(--muted-foreground)]"
                                : "font-medium text-[var(--foreground)]"
                            }
                          >
                            {task.parentKey ? "↳ " : ""}
                            {task.title}
                          </span>
                        </span>
                        <Badge variant="outline" className="text-[11px]">
                          {task.priority}
                        </Badge>
                      </label>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[var(--muted-foreground)]">
                  This template has no tasks yet. An empty project will be created.
                </p>
              )}

              {template.payload.milestones.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[var(--foreground)]">
                      Milestones ({selectedMilestoneKeys.length}/{template.payload.milestones.length})
                    </h3>
                    <label className="inline-flex items-center gap-2 text-xs text-[var(--foreground)]">
                      <input
                        type="checkbox"
                        checked={selectedMilestoneKeys.length > 0}
                        onChange={(e) =>
                          setSelectedMilestoneKeys(
                            e.target.checked ? template.payload.milestones.map((m) => m.key) : [],
                          )
                        }
                      />
                      Include milestones
                    </label>
                  </div>
                  {template.payload.milestones.map((ms) => (
                    <label
                      key={ms.key}
                      className="flex items-center justify-between gap-2 rounded-md border border-[var(--border)] px-3 py-2 text-sm"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedMilestoneKeys.includes(ms.key)}
                          onChange={() => toggleMilestone(ms.key)}
                        />
                        <span>{ms.title}</span>
                      </span>
                      <span className="font-mono text-xs text-[var(--muted-foreground)]">
                        {ms.dueDate
                          ? ms.dueDate
                          : ms.dueOffsetDays != null
                            ? `Day ${ms.dueOffsetDays + 1}`
                            : "No date"}
                      </span>
                    </label>
                  ))}
                </div>
              ) : null}

              {template.payload.dependencies.length > 0 ? (
                <label className="flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={includeDependencies}
                    onChange={(e) => setIncludeDependencies(e.target.checked)}
                  />
                  <span>
                    Include task dependencies ({previewStructure.dependencies.length} eligible)
                  </span>
                </label>
              ) : null}
            </CardContent>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
                Step 3: Date Handling
              </CardTitle>
              <CardDescription>
                Choose how original start/due dates and milestones should be applied. Undated items
                never receive invented dates.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid gap-3 sm:grid-cols-3">
                {(
                  [
                    {
                      id: "keep",
                      title: "Keep Original Dates",
                      desc: "Retain the exact dates stored in the template.",
                    },
                    {
                      id: "clear",
                      title: "Clear Dates",
                      desc: "Remove start and due dates from copied tasks.",
                    },
                    {
                      id: "shift",
                      title: "Shift Dates",
                      desc: "Set a new start date and preserve relative intervals & durations.",
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDateMode(opt.id)}
                    className={`rounded-md border p-3 text-left transition-colors ${
                      dateMode === opt.id
                        ? "border-[var(--primary)] bg-[var(--primary-subtle)]"
                        : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)]"
                    }`}
                  >
                    <p className="text-sm font-semibold text-[var(--foreground)]">{opt.title}</p>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">{opt.desc}</p>
                  </button>
                ))}
              </div>

              {dateMode === "shift" ? (
                <div className="grid gap-3 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="wiz-start-date">New starting date</Label>
                    <Input
                      id="wiz-start-date"
                      type="date"
                      value={newStartDate}
                      onChange={(e) => setNewStartDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2 text-sm text-[var(--foreground)]">
                      <input
                        type="checkbox"
                        checked={skipWeekends}
                        onChange={(e) => setSkipWeekends(e.target.checked)}
                      />
                      Skip weekends (Mon–Fri schedule)
                    </label>
                  </div>
                </div>
              ) : null}

              {dateMode === "clear" && selectedMilestoneKeys.length > 0 ? (
                <div className="flex flex-col gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-xs">
                  <p className="text-[var(--foreground)]">
                    Milestones require a target date in the database. Leave this blank to skip
                    milestones when clearing dates, or choose a single fallback target date:
                  </p>
                  <Input
                    aria-label="Optional fallback milestone date"
                    type="date"
                    value={clearModeMilestoneDate}
                    onChange={(e) => setClearModeMilestoneDate(e.target.value)}
                    className="max-w-xs"
                  />
                </div>
              ) : null}

              {previewStructure.tasks.some((t) => t.startDate || t.dueDate) ? (
                <div className="rounded-md border border-[var(--border)] p-3">
                  <p className="mb-2 text-xs font-semibold text-[var(--foreground)]">
                    Schedule preview (first 6 dated tasks)
                  </p>
                  <ul className="divide-y divide-[var(--border)] text-xs">
                    {previewStructure.tasks
                      .filter((t) => t.startDate || t.dueDate)
                      .slice(0, 6)
                      .map((t) => (
                        <li key={t.key} className="flex items-center justify-between py-1.5">
                          <span className="truncate text-[var(--foreground)]">{t.title}</span>
                          <span className="font-mono text-[var(--muted-foreground)]">
                            {t.startDate ?? "—"} → {t.dueDate ?? "—"}
                          </span>
                        </li>
                      ))}
                  </ul>
                </div>
              ) : null}
            </CardContent>
          </>
        ) : null}

        {step === 4 ? (
          <>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
                Step 4: Assignment Handling
              </CardTitle>
              <CardDescription>
                Non-members of <strong>{targetWorkspaceName}</strong> are never assigned tasks.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {(
                [
                  {
                    id: "preserve",
                    title: "Preserve valid assignments",
                    desc:
                      assigneeStats.totalAssigned > 0
                        ? `Keeps ${assigneeStats.validInWorkspace} valid assignment(s)${
                            assigneeStats.droppedCount > 0
                              ? ` and clears ${assigneeStats.droppedCount} non-member reference(s)`
                              : ""
                          }.`
                        : "No assignees are stored in this template.",
                  },
                  {
                    id: "clear",
                    title: "Clear assignments",
                    desc: "Create all tasks as Unassigned so you can delegate fresh.",
                  },
                  {
                    id: "later",
                    title: "Assign after project creation",
                    desc: "Leave all tasks unassigned now and assign team members on the project board.",
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAssignmentMode(opt.id)}
                  className={`rounded-md border p-3 text-left transition-colors ${
                    assignmentMode === opt.id
                      ? "border-[var(--primary)] bg-[var(--primary-subtle)]"
                      : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)]"
                  }`}
                >
                  <p className="text-sm font-semibold text-[var(--foreground)]">{opt.title}</p>
                  <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">{opt.desc}</p>
                </button>
              ))}
            </CardContent>
          </>
        ) : null}

        {step === 5 ? (
          <>
            <CardHeader>
              <CardTitle>Step 5: Review &amp; Create</CardTitle>
              <CardDescription>
                Confirm the project summary below. Nothing is created until you click{" "}
                <strong>Create Project</strong>.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 text-sm">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3">
                  <p className="text-xs text-[var(--muted-foreground)]">Project</p>
                  <p className="mt-1 flex items-center gap-2 font-semibold text-[var(--foreground)]">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: projectColor }}
                    />
                    {projectName}
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                    {projectDescription || "No description"}
                  </p>
                </div>
                <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3">
                  <p className="text-xs text-[var(--muted-foreground)]">Options</p>
                  <p className="mt-1 text-xs text-[var(--foreground)]">
                    Dates:{" "}
                    <strong className="capitalize">
                      {dateMode === "shift"
                        ? `Shift to ${newStartDate}${skipWeekends ? " (skip weekends)" : ""}`
                        : dateMode}
                    </strong>
                  </p>
                  <p className="mt-1 text-xs text-[var(--foreground)]">
                    Assignments:{" "}
                    <strong className="capitalize">
                      {assignmentMode === "later" ? "Assign later" : assignmentMode}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-md border border-[var(--border)] p-3 text-center">
                  <p className="text-lg font-semibold text-[var(--foreground)]">
                    {previewStructure.taskLists.length}
                  </p>
                  <p className="text-xs text-[var(--muted-foreground)]">Task Lists</p>
                </div>
                <div className="rounded-md border border-[var(--border)] p-3 text-center">
                  <p className="text-lg font-semibold text-[var(--foreground)]">
                    {previewStructure.tasks.length}
                  </p>
                  <p className="text-xs text-[var(--muted-foreground)]">Tasks &amp; Subtasks</p>
                </div>
                <div className="rounded-md border border-[var(--border)] p-3 text-center">
                  <p className="text-lg font-semibold text-[var(--foreground)]">
                    {previewStructure.milestones.length}
                  </p>
                  <p className="text-xs text-[var(--muted-foreground)]">Milestones</p>
                </div>
                <div className="rounded-md border border-[var(--border)] p-3 text-center">
                  <p className="text-lg font-semibold text-[var(--foreground)]">
                    {previewStructure.dependencies.length}
                  </p>
                  <p className="text-xs text-[var(--muted-foreground)]">Dependencies</p>
                </div>
              </div>
            </CardContent>
          </>
        ) : null}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {step > 1 ? (
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => {
                setErrorMsg(null);
                setStep((s) => Math.max(1, s - 1));
              }}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </Button>
          ) : (
            <Button asChild variant="ghost">
              <Link href={`/workspaces/${workspaceId}/templates`}>Cancel</Link>
            </Button>
          )}
        </div>

        <div>
          {step < 5 ? (
            <Button type="button" onClick={goNext}>
              Next
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : (
            <Button type="button" disabled={submitting} onClick={() => void handleConfirmCreate()}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Creating project…
                </>
              ) : (
                "Create Project"
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
