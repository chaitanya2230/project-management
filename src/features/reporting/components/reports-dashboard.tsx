"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Clock, Download, FolderKanban } from "lucide-react";
import { buildSafeCsv } from "@/features/reporting/csv";
import type { WorkspaceReportData } from "@/features/reporting/queries";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { UserAvatar } from "@/components/shared/task-indicators";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ReportsDashboard({
  workspaceSlug,
  report,
}: {
  workspaceSlug: string;
  report: WorkspaceReportData;
}) {
  const handleExportCsv = () => {
    const csv = buildSafeCsv(
      ["Task", "Project", "Status", "Priority", "Assignee", "Due Date"],
      report.exportRows.map((r) => [
        r.title,
        r.projectName,
        r.status,
        r.priority,
        r.assigneeName,
        r.dueDate,
      ]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${workspaceSlug}-tasks-report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const hours = (report.totalMinutesLogged / 60).toFixed(1);
  const totalDone = report.projects.reduce((acc, p) => acc + p.done, 0);
  const totalTasks = report.projects.reduce((acc, p) => acc + p.todo + p.inProgress + p.done, 0);
  const totalOverdue = report.projects.reduce((acc, p) => acc + p.overdue, 0);
  const completionPct = totalTasks > 0 ? Math.round((totalDone / totalTasks) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Tracked Projects"
          value={report.projects.length}
          tone="primary"
          icon={<FolderKanban className="h-4 w-4" aria-hidden="true" />}
        />
        <StatCard
          label="Completion Rate"
          value={`${completionPct}%`}
          tone="success"
          hint={`${totalDone}/${totalTasks} done`}
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
        />
        <StatCard
          label="Overdue Tasks"
          value={totalOverdue}
          tone="destructive"
          icon={<AlertCircle className="h-4 w-4" aria-hidden="true" />}
        />
        <StatCard
          label="Time Logged"
          value={`${hours}h`}
          tone="info"
          hint={`${report.totalMinutesLogged} min`}
          icon={<Clock className="h-4 w-4" aria-hidden="true" />}
        />
      </div>

      <div className="flex items-center justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={report.exportRows.length === 0}
          onClick={handleExportCsv}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Export tasks CSV
        </Button>
      </div>

      <Card>
        <CardHeader className="border-b border-[var(--border)] pb-4">
          <CardTitle className="text-sm">Project Progress</CardTitle>
          <CardDescription>Computed from real persisted tasks in this workspace.</CardDescription>
        </CardHeader>
        <CardContent className="pt-5">
          {report.projects.length === 0 ? (
            <EmptyState
              compact
              title="No project task data yet"
              description="Once tasks exist in your workspace projects, completion bars and breakdowns will appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[11px] font-semibold tracking-wide text-[var(--muted-foreground)] uppercase">
                    <th className="py-2.5 pr-4">Project</th>
                    <th className="py-2.5 pr-4">Completion</th>
                    <th className="py-2.5 pr-4">To Do</th>
                    <th className="py-2.5 pr-4">In Progress</th>
                    <th className="py-2.5 pr-4">Done</th>
                    <th className="py-2.5">Overdue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {report.projects.map((p) => {
                    const total = p.todo + p.inProgress + p.done;
                    const donePct = total > 0 ? (p.done / total) * 100 : 0;
                    const ipPct = total > 0 ? (p.inProgress / total) * 100 : 0;
                    const pctLabel = Math.round(donePct);
                    return (
                      <tr key={p.projectId} className="hover:bg-[var(--surface-subtle)]/70">
                        <td className="py-3 pr-4 font-medium text-[var(--foreground)]">
                          {p.projectName}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex w-36 items-center gap-2">
                            <div className="flex h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                              <div
                                className="h-full bg-emerald-500"
                                style={{ width: `${donePct}%` }}
                              />
                              <div className="h-full bg-sky-500" style={{ width: `${ipPct}%` }} />
                            </div>
                            <span className="w-9 text-right font-mono text-[11px] tabular-nums text-[var(--muted-foreground)]">
                              {pctLabel}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pr-4 font-mono tabular-nums text-[var(--foreground-secondary)]">
                          {p.todo}
                        </td>
                        <td className="py-3 pr-4 font-mono tabular-nums text-[var(--info)]">
                          {p.inProgress}
                        </td>
                        <td className="py-3 pr-4 font-mono tabular-nums text-[var(--success)]">
                          {p.done}
                        </td>
                        <td
                          className={`py-3 font-mono tabular-nums ${
                            p.overdue > 0
                              ? "font-semibold text-[var(--destructive)]"
                              : "text-[var(--muted-foreground)]"
                          }`}
                        >
                          {p.overdue}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-[var(--border)] pb-4">
          <CardTitle className="text-sm">Team Workload</CardTitle>
          <CardDescription>
            Task counts grouped by assignee display name (emails kept private).
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-5">
          {report.workload.length === 0 ? (
            <EmptyState
              compact
              title="No workload data yet"
              description="Assign tasks to team members to visualize open and completed workload."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[11px] font-semibold tracking-wide text-[var(--muted-foreground)] uppercase">
                    <th className="py-2.5 pr-4">Member</th>
                    <th className="py-2.5 pr-4">Open</th>
                    <th className="py-2.5 pr-4">Done</th>
                    <th className="py-2.5">Overdue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {report.workload.map((w) => (
                    <tr key={w.assigneeName} className="hover:bg-[var(--surface-subtle)]/70">
                      <td className="py-3 pr-4">
                        <div className="inline-flex items-center gap-2.5 font-medium text-[var(--foreground)]">
                          <UserAvatar name={w.assigneeName} size="xs" />
                          {w.assigneeName}
                        </div>
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-[var(--foreground-secondary)]">
                        {w.openCount}
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-[var(--success)]">
                        {w.doneCount}
                      </td>
                      <td
                        className={`py-3 font-mono tabular-nums ${
                          w.overdueCount > 0
                            ? "font-semibold text-[var(--destructive)]"
                            : "text-[var(--muted-foreground)]"
                        }`}
                      >
                        {w.overdueCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
