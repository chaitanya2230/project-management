import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
        title="Reports & Export"
        description={`Authorized project progress, team workload, and safe CSV export for ${ctx.workspace.name}.`}
      />
      <ReportsDashboard workspaceSlug={ctx.workspace.slug} report={report} />
    </div>
  );
}
