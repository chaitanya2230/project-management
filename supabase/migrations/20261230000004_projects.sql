-- TeamBoard Phase 4 Migration: Workspace-scoped projects (no project_members in MVP).
-- Status: LOCAL FILE ONLY — NOT executed against any hosted database.
-- Prerequisites: 20261230000001_auth_profiles.sql, 20261230000002_workspaces_and_roles.sql

-- 1. Forward security tightening for earlier trigger helper functions --------
REVOKE ALL ON FUNCTION private.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.prevent_profile_immutable_edits() FROM PUBLIC, anon, authenticated;

-- 2. Table -------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  description text CHECK (description IS NULL OR char_length(description) <= 2000),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Supports composite FK (project_id, workspace_id) from tasks in Phase 5.
  CONSTRAINT projects_id_workspace_unique UNIQUE (id, workspace_id)
);

CREATE INDEX IF NOT EXISTS idx_projects_workspace_status_updated
  ON public.projects (workspace_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_projects_created_by
  ON public.projects (workspace_id, created_by);

-- 3. Triggers ----------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.prevent_project_immutable_edits()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id <> OLD.id THEN
    RAISE EXCEPTION 'projects.id is immutable';
  END IF;
  IF NEW.workspace_id <> OLD.workspace_id THEN
    RAISE EXCEPTION 'projects.workspace_id is immutable';
  END IF;
  IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'projects.created_by is immutable';
  END IF;
  IF NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'projects.created_at is immutable';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_project_immutable_edits() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS projects_set_updated_at ON public.projects;
CREATE TRIGGER projects_set_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

DROP TRIGGER IF EXISTS projects_prevent_immutable_edits ON public.projects;
CREATE TRIGGER projects_prevent_immutable_edits
  BEFORE UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_project_immutable_edits();

-- 4. Row Level Security & Least-Privilege Column Grants ----------------------
-- Visibility: All workspace members can view all projects in their workspace.
-- No project_members table in MVP.

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.projects FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.projects TO authenticated;
GRANT INSERT (workspace_id, name, description, created_by) ON public.projects TO authenticated;
GRANT UPDATE (name, description, status) ON public.projects TO authenticated;
GRANT DELETE ON public.projects TO authenticated;

DROP POLICY IF EXISTS projects_select_member ON public.projects;
CREATE POLICY projects_select_member
  ON public.projects
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS projects_insert_member ON public.projects;
CREATE POLICY projects_insert_member
  ON public.projects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  );

DROP POLICY IF EXISTS projects_update_policy ON public.projects;
CREATE POLICY projects_update_policy
  ON public.projects
  FOR UPDATE
  TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    OR (
      private.has_workspace_role(workspace_id, ARRAY['member'])
      AND created_by = auth.uid()
    )
  )
  WITH CHECK (
    private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    OR (
      private.has_workspace_role(workspace_id, ARRAY['member'])
      AND created_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS projects_delete_admin_owner ON public.projects;
CREATE POLICY projects_delete_admin_owner
  ON public.projects
  FOR DELETE
  TO authenticated
  USING (private.has_workspace_role(workspace_id, ARRAY['owner', 'admin']));
