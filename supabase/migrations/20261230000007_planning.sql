-- TeamBoard Phase 7 Migration: Advanced Project Planning
-- (milestones, task hierarchy/subtasks, finish-to-start dependencies with cycle prevention).
-- Status: LOCAL FILE ONLY — NOT executed against any hosted database.
-- Prerequisites: 000001..000006

-- 1. Milestones ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  description text CHECK (description IS NULL OR char_length(description) <= 2000),
  due_date date NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'completed')),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT milestones_id_project_workspace_unique UNIQUE (id, project_id, workspace_id),
  CONSTRAINT milestones_project_workspace_fkey
    FOREIGN KEY (project_id, workspace_id)
    REFERENCES public.projects(id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_milestones_workspace_due
  ON public.milestones (workspace_id, due_date);

CREATE INDEX IF NOT EXISTS idx_milestones_project_due
  ON public.milestones (project_id, due_date);

DROP TRIGGER IF EXISTS milestones_set_updated_at ON public.milestones;
CREATE TRIGGER milestones_set_updated_at
  BEFORE UPDATE ON public.milestones
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.milestones FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.milestones TO authenticated;
GRANT INSERT (workspace_id, project_id, title, description, due_date, created_by)
  ON public.milestones TO authenticated;
GRANT UPDATE (title, description, due_date, status) ON public.milestones TO authenticated;

DROP POLICY IF EXISTS milestones_select_member ON public.milestones;
CREATE POLICY milestones_select_member
  ON public.milestones
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS milestones_insert_member ON public.milestones;
CREATE POLICY milestones_insert_member
  ON public.milestones
  FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  );

DROP POLICY IF EXISTS milestones_update_member ON public.milestones;
CREATE POLICY milestones_update_member
  ON public.milestones
  FOR UPDATE
  TO authenticated
  USING (private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member']))
  WITH CHECK (private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member']));

DROP POLICY IF EXISTS milestones_delete_admin_owner ON public.milestones;
CREATE POLICY milestones_delete_admin_owner
  ON public.milestones
  FOR DELETE
  TO authenticated
  USING (private.has_workspace_role(workspace_id, ARRAY['owner', 'admin']));

-- 2. Subtasks & Milestone Linkage on public.tasks -----------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tasks_id_project_workspace_unique'
  ) THEN
    ALTER TABLE public.tasks
      ADD CONSTRAINT tasks_id_project_workspace_unique UNIQUE (id, project_id, workspace_id);
  END IF;
END $$;

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS parent_task_id uuid,
  ADD COLUMN IF NOT EXISTS milestone_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tasks_no_self_parent'
  ) THEN
    ALTER TABLE public.tasks
      ADD CONSTRAINT tasks_no_self_parent CHECK (parent_task_id IS NULL OR parent_task_id <> id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tasks_parent_same_project_fkey'
  ) THEN
    ALTER TABLE public.tasks
      ADD CONSTRAINT tasks_parent_same_project_fkey
        FOREIGN KEY (parent_task_id, project_id, workspace_id)
        REFERENCES public.tasks(id, project_id, workspace_id)
        ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tasks_milestone_same_project_fkey'
  ) THEN
    ALTER TABLE public.tasks
      ADD CONSTRAINT tasks_milestone_same_project_fkey
        FOREIGN KEY (milestone_id, project_id, workspace_id)
        REFERENCES public.milestones(id, project_id, workspace_id)
        ON DELETE SET NULL;
  END IF;
END $$;

GRANT INSERT (parent_task_id, milestone_id) ON public.tasks TO authenticated;
GRANT UPDATE (parent_task_id, milestone_id) ON public.tasks TO authenticated;

CREATE OR REPLACE FUNCTION private.prevent_task_parent_cycle()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_has_cycle boolean;
BEGIN
  IF NEW.parent_task_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.parent_task_id = NEW.id THEN
    RAISE EXCEPTION 'A task cannot be its own parent' USING ERRCODE = '23514';
  END IF;

  WITH RECURSIVE ancestors AS (
    SELECT t.id, t.parent_task_id
    FROM public.tasks t
    WHERE t.id = NEW.parent_task_id
    UNION ALL
    SELECT parent.id, parent.parent_task_id
    FROM public.tasks parent
    INNER JOIN ancestors a ON parent.id = a.parent_task_id
    WHERE a.parent_task_id IS NOT NULL
  )
  SELECT EXISTS (SELECT 1 FROM ancestors WHERE id = NEW.id) INTO v_has_cycle;

  IF v_has_cycle THEN
    RAISE EXCEPTION 'Circular parent-child task relationship is not allowed'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_task_parent_cycle() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tasks_prevent_parent_cycle ON public.tasks;
CREATE TRIGGER tasks_prevent_parent_cycle
  BEFORE INSERT OR UPDATE OF parent_task_id ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_task_parent_cycle();

-- 3. Finish-to-Start Task Dependencies (cycle & cross-project safe) -----------
CREATE TABLE IF NOT EXISTS public.task_dependencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL,
  predecessor_task_id uuid NOT NULL,
  successor_task_id uuid NOT NULL,
  dependency_type text NOT NULL DEFAULT 'finish_to_start'
    CHECK (dependency_type = 'finish_to_start'),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT task_dependencies_no_self CHECK (predecessor_task_id <> successor_task_id),
  CONSTRAINT task_dependencies_unique_pair UNIQUE (predecessor_task_id, successor_task_id),
  CONSTRAINT task_dependencies_predecessor_fkey
    FOREIGN KEY (predecessor_task_id, project_id, workspace_id)
    REFERENCES public.tasks(id, project_id, workspace_id)
    ON DELETE CASCADE,
  CONSTRAINT task_dependencies_successor_fkey
    FOREIGN KEY (successor_task_id, project_id, workspace_id)
    REFERENCES public.tasks(id, project_id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_task_dependencies_project
  ON public.task_dependencies (project_id);

CREATE INDEX IF NOT EXISTS idx_task_dependencies_successor
  ON public.task_dependencies (successor_task_id);

CREATE OR REPLACE FUNCTION private.prevent_task_dependency_cycle()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_has_cycle boolean;
BEGIN
  IF NEW.predecessor_task_id = NEW.successor_task_id THEN
    RAISE EXCEPTION 'A task cannot depend on itself' USING ERRCODE = '23514';
  END IF;

  -- Check if predecessor is already reachable downstream from successor.
  WITH RECURSIVE downstream AS (
    SELECT td.successor_task_id AS task_id
    FROM public.task_dependencies td
    WHERE td.project_id = NEW.project_id
      AND td.predecessor_task_id = NEW.successor_task_id
    UNION
    SELECT td.successor_task_id
    FROM public.task_dependencies td
    INNER JOIN downstream d ON td.predecessor_task_id = d.task_id
    WHERE td.project_id = NEW.project_id
  )
  SELECT EXISTS (
    SELECT 1 FROM downstream WHERE task_id = NEW.predecessor_task_id
  ) INTO v_has_cycle;

  IF v_has_cycle THEN
    RAISE EXCEPTION 'Circular task dependency is not allowed' USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_task_dependency_cycle() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS task_dependencies_prevent_cycle ON public.task_dependencies;
CREATE TRIGGER task_dependencies_prevent_cycle
  BEFORE INSERT OR UPDATE OF predecessor_task_id, successor_task_id ON public.task_dependencies
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_task_dependency_cycle();

ALTER TABLE public.task_dependencies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.task_dependencies FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.task_dependencies TO authenticated;
GRANT INSERT (workspace_id, project_id, predecessor_task_id, successor_task_id, dependency_type, created_by)
  ON public.task_dependencies TO authenticated;

DROP POLICY IF EXISTS task_dependencies_select_member ON public.task_dependencies;
CREATE POLICY task_dependencies_select_member
  ON public.task_dependencies
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS task_dependencies_insert_member ON public.task_dependencies;
CREATE POLICY task_dependencies_insert_member
  ON public.task_dependencies
  FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  );

DROP POLICY IF EXISTS task_dependencies_delete_member ON public.task_dependencies;
CREATE POLICY task_dependencies_delete_member
  ON public.task_dependencies
  FOR DELETE
  TO authenticated
  USING (private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member']));
