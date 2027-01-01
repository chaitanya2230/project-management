"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, FolderPlus, Loader2, Plus } from "lucide-react";
import {
  createBlankTemplateAction,
  createTemplateFromProjectAction,
  type TemplateActionState,
} from "@/features/templates/actions";
import { PROJECT_COLOR_PRESETS, TEMPLATE_CATEGORIES } from "@/features/templates/schemas";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const INITIAL_STATE: TemplateActionState = { status: "idle" };

const selectClass =
  "flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--foreground)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50";

interface TemplateFormDialogProps {
  workspaceId: string;
  projects: { id: string; name: string }[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultMode?: "blank" | "from_project";
  defaultProjectId?: string;
}

export function TemplateFormDialog({
  workspaceId,
  projects,
  open,
  onOpenChange,
  defaultMode = "blank",
  defaultProjectId,
}: TemplateFormDialogProps) {
  const router = useRouter();
  const [mode, setMode] = React.useState<"blank" | "from_project">(defaultMode);
  const [color, setColor] = React.useState<string>(PROJECT_COLOR_PRESETS[0]);
  const [sourceProjectId, setSourceProjectId] = React.useState<string>(
    defaultProjectId ?? projects[0]?.id ?? "",
  );
  const lastHandledTemplateIdRef = React.useRef<string | null>(null);

  const [blankState, blankAction, blankPending] = React.useActionState(
    createBlankTemplateAction,
    INITIAL_STATE,
  );
  const [fromProjectState, fromProjectAction, fromProjectPending] = React.useActionState(
    createTemplateFromProjectAction,
    INITIAL_STATE,
  );

  React.useEffect(() => {
    if (!open) return;
    setMode(defaultMode);
    setSourceProjectId(defaultProjectId ?? projects[0]?.id ?? "");
  }, [defaultMode, defaultProjectId, open, projects]);

  React.useEffect(() => {
    if (!open) return;
    const activeState = mode === "blank" ? blankState : fromProjectState;
    if (
      activeState.status === "success" &&
      activeState.templateId &&
      activeState.templateId !== lastHandledTemplateIdRef.current
    ) {
      lastHandledTemplateIdRef.current = activeState.templateId;
      onOpenChange(false);
      router.push(`/workspaces/${workspaceId}/templates/${activeState.templateId}`);
      router.refresh();
    }
  }, [blankState, fromProjectState, mode, onOpenChange, open, router, workspaceId]);

  const activeState = mode === "blank" ? blankState : fromProjectState;
  const isPending = blankPending || fromProjectPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Create project template</DialogTitle>
          <DialogDescription>
            Build a reusable blueprint once and apply it to future projects.
          </DialogDescription>
        </DialogHeader>

        <div
          role="tablist"
          aria-label="Template creation method"
          className="grid grid-cols-2 gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "blank"}
            onClick={() => setMode("blank")}
            className={`inline-flex items-center justify-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium transition-colors ${
              mode === "blank"
                ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Blank Template
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "from_project"}
            onClick={() => setMode("from_project")}
            disabled={projects.length === 0}
            className={`inline-flex items-center justify-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-50 ${
              mode === "from_project"
                ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            <FolderPlus className="h-4 w-4" aria-hidden="true" />
            From Existing Project
          </button>
        </div>

        <form
          action={mode === "blank" ? blankAction : fromProjectAction}
          noValidate
          className="flex flex-col gap-4"
        >
          <input type="hidden" name="workspaceId" value={workspaceId} />
          <input type="hidden" name="color" value={color} />

          {activeState.status === "error" && activeState.message ? (
            <Alert variant="destructive" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{activeState.message}</span>
            </Alert>
          ) : null}

          {mode === "from_project" ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tpl-source-project">Source project</Label>
              <select
                id="tpl-source-project"
                name="projectId"
                value={sourceProjectId}
                onChange={(e) => setSourceProjectId(e.target.value)}
                disabled={isPending}
                className={selectClass}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tpl-name">Template name</Label>
            <Input
              id="tpl-name"
              name="name"
              required
              maxLength={100}
              disabled={isPending}
              placeholder="e.g. Product Launch Blueprint"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tpl-description">Description (optional)</Label>
            <textarea
              id="tpl-description"
              name="description"
              rows={3}
              maxLength={2000}
              disabled={isPending}
              placeholder="Describe what kind of projects this template is best suited for."
              className="flex w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tpl-category">Category</Label>
              <select
                id="tpl-category"
                name="category"
                defaultValue="General"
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
              <Label htmlFor="tpl-visibility">Visibility</Label>
              <select
                id="tpl-visibility"
                name="visibility"
                defaultValue="workspace"
                disabled={isPending}
                className={selectClass}
              >
                <option value="workspace">Workspace (all members)</option>
                <option value="private">Private (only me)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Color</Label>
            <div className="flex flex-wrap items-center gap-2">
              {PROJECT_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  aria-label={`Select color ${preset}`}
                  onClick={() => setColor(preset)}
                  className={`h-7 w-7 rounded-full border-2 transition-transform ${
                    color === preset ? "scale-110 border-[var(--foreground)]" : "border-transparent"
                  }`}
                  style={{ backgroundColor: preset }}
                />
              ))}
            </div>
          </div>

          {mode === "from_project" ? (
            <fieldset className="flex flex-col gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs">
              <legend className="px-1 font-medium text-[var(--foreground)]">
                Include in template structure
              </legend>
              <label className="flex items-center gap-2 text-[var(--foreground)]">
                <input type="checkbox" name="includeDates" value="true" defaultChecked />
                <span>Include start/due dates for future date shifting</span>
              </label>
              <label className="flex items-center gap-2 text-[var(--foreground)]">
                <input type="checkbox" name="includeMilestones" value="true" defaultChecked />
                <span>Include milestones</span>
              </label>
              <label className="flex items-center gap-2 text-[var(--foreground)]">
                <input type="checkbox" name="includeDependencies" value="true" defaultChecked />
                <span>Include finish-to-start task dependencies</span>
              </label>
              <label className="flex items-center gap-2 text-[var(--foreground)]">
                <input type="checkbox" name="includeAssignees" value="true" />
                <span>Include current workspace assignees (off by default)</span>
              </label>
              <p className="pt-1 text-[11px] text-[var(--muted-foreground)]">
                Comments, discussions, activity history, notifications, attachments, time entries,
                and private credentials are never copied.
              </p>
            </fieldset>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Creating…
                </>
              ) : mode === "blank" ? (
                "Create & Edit Structure"
              ) : (
                "Save Project as Template"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
