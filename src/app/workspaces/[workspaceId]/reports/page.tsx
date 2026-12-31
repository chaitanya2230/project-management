import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportsDashboard } from "@/features/reporting/components/reports-dashboard";
import { getWorkspaceReportData } from "@/features/reporting/queries";
import { getWorkspaceContext } from "@/features/workspaces/queries";

export const metadata: Metadata = {
  title: "Reports",
};

export default async function WorkspaceReportsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();

  const report = await getWorkspaceReportData(workspaceId);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">
          Reports &amp; Export
        </h1>
        <p className="text-sm text-[var(--muted-foreground)]">
          Authorized project progress, team workload, and safe CSV export for {ctx.workspace.name}.
        </p>
      </div>
      <ReportsDashboard workspaceSlug={ctx.workspace.slug} report={report} />
    </div>
  );
}
