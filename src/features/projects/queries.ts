import { cache } from "react";
import { uuidSchema } from "@/features/workspaces/schemas";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ProjectStatus } from "@/types/domain";

export interface ProjectListItem {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  createdBy: string | null;
  creatorName: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Lists projects within a workspace filtered by status ('active' | 'archived').
 * Uses a single relational join to profiles (display_name only — NO email)
 * to avoid N+1 queries, and React.cache() for per-request deduplication.
 */
export const listWorkspaceProjects = cache(
  async (workspaceId: string, status: ProjectStatus = "active"): Promise<ProjectListItem[]> => {
    if (!uuidSchema.safeParse(workspaceId).success) {
      return [];
    }

    const supabase = await createServerSupabaseClient();
    if (!supabase) return [];

    const { data, error } = await supabase
      .from("projects")
      .select(
        "id, workspace_id, name, description, status, created_by, created_at, updated_at, profiles(display_name)",
      )
      .eq("workspace_id", workspaceId)
      .eq("status", status)
      .order("updated_at", { ascending: false })
      .limit(100);

    if (error || !data) return [];

    return data.map((row) => {
      const creator = row.profiles as unknown as { display_name: string } | null;
      return {
        id: row.id,
        workspaceId: row.workspace_id,
        name: row.name,
        description: row.description,
        status: row.status,
        createdBy: row.created_by,
        creatorName: creator?.display_name ?? "Former member",
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    });
  },
);

/**
 * Fetches a single project scoped strictly to workspaceId.
 * Returns null if the project does not exist or belongs to another workspace
 * so callers render a generic 404 (prevents ID enumeration).
 */
export const getWorkspaceProject = cache(
  async (workspaceId: string, projectId: string): Promise<ProjectListItem | null> => {
    if (!uuidSchema.safeParse(workspaceId).success || !uuidSchema.safeParse(projectId).success) {
      return null;
    }

    const supabase = await createServerSupabaseClient();
    if (!supabase) return null;

    const { data, error } = await supabase
      .from("projects")
      .select(
        "id, workspace_id, name, description, status, created_by, created_at, updated_at, profiles(display_name)",
      )
      .eq("workspace_id", workspaceId)
      .eq("id", projectId)
      .maybeSingle();

    if (error || !data) return null;

    const creator = data.profiles as unknown as { display_name: string } | null;
    return {
      id: data.id,
      workspaceId: data.workspace_id,
      name: data.name,
      description: data.description,
      status: data.status,
      createdBy: data.created_by,
      creatorName: creator?.display_name ?? "Former member",
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  },
);
