-- TeamBoard Phase 5 Migration: Workspace/project-scoped tasks, composite FK,
-- assignee-membership trigger, removed-member cleanup trigger, and strict RLS.
-- Status: LOCAL FILE ONLY — NOT executed against any hosted database.
-- Prerequisites: 000001, 000002, 000003, 000004

-- 1. Table -------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  description text CHECK (description IS NULL OR char_length(description) <= 5000),
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  position double precision NOT NULL DEFAULT 1000 CHECK (position >= 0 AND position < 1e15),
  assignee_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  due_date date,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Mathematically prevents a task from referencing a project in another workspace.
  CONSTRAINT tasks_project_workspace_fkey
    FOREIGN KEY (project_id, workspace_id)
    REFERENCES public.projects(id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_tasks_project_status_position
  ON public.tasks (project_id, status, position);

CREATE INDEX IF NOT EXISTS idx_tasks_workspace_status_due
  ON public.tasks (workspace_id, status, due_date);

CREATE INDEX IF NOT EXISTS idx_tasks_workspace_assignee
  ON public.tasks (workspace_id, assignee_id);

CREATE INDEX IF NOT EXISTS idx_tasks_project_priority
  ON public.tasks (project_id, priority);

-- 2. Integrity & Security Triggers -------------------------------------------

CREATE OR REPLACE FUNCTION private.prevent_task_immutable_edits()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id <> OLD.id THEN
    RAISE EXCEPTION 'tasks.id is immutable';
  END IF;
  IF NEW.workspace_id <> OLD.workspace_id THEN
    RAISE EXCEPTION 'tasks.workspace_id is immutable';
  END IF;
  IF NEW.project_id <> OLD.project_id THEN
    RAISE EXCEPTION 'tasks.project_id is immutable';
  END IF;
  IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'tasks.created_by is immutable';
  END IF;
  IF NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'tasks.created_at is immutable';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.validate_task_assignee_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.assignee_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = NEW.workspace_id
      AND wm.user_id = NEW.assignee_id
  ) THEN
    RAISE EXCEPTION 'Task assignee must be a member of the workspace'
      USING ERRCODE = '23503';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.clear_removed_member_assignments()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.tasks
  SET assignee_id = NULL
  WHERE workspace_id = OLD.workspace_id
    AND assignee_id = OLD.user_id;

  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_task_immutable_edits() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.validate_task_assignee_membership() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.clear_removed_member_assignments() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tasks_set_updated_at ON public.tasks;
CREATE TRIGGER tasks_set_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

DROP TRIGGER IF EXISTS tasks_prevent_immutable_edits ON public.tasks;
CREATE TRIGGER tasks_prevent_immutable_edits
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_task_immutable_edits();

DROP TRIGGER IF EXISTS tasks_validate_assignee_membership ON public.tasks;
CREATE TRIGGER tasks_validate_assignee_membership
  BEFORE INSERT OR UPDATE OF assignee_id, workspace_id ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION private.validate_task_assignee_membership();

DROP TRIGGER IF EXISTS workspace_members_clear_task_assignments ON public.workspace_members;
CREATE TRIGGER workspace_members_clear_task_assignments
  AFTER DELETE ON public.workspace_members
  FOR EACH ROW
  EXECUTE FUNCTION private.clear_removed_member_assignments();

-- 3. Row Level Security & Least-Privilege Column Grants ----------------------

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.tasks FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.tasks TO authenticated;
GRANT INSERT (
  workspace_id,
  project_id,
  title,
  description,
  status,
  priority,
  position,
  assignee_id,
  due_date,
  created_by
) ON public.tasks TO authenticated;
GRANT UPDATE (
  title,
  description,
  status,
  priority,
  position,
  assignee_id,
  due_date
) ON public.tasks TO authenticated;
GRANT DELETE ON public.tasks TO authenticated;

DROP POLICY IF EXISTS tasks_select_member ON public.tasks;
CREATE POLICY tasks_select_member
  ON public.tasks
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS tasks_insert_member ON public.tasks;
CREATE POLICY tasks_insert_member
  ON public.tasks
  FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  );

DROP POLICY IF EXISTS tasks_update_member ON public.tasks;
CREATE POLICY tasks_update_member
  ON public.tasks
  FOR UPDATE
  TO authenticated
  USING (private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member']))
  WITH CHECK (private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member']));

DROP POLICY IF EXISTS tasks_delete_policy ON public.tasks;
CREATE POLICY tasks_delete_policy
  ON public.tasks
  FOR DELETE
  TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    OR (
      private.has_workspace_role(workspace_id, ARRAY['member'])
      AND created_by = auth.uid()
    )
  );
