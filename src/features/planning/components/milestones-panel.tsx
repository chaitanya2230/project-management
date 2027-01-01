"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Flag, Loader2, Plus, Trash2 } from "lucide-react";
import {
  createMilestoneAction,
  deleteMilestoneAction,
  updateMilestoneStatusAction,
  type PlanningActionState,
} from "@/features/planning/actions";
import type { MilestoneItem } from "@/features/planning/queries";
import { EmptyState } from "@/components/shared/empty-state";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

const INITIAL_STATE: PlanningActionState = { status: "idle" };

interface MilestonesPanelProps {
  workspaceId: string;
  projects: { id: string; name: string }[];
  milestones: MilestoneItem[];
  canCreate: boolean;
  canDelete: boolean;
}

export function MilestonesPanel({
  workspaceId,
  projects,
  milestones,
  canCreate,
  canDelete,
}: MilestonesPanelProps) {
  const [createState, createAction, createPending] = React.useActionState(
    createMilestoneAction,
    INITIAL_STATE,
  );
  const [, toggleAction, togglePending] = React.useActionState(
    updateMilestoneStatusAction,
    INITIAL_STATE,
  );
  const [, deleteAction, deletePending] = React.useActionState(
    deleteMilestoneAction,
    INITIAL_STATE,
  );

  return (
    <Card>
      <CardHeader className="border-b border-[var(--border)] pb-4">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Flag className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          Milestones
        </CardTitle>
        <CardDescription>Track major project checkpoints and target dates.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 pt-5">
        {canCreate && projects.length > 0 ? (
          <form
            action={createAction}
            className="grid gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 sm:grid-cols-[1.4fr_1fr_1fr_auto]"
          >
            <input type="hidden" name="workspaceId" value={workspaceId} />
            {createState.status === "error" && createState.message ? (
              <div className="sm:col-span-4">
                <Alert variant="destructive" role="alert">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{createState.message}</span>
                </Alert>
              </div>
            ) : null}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ms-title">Title</Label>
              <Input
                id="ms-title"
                name="title"
                placeholder="Beta Release"
                required
                maxLength={120}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ms-project">Project</Label>
              <Select id="ms-project" name="projectId" defaultValue={projects[0]?.id}>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ms-date">Target date</Label>
              <Input id="ms-date" name="dueDate" type="date" required />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={createPending} className="w-full sm:w-auto">
                {createPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="h-4 w-4" aria-hidden="true" />
                )}
                Add
              </Button>
            </div>
          </form>
        ) : null}

        {milestones.length === 0 ? (
          <EmptyState
            compact
            icon={<Flag className="h-4 w-4" aria-hidden="true" />}
            title="No milestones created yet"
            description="Create a target checkpoint to track key delivery dates across projects."
          />
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {milestones.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 transition-colors hover:bg-[var(--surface-subtle)]/50"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[var(--foreground)]">{m.title}</span>
                    <Badge variant={m.status === "completed" ? "success" : "outline"}>
                      {m.status === "completed" ? "Completed" : "Open"}
                    </Badge>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-[var(--muted-foreground)]">
                    <span className="font-sans">{m.projectName}</span> · Due {m.dueDate}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {canCreate ? (
                    <form action={toggleAction}>
                      <input type="hidden" name="workspaceId" value={workspaceId} />
                      <input type="hidden" name="milestoneId" value={m.id} />
                      <input
                        type="hidden"
                        name="status"
                        value={m.status === "completed" ? "open" : "completed"}
                      />
                      <Button type="submit" variant="outline" size="sm" disabled={togglePending}>
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {m.status === "completed" ? "Reopen" : "Complete"}
                      </Button>
                    </form>
                  ) : null}
                  {canDelete ? (
                    <form action={deleteAction}>
                      <input type="hidden" name="workspaceId" value={workspaceId} />
                      <input type="hidden" name="milestoneId" value={m.id} />
                      <Button
                        type="submit"
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete milestone ${m.title}`}
                        disabled={deletePending}
                        className="text-[var(--muted-foreground)] hover:text-[var(--destructive)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </form>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
