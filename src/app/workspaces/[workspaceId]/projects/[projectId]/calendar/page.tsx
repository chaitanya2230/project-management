import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FolderKanban } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { listProjectCalendarBundle } from "@/features/planning/calendar-queries";
import { getTodayInTimezone } from "@/features/planning/calendar-utils";
import { ProjectCalendar } from "@/features/planning/components/project-calendar";
import { ProjectSubNav } from "@/features/projects/components/project-sub-nav";
import { getWorkspaceProject } from "@/features/projects/queries";
import { getWorkspaceContext, listWorkspaceMembers } from "@/features/workspaces/queries";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Project Calendar",
};

export default async function ProjectCalendarPage({
  params,
}: {
  params: Promise<{ workspaceId: string; projectId: string }>;
}) {
  const { workspaceId, projectId } = await params;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const project = await getWorkspaceProject(workspaceId, projectId);
  if (!project) notFound();

  const [bundle, members] = await Promise.all([
    listProjectCalendarBundle(workspaceId, projectId),
    listWorkspaceMembers(workspaceId, ctx.userId),
  ]);

  const initialToday = getTodayInTimezone("UTC");

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        backLink={
          <Button asChild variant="ghost" size="sm">
            <Link href={`/workspaces/${workspaceId}/projects`}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to projects
            </Link>
          </Button>
        }
        icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
        title={`${project.name} — Calendar`}
        description={`Tasks, milestones, and independent calendar events for ${project.name}.`}
        badge={
          <Badge variant={project.status === "active" ? "success" : "outline"}>
            {project.status === "active" ? "Active" : "Archived"}
          </Badge>
        }
      />

      <ProjectSubNav workspaceId={workspaceId} projectId={projectId} active="calendar" />

      <ProjectCalendar
        workspaceId={workspaceId}
        projectId={projectId}
        projectArchived={project.status === "archived"}
        currentUserId={ctx.userId}
        userRole={ctx.workspace.role}
        items={bundle.items}
        members={members.map((m) => ({ userId: m.userId, displayName: m.displayName }))}
        initialTimezone="UTC"
        initialToday={initialToday}
      />
    </div>
  );
}
