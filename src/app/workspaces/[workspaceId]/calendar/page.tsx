import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { listWorkspaceProjects } from "@/features/projects/queries";
import { CalendarView } from "@/features/planning/components/calendar-view";
import { MilestonesPanel } from "@/features/planning/components/milestones-panel";
import { listCalendarItems, listWorkspaceMilestones } from "@/features/planning/queries";
import { getWorkspaceContext } from "@/features/workspaces/queries";
import { canCreateProject, canDeleteProject } from "@/lib/auth/permissions";

export const metadata: Metadata = {
  title: "Calendar & Milestones",
};

export default async function WorkspaceCalendarPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const [projects, milestones, calendarItems] = await Promise.all([
    listWorkspaceProjects(workspaceId, "active"),
    listWorkspaceMilestones(workspaceId),
    listCalendarItems(workspaceId),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        icon={<CalendarDays className="h-5 w-5" aria-hidden="true" />}
        title="Calendar & Milestones"
        description={`Persisted task due dates and project milestones for ${ctx.workspace.name}.`}
      />

      <CalendarView items={calendarItems} />

      <MilestonesPanel
        workspaceId={workspaceId}
        projects={projects.map((p) => ({ id: p.id, name: p.name }))}
        milestones={milestones}
        canCreate={canCreateProject(ctx.workspace.role)}
        canDelete={canDeleteProject(ctx.workspace.role)}
      />
    </div>
  );
}
