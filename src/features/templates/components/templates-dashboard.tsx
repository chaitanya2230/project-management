"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  CheckCircle2,
  Copy,
  Eye,
  LayoutTemplate,
  Lock,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import {
  deleteTemplateAction,
  duplicateTemplateAction,
  setTemplateArchivedAction,
  type TemplateActionState,
} from "@/features/templates/actions";
import { TemplateFormDialog } from "@/features/templates/components/template-form-dialog";
import { TemplatePreviewContent } from "@/features/templates/components/template-preview-content";
import type { ProjectTemplateItem } from "@/features/templates/queries";
import { TEMPLATE_CATEGORIES } from "@/features/templates/schemas";
import {
  canCreateTemplate,
  canDeleteTemplate,
  canEditTemplate,
  canUseTemplate,
} from "@/lib/auth/permissions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { WorkspaceRole } from "@/types/domain";

const INITIAL_STATE: TemplateActionState = { status: "idle" };

type TemplateTab = "workspace" | "mine" | "archived";
type TemplateSort = "updated_desc" | "name_asc";

interface TemplatesDashboardProps {
  workspaceId: string;
  currentUserId: string;
  userRole: WorkspaceRole;
  templates: ProjectTemplateItem[];
  projects: { id: string; name: string }[];
  defaultCreateOpen?: boolean;
  defaultCreateMode?: "blank" | "from_project";
  defaultProjectId?: string;
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function TemplatesDashboard({
  workspaceId,
  currentUserId,
  userRole,
  templates,
  projects,
  defaultCreateOpen = false,
  defaultCreateMode = "blank",
  defaultProjectId,
}: TemplatesDashboardProps) {
  const router = useRouter();
  const [tab, setTab] = React.useState<TemplateTab>("workspace");
  const [search, setSearch] = React.useState("");
  const [category, setCategory] = React.useState("all");
  const [sort, setSort] = React.useState<TemplateSort>("updated_desc");
  const [createOpen, setCreateOpen] = React.useState(defaultCreateOpen);
  const [previewTarget, setPreviewTarget] = React.useState<ProjectTemplateItem | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<ProjectTemplateItem | null>(null);

  const [dupState, dupAction, dupPending] = React.useActionState(
    duplicateTemplateAction,
    INITIAL_STATE,
  );
  const [archiveState, archiveAction, archivePending] = React.useActionState(
    setTemplateArchivedAction,
    INITIAL_STATE,
  );
  const [deleteState, deleteAction, deletePending] = React.useActionState(
    deleteTemplateAction,
    INITIAL_STATE,
  );

  const [feedback, setFeedback] = React.useState<TemplateActionState>(INITIAL_STATE);

  React.useEffect(() => {
    if (deleteState.status !== "idle") setFeedback(deleteState);
    if (deleteState.status === "success") {
      setDeleteTarget(null);
      router.refresh();
    }
  }, [deleteState, router]);

  React.useEffect(() => {
    if (dupState.status !== "idle") setFeedback(dupState);
    if (dupState.status === "success") {
      router.refresh();
    }
  }, [dupState, router]);

  React.useEffect(() => {
    if (archiveState.status !== "idle") setFeedback(archiveState);
    if (archiveState.status === "success") {
      router.refresh();
    }
  }, [archiveState, router]);

  const allowCreate = canCreateTemplate(userRole);

  const categories = React.useMemo(() => {
    const set = new Set<string>(TEMPLATE_CATEGORIES);
    for (const t of templates) set.add(t.category);
    return Array.from(set).sort();
  }, [templates]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = templates.filter((t) => {
      if (tab === "archived") {
        if (!t.archivedAt) return false;
      } else {
        if (t.archivedAt) return false;
        if (tab === "mine" && t.createdBy !== currentUserId) return false;
        if (tab === "workspace" && t.visibility !== "workspace") return false;
      }
      if (category !== "all" && t.category !== category) return false;
      if (q) {
        const hay = `${t.name} ${t.description ?? ""} ${t.category} ${t.creatorName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sort === "name_asc") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [category, currentUserId, search, sort, tab, templates]);

  const counts = React.useMemo(
    () => ({
      workspace: templates.filter((t) => !t.archivedAt && t.visibility === "workspace").length,
      mine: templates.filter((t) => !t.archivedAt && t.createdBy === currentUserId).length,
      archived: templates.filter((t) => Boolean(t.archivedAt)).length,
    }),
    [currentUserId, templates],
  );

  return (
    <div className="flex flex-col gap-5">
      {feedback.status === "error" && feedback.message ? (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback.message}</span>
        </Alert>
      ) : null}
      {feedback.status === "success" && feedback.message ? (
        <Alert variant="success" role="status">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback.message}</span>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Template scope"
          className="inline-flex flex-wrap items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-1"
        >
          {(
            [
              { id: "workspace", label: `Workspace Templates (${counts.workspace})` },
              { id: "mine", label: `My Templates (${counts.mine})` },
              { id: "archived", label: `Archived (${counts.archived})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === item.id
                  ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs"
                  : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {allowCreate ? (
          <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create template
          </Button>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--muted-foreground)]"
            aria-hidden="true"
          />
          <Input
            aria-label="Search templates"
            placeholder="Search templates…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <option value="all">All categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort templates"
          value={sort}
          onChange={(e) => setSort(e.target.value as TemplateSort)}
          className="flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <option value="updated_desc">Sort: Recently updated</option>
          <option value="name_asc">Sort: Name (A–Z)</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardHeader className="items-center py-10 text-center">
            <LayoutTemplate
              className="mb-2 h-8 w-8 text-[var(--muted-foreground)]"
              aria-hidden="true"
            />
            <CardTitle className="text-base">No templates found</CardTitle>
            <CardDescription className="max-w-md">
              {tab === "archived"
                ? "Archived templates will appear here so you can restore them later."
                : search || category !== "all"
                  ? "Try clearing your search or category filter."
                  : allowCreate
                    ? "Create a blank template or save an existing project structure to reuse it."
                    : "Workspace templates created by your team will appear here."}
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((tpl) => {
            const allowEdit = canEditTemplate({
              actorRole: userRole,
              actorUserId: currentUserId,
              templateCreatedBy: tpl.createdBy,
              visibility: tpl.visibility,
            });
            const allowDelete = canDeleteTemplate({
              actorRole: userRole,
              actorUserId: currentUserId,
              templateCreatedBy: tpl.createdBy,
              visibility: tpl.visibility,
            });
            const allowUse = canUseTemplate({
              actorRole: userRole,
              actorUserId: currentUserId,
              templateCreatedBy: tpl.createdBy,
              visibility: tpl.visibility,
              isArchived: Boolean(tpl.archivedAt),
            });

            return (
              <Card key={tpl.id} className="flex flex-col justify-between">
                <CardHeader className="gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: tpl.color ?? "#0f6e6e" }}
                        aria-hidden="true"
                      />
                      <CardTitle className="line-clamp-1 text-base">{tpl.name}</CardTitle>
                    </div>
                    <Badge variant={tpl.visibility === "private" ? "warning" : "secondary"}>
                      {tpl.visibility === "private" ? (
                        <Lock className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Users className="h-3 w-3" aria-hidden="true" />
                      )}
                      {tpl.visibility === "private" ? "Private" : "Workspace"}
                    </Badge>
                  </div>
                  <CardDescription className="line-clamp-2 min-h-[2.5rem]">
                    {tpl.description ?? "No description provided."}
                  </CardDescription>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <Badge variant="outline">{tpl.category}</Badge>
                    {tpl.archivedAt ? <Badge variant="destructive">Archived</Badge> : null}
                    <Badge variant="outline">
                      {tpl.stats.taskListCount} {tpl.stats.taskListCount === 1 ? "list" : "lists"}
                    </Badge>
                    <Badge variant="outline">
                      {tpl.stats.taskCount} {tpl.stats.taskCount === 1 ? "task" : "tasks"}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="flex flex-col gap-3 pt-0">
                  <div className="grid grid-cols-2 gap-1 text-[11px] text-[var(--muted-foreground)]">
                    <span className="truncate">By {tpl.creatorName}</span>
                    <span className="text-right">Used {tpl.usageCount}×</span>
                    <span>Created {formatShortDate(tpl.createdAt)}</span>
                    <span className="text-right">Updated {formatShortDate(tpl.updatedAt)}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setPreviewTarget(tpl)}
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Preview
                    </Button>
                    {allowUse ? (
                      <Button asChild size="sm">
                        <Link href={`/workspaces/${workspaceId}/templates/${tpl.id}/use`}>
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          Use
                        </Link>
                      </Button>
                    ) : null}
                    {allowEdit ? (
                      <Button asChild variant="ghost" size="icon" aria-label={`Edit ${tpl.name}`}>
                        <Link href={`/workspaces/${workspaceId}/templates/${tpl.id}`}>
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    ) : null}
                    {allowCreate ? (
                      <form action={dupAction}>
                        <input type="hidden" name="workspaceId" value={workspaceId} />
                        <input type="hidden" name="templateId" value={tpl.id} />
                        <Button
                          type="submit"
                          variant="ghost"
                          size="icon"
                          disabled={dupPending}
                          aria-label={`Duplicate ${tpl.name}`}
                          title="Duplicate"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </form>
                    ) : null}
                    {allowEdit ? (
                      <form action={archiveAction}>
                        <input type="hidden" name="workspaceId" value={workspaceId} />
                        <input type="hidden" name="templateId" value={tpl.id} />
                        <input
                          type="hidden"
                          name="archived"
                          value={tpl.archivedAt ? "false" : "true"}
                        />
                        <Button
                          type="submit"
                          variant="ghost"
                          size="icon"
                          disabled={archivePending}
                          aria-label={
                            tpl.archivedAt ? `Restore ${tpl.name}` : `Archive ${tpl.name}`
                          }
                          title={tpl.archivedAt ? "Restore" : "Archive"}
                        >
                          {tpl.archivedAt ? (
                            <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </Button>
                      </form>
                    ) : null}
                    {allowDelete ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${tpl.name}`}
                        title="Delete"
                        onClick={() => setDeleteTarget(tpl)}
                      >
                        <Trash2
                          className="h-3.5 w-3.5 text-[var(--destructive)]"
                          aria-hidden="true"
                        />
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <TemplateFormDialog
        workspaceId={workspaceId}
        projects={projects}
        open={createOpen}
        onOpenChange={setCreateOpen}
        defaultMode={defaultCreateMode}
        defaultProjectId={defaultProjectId}
      />

      <Dialog
        open={Boolean(previewTarget)}
        onOpenChange={(open) => {
          if (!open) setPreviewTarget(null);
        }}
      >
        <DialogContent className="max-w-3xl">
          {previewTarget ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: previewTarget.color ?? "#0f6e6e" }}
                    aria-hidden="true"
                  />
                  {previewTarget.name}
                </DialogTitle>
                <DialogDescription>
                  {previewTarget.description ?? "Read-only template preview."}
                </DialogDescription>
              </DialogHeader>
              <TemplatePreviewContent template={previewTarget} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setPreviewTarget(null)}>
                  Close
                </Button>
                {canUseTemplate({
                  actorRole: userRole,
                  actorUserId: currentUserId,
                  templateCreatedBy: previewTarget.createdBy,
                  visibility: previewTarget.visibility,
                  isArchived: Boolean(previewTarget.archivedAt),
                }) ? (
                  <Button asChild>
                    <Link href={`/workspaces/${workspaceId}/templates/${previewTarget.id}/use`}>
                      Use this template
                    </Link>
                  </Button>
                ) : null}
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete template?</DialogTitle>
            <DialogDescription>
              Permanently delete <strong>{deleteTarget?.name}</strong>. Any projects previously
              created from this template will remain untouched.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deletePending}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            {deleteTarget ? (
              <form action={deleteAction}>
                <input type="hidden" name="workspaceId" value={workspaceId} />
                <input type="hidden" name="templateId" value={deleteTarget.id} />
                <Button type="submit" variant="destructive" disabled={deletePending}>
                  Delete template
                </Button>
              </form>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
