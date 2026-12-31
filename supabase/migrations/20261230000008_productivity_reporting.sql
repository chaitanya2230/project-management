-- TeamBoard Phase 8 Migration: Productivity & Reporting
-- (time_entries, project_templates, personal saved_views).
-- Status: LOCAL FILE ONLY — NOT executed against any hosted database.
-- Prerequisites: 000001..000007

-- 1. Time Tracking Entries ----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.time_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  task_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 1 AND 1440),
  work_date date NOT NULL DEFAULT current_date,
  note text CHECK (note IS NULL OR char_length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT time_entries_task_workspace_fkey
    FOREIGN KEY (task_id, workspace_id)
    REFERENCES public.tasks(id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_time_entries_workspace_date
  ON public.time_entries (workspace_id, work_date DESC);

CREATE INDEX IF NOT EXISTS idx_time_entries_user_date
  ON public.time_entries (user_id, work_date DESC);

DROP TRIGGER IF EXISTS time_entries_set_updated_at ON public.time_entries;
CREATE TRIGGER time_entries_set_updated_at
  BEFORE UPDATE ON public.time_entries
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

ALTER TABLE public.time_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.time_entries FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.time_entries TO authenticated;
GRANT INSERT (workspace_id, task_id, user_id, duration_minutes, work_date, note)
  ON public.time_entries TO authenticated;
GRANT UPDATE (duration_minutes, work_date, note) ON public.time_entries TO authenticated;

DROP POLICY IF EXISTS time_entries_select_member ON public.time_entries;
CREATE POLICY time_entries_select_member
  ON public.time_entries
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS time_entries_insert_own ON public.time_entries;
CREATE POLICY time_entries_insert_own
  ON public.time_entries
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  );

DROP POLICY IF EXISTS time_entries_update_own ON public.time_entries;
CREATE POLICY time_entries_update_own
  ON public.time_entries
  FOR UPDATE
  TO authenticated
  USING (
    user_id = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  )
  WITH CHECK (
    user_id = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  );

DROP POLICY IF EXISTS time_entries_delete_policy ON public.time_entries;
CREATE POLICY time_entries_delete_policy
  ON public.time_entries
  FOR DELETE
  TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    OR (
      user_id = auth.uid()
      AND private.has_workspace_role(workspace_id, ARRAY['member'])
    )
  );

-- 2. Reusable Project Templates (strictly workspace-scoped) -------------------
CREATE TABLE IF NOT EXISTS public.project_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  description text CHECK (description IS NULL OR char_length(description) <= 2000),
  task_definitions jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(task_definitions) = 'array'),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_project_templates_workspace
  ON public.project_templates (workspace_id, created_at DESC);

DROP TRIGGER IF EXISTS project_templates_set_updated_at ON public.project_templates;
CREATE TRIGGER project_templates_set_updated_at
  BEFORE UPDATE ON public.project_templates
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

ALTER TABLE public.project_templates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.project_templates FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.project_templates TO authenticated;
GRANT INSERT (workspace_id, name, description, task_definitions, created_by)
  ON public.project_templates TO authenticated;
GRANT UPDATE (name, description, task_definitions) ON public.project_templates TO authenticated;

DROP POLICY IF EXISTS project_templates_select_member ON public.project_templates;
CREATE POLICY project_templates_select_member
  ON public.project_templates
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS project_templates_insert_member ON public.project_templates;
CREATE POLICY project_templates_insert_member
  ON public.project_templates
  FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  );

DROP POLICY IF EXISTS project_templates_update_policy ON public.project_templates;
CREATE POLICY project_templates_update_policy
  ON public.project_templates
  FOR UPDATE
  TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    OR (
      created_by = auth.uid()
      AND private.has_workspace_role(workspace_id, ARRAY['member'])
    )
  )
  WITH CHECK (
    private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    OR (
      created_by = auth.uid()
      AND private.has_workspace_role(workspace_id, ARRAY['member'])
    )
  );

DROP POLICY IF EXISTS project_templates_delete_admin_owner ON public.project_templates;
CREATE POLICY project_templates_delete_admin_owner
  ON public.project_templates
  FOR DELETE
  TO authenticated
  USING (private.has_workspace_role(workspace_id, ARRAY['owner', 'admin']));

-- 3. Saved Personal Views (strictly owner-private) ----------------------------
CREATE TABLE IF NOT EXISTS public.saved_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  filter_params jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(filter_params) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_saved_views_user_workspace
  ON public.saved_views (user_id, workspace_id, created_at DESC);

ALTER TABLE public.saved_views ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.saved_views FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.saved_views TO authenticated;
GRANT INSERT (workspace_id, user_id, name, filter_params) ON public.saved_views TO authenticated;

DROP POLICY IF EXISTS saved_views_select_own ON public.saved_views;
CREATE POLICY saved_views_select_own
  ON public.saved_views
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() AND private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS saved_views_insert_own ON public.saved_views;
CREATE POLICY saved_views_insert_own
  ON public.saved_views
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid() AND private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS saved_views_delete_own ON public.saved_views;
CREATE POLICY saved_views_delete_own
  ON public.saved_views
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());
