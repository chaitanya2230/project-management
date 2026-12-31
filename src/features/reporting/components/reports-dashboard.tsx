"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { buildSafeCsv } from "@/features/reporting/csv";
import type { WorkspaceReportData } from "@/features/reporting/queries";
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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--muted-foreground)]">
          Total time logged: <strong className="text-[var(--foreground)]">{hours} hrs</strong> (
          {report.totalMinutesLogged} min)
        </p>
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
        <CardHeader>
          <CardTitle className="text-base">Project Progress</CardTitle>
          <CardDescription>Computed from real persisted tasks in this workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          {report.projects.length === 0 ? (
            <p className="py-4 text-sm text-[var(--muted-foreground)]">No project task data yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-xs text-[var(--muted-foreground)]">
                    <th className="py-2 pr-4">Project</th>
                    <th className="py-2 pr-4">To Do</th>
                    <th className="py-2 pr-4">In Progress</th>
                    <th className="py-2 pr-4">Done</th>
                    <th className="py-2">Overdue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {report.projects.map((p) => (
                    <tr key={p.projectId}>
                      <td className="py-2.5 pr-4 font-medium text-[var(--foreground)]">
                        {p.projectName}
                      </td>
                      <td className="py-2.5 pr-4">{p.todo}</td>
                      <td className="py-2.5 pr-4">{p.inProgress}</td>
                      <td className="py-2.5 pr-4">{p.done}</td>
                      <td className={`py-2.5 ${p.overdue > 0 ? "font-medium text-[var(--destructive)]" : ""}`}>
                        {p.overdue}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Team Workload</CardTitle>
          <CardDescription>Task counts grouped by assignee display name (emails kept private).</CardDescription>
        </CardHeader>
        <CardContent>
          {report.workload.length === 0 ? (
            <p className="py-4 text-sm text-[var(--muted-foreground)]">No workload data yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-xs text-[var(--muted-foreground)]">
                    <th className="py-2 pr-4">Member</th>
                    <th className="py-2 pr-4">Open</th>
                    <th className="py-2 pr-4">Done</th>
                    <th className="py-2">Overdue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {report.workload.map((w) => (
                    <tr key={w.assigneeName}>
                      <td className="py-2.5 pr-4 font-medium text-[var(--foreground)]">
                        {w.assigneeName}
                      </td>
                      <td className="py-2.5 pr-4">{w.openCount}</td>
                      <td className="py-2.5 pr-4">{w.doneCount}</td>
                      <td className={`py-2.5 ${w.overdueCount > 0 ? "font-medium text-[var(--destructive)]" : ""}`}>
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
