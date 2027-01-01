-- TeamBoard Milestone 1 Migration: Extended Project Templates, Task Lists,
-- optional Task Start Date, Project Color/Modules, and atomic idempotent
-- create_project_from_template RPC.
-- Status: LOCAL FILE ONLY — apply via Supabase SQL Editor / CLI after verifying
-- migrations 20261230000001..20261230000008 are already applied.
-- Prerequisites: 000001..000008

-- 1. Task Lists (optional grouping inside a project; existing tasks keep list_id = NULL)
CREATE TABLE IF NOT EXISTS public.task_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  description text CHECK (description IS NULL OR char_length(description) <= 1000),
  position double precision NOT NULL DEFAULT 1000 CHECK (position >= 0 AND position < 1e15),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT task_lists_id_project_workspace_unique UNIQUE (id, project_id, workspace_id),
  CONSTRAINT task_lists_project_workspace_fkey
    FOREIGN KEY (project_id, workspace_id)
    REFERENCES public.projects(id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_task_lists_project_position
  ON public.task_lists (project_id, position);

CREATE INDEX IF NOT EXISTS idx_task_lists_workspace
  ON public.task_lists (workspace_id);

CREATE OR REPLACE FUNCTION private.prevent_task_list_immutable_edits()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id <> OLD.id THEN
    RAISE EXCEPTION 'task_lists.id is immutable';
  END IF;
  IF NEW.workspace_id <> OLD.workspace_id THEN
    RAISE EXCEPTION 'task_lists.workspace_id is immutable';
  END IF;
  IF NEW.project_id <> OLD.project_id THEN
    RAISE EXCEPTION 'task_lists.project_id is immutable';
  END IF;
  IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'task_lists.created_by is immutable';
  END IF;
  IF NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'task_lists.created_at is immutable';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_task_list_immutable_edits() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS task_lists_set_updated_at ON public.task_lists;
CREATE TRIGGER task_lists_set_updated_at
  BEFORE UPDATE ON public.task_lists
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

DROP TRIGGER IF EXISTS task_lists_prevent_immutable_edits ON public.task_lists;
CREATE TRIGGER task_lists_prevent_immutable_edits
  BEFORE UPDATE ON public.task_lists
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_task_list_immutable_edits();

ALTER TABLE public.task_lists ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.task_lists FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.task_lists TO authenticated;
GRANT INSERT (workspace_id, project_id, name, description, position, created_by)
  ON public.task_lists TO authenticated;
GRANT UPDATE (name, description, position)
  ON public.task_lists TO authenticated;

DROP POLICY IF EXISTS task_lists_select_member ON public.task_lists;
CREATE POLICY task_lists_select_member
  ON public.task_lists
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS task_lists_insert_member ON public.task_lists;
CREATE POLICY task_lists_insert_member
  ON public.task_lists
  FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  );

DROP POLICY IF EXISTS task_lists_update_member ON public.task_lists;
CREATE POLICY task_lists_update_member
  ON public.task_lists
  FOR UPDATE
  TO authenticated
  USING (private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member']))
  WITH CHECK (private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member']));

DROP POLICY IF EXISTS task_lists_delete_policy ON public.task_lists;
CREATE POLICY task_lists_delete_policy
  ON public.task_lists
  FOR DELETE
  TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    OR (
      private.has_workspace_role(workspace_id, ARRAY['member'])
      AND created_by = auth.uid()
    )
  );

-- 2. Additive Columns on public.tasks (list_id, start_date) --------------------
ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS list_id uuid,
  ADD COLUMN IF NOT EXISTS start_date date;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tasks_list_same_project_fkey'
  ) THEN
    ALTER TABLE public.tasks
      ADD CONSTRAINT tasks_list_same_project_fkey
        FOREIGN KEY (list_id, project_id, workspace_id)
        REFERENCES public.task_lists(id, project_id, workspace_id)
        ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tasks_start_before_due_check'
  ) THEN
    ALTER TABLE public.tasks
      ADD CONSTRAINT tasks_start_before_due_check
        CHECK (start_date IS NULL OR due_date IS NULL OR start_date <= due_date);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tasks_project_list_position
  ON public.tasks (project_id, list_id, position);

GRANT INSERT (list_id, start_date) ON public.tasks TO authenticated;
GRANT UPDATE (list_id, start_date) ON public.tasks TO authenticated;

-- 3. Additive Columns on public.projects (color, enabled_modules, source_template_id)
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS color text,
  ADD COLUMN IF NOT EXISTS enabled_modules jsonb NOT NULL
    DEFAULT '{"tasks":true,"kanban":true,"calendar":true,"discussions":true}'::jsonb,
  ADD COLUMN IF NOT EXISTS source_template_id uuid
    REFERENCES public.project_templates(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'projects_color_hex_check'
  ) THEN
    ALTER TABLE public.projects
      ADD CONSTRAINT projects_color_hex_check
        CHECK (color IS NULL OR color ~ '^#[0-9a-fA-F]{6}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'projects_enabled_modules_object_check'
  ) THEN
    ALTER TABLE public.projects
      ADD CONSTRAINT projects_enabled_modules_object_check
        CHECK (jsonb_typeof(enabled_modules) = 'object');
  END IF;
END $$;

-- source_template_id is intentionally excluded from authenticated INSERT/UPDATE grants;
-- it is populated solely by the atomic create_project_from_template() RPC.
GRANT INSERT (color, enabled_modules) ON public.projects TO authenticated;
GRANT UPDATE (color, enabled_modules) ON public.projects TO authenticated;

-- 4. Extend public.project_templates (keep existing task_definitions for compatibility)
ALTER TABLE public.project_templates
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'General',
  ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'workspace',
  ADD COLUMN IF NOT EXISTS icon text,
  ADD COLUMN IF NOT EXISTS color text,
  ADD COLUMN IF NOT EXISTS usage_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS template_payload jsonb NOT NULL DEFAULT (
    '{"version":1,"projectDescription":null,"enabledModules":{"tasks":true,"kanban":true,"calendar":true,"discussions":true},"taskLists":[],"tasks":[],"milestones":[],"dependencies":[]}'::jsonb
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'project_templates_category_check'
  ) THEN
    ALTER TABLE public.project_templates
      ADD CONSTRAINT project_templates_category_check
        CHECK (char_length(btrim(category)) BETWEEN 1 AND 60);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'project_templates_visibility_check'
  ) THEN
    ALTER TABLE public.project_templates
      ADD CONSTRAINT project_templates_visibility_check
        CHECK (visibility IN ('private', 'workspace'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'project_templates_icon_check'
  ) THEN
    ALTER TABLE public.project_templates
      ADD CONSTRAINT project_templates_icon_check
        CHECK (icon IS NULL OR char_length(btrim(icon)) BETWEEN 1 AND 40);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'project_templates_color_check'
  ) THEN
    ALTER TABLE public.project_templates
      ADD CONSTRAINT project_templates_color_check
        CHECK (color IS NULL OR color ~ '^#[0-9a-fA-F]{6}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'project_templates_usage_count_check'
  ) THEN
    ALTER TABLE public.project_templates
      ADD CONSTRAINT project_templates_usage_count_check
        CHECK (usage_count >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'project_templates_payload_object_check'
  ) THEN
    ALTER TABLE public.project_templates
      ADD CONSTRAINT project_templates_payload_object_check
        CHECK (jsonb_typeof(template_payload) = 'object');
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_project_templates_workspace_visibility_archived
  ON public.project_templates (workspace_id, visibility, archived_at, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_project_templates_workspace_category
  ON public.project_templates (workspace_id, category);

CREATE OR REPLACE FUNCTION private.prevent_project_template_immutable_edits()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id <> OLD.id THEN
    RAISE EXCEPTION 'project_templates.id is immutable';
  END IF;
  IF NEW.workspace_id <> OLD.workspace_id THEN
    RAISE EXCEPTION 'project_templates.workspace_id is immutable';
  END IF;
  IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'project_templates.created_by is immutable';
  END IF;
  IF NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'project_templates.created_at is immutable';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_project_template_immutable_edits() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS project_templates_prevent_immutable_edits ON public.project_templates;
CREATE TRIGGER project_templates_prevent_immutable_edits
  BEFORE UPDATE ON public.project_templates
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_project_template_immutable_edits();

-- Strict least-privilege grants & private/workspace RLS on project_templates.
-- usage_count is NOT granted for direct UPDATE (incremented strictly by RPC).
REVOKE ALL ON public.project_templates FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.project_templates TO authenticated;
GRANT INSERT (
  workspace_id,
  name,
  description,
  task_definitions,
  category,
  visibility,
  icon,
  color,
  template_payload,
  created_by
) ON public.project_templates TO authenticated;
GRANT UPDATE (
  name,
  description,
  task_definitions,
  category,
  visibility,
  icon,
  color,
  template_payload,
  archived_at
) ON public.project_templates TO authenticated;

DROP POLICY IF EXISTS project_templates_select_member ON public.project_templates;
CREATE POLICY project_templates_select_member
  ON public.project_templates
  FOR SELECT
  TO authenticated
  USING (
    private.is_workspace_member(workspace_id)
    AND (
      visibility = 'workspace'
      OR created_by = auth.uid()
    )
  );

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
    (
      visibility = 'workspace'
      AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    )
    OR (
      created_by = auth.uid()
      AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
    )
  )
  WITH CHECK (
    (
      visibility = 'workspace'
      AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    )
    OR (
      created_by = auth.uid()
      AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
    )
  );

DROP POLICY IF EXISTS project_templates_delete_admin_owner ON public.project_templates;
DROP POLICY IF EXISTS project_templates_delete_policy ON public.project_templates;
CREATE POLICY project_templates_delete_policy
  ON public.project_templates
  FOR DELETE
  TO authenticated
  USING (
    (
      visibility = 'workspace'
      AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    )
    OR (
      created_by = auth.uid()
      AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
    )
  );

-- 5. Idempotency & Lineage Table for Template Runs -----------------------------
CREATE TABLE IF NOT EXISTS public.project_template_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  template_id uuid REFERENCES public.project_templates(id) ON DELETE SET NULL,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  idempotency_key uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_template_runs_unique_key
    UNIQUE (workspace_id, created_by, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_project_template_runs_template
  ON public.project_template_runs (template_id);

CREATE INDEX IF NOT EXISTS idx_project_template_runs_project
  ON public.project_template_runs (project_id);

ALTER TABLE public.project_template_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.project_template_runs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.project_template_runs TO authenticated;
-- Zero INSERT/UPDATE/DELETE grants to authenticated: written solely by RPC.

DROP POLICY IF EXISTS project_template_runs_select_member ON public.project_template_runs;
CREATE POLICY project_template_runs_select_member
  ON public.project_template_runs
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

-- 6. Atomic Idempotent Project Creation From Template RPC ----------------------
CREATE OR REPLACE FUNCTION public.create_project_from_template(
  p_workspace_id uuid,
  p_template_id uuid,
  p_idempotency_key uuid,
  p_project_name text,
  p_project_description text DEFAULT NULL,
  p_project_color text DEFAULT NULL,
  p_enabled_modules jsonb DEFAULT NULL,
  p_task_lists jsonb DEFAULT '[]'::jsonb,
  p_milestones jsonb DEFAULT '[]'::jsonb,
  p_tasks jsonb DEFAULT '[]'::jsonb,
  p_dependencies jsonb DEFAULT '[]'::jsonb
)
RETURNS TABLE (
  project_id uuid,
  already_created boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
  v_existing_project_id uuid;
  v_template record;
  v_name text := btrim(COALESCE(p_project_name, ''));
  v_desc text := NULLIF(btrim(COALESCE(p_project_description, '')), '');
  v_color text := NULLIF(btrim(COALESCE(p_project_color, '')), '');
  v_modules jsonb;
  v_project_id uuid;
  v_list_map jsonb := '{}'::jsonb;
  v_milestone_map jsonb := '{}'::jsonb;
  v_task_map jsonb := '{}'::jsonb;
  v_item jsonb;
  v_new_id uuid;
  v_key text;
  v_parent_key text;
  v_list_id uuid;
  v_milestone_id uuid;
  v_assignee_id uuid;
  v_raw_assignee text;
  v_start_date date;
  v_due_date date;
  v_status text;
  v_priority text;
  v_position double precision;
  v_pred_id uuid;
  v_succ_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_workspace_id IS NULL OR p_template_id IS NULL OR p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Workspace, template, and idempotency key are required'
      USING ERRCODE = '22023';
  END IF;

  SELECT wm.role INTO v_role
  FROM public.workspace_members wm
  WHERE wm.workspace_id = p_workspace_id
    AND wm.user_id = v_uid;

  IF v_role IS NULL OR v_role NOT IN ('owner', 'admin', 'member') THEN
    RAISE EXCEPTION 'Insufficient permissions to create a project in this workspace'
      USING ERRCODE = '42501';
  END IF;

  IF char_length(v_name) < 1 OR char_length(v_name) > 100 THEN
    RAISE EXCEPTION 'Project name must be between 1 and 100 characters'
      USING ERRCODE = '22023';
  END IF;

  IF v_desc IS NOT NULL AND char_length(v_desc) > 2000 THEN
    RAISE EXCEPTION 'Project description must be 2000 characters or fewer'
      USING ERRCODE = '22023';
  END IF;

  IF v_color IS NOT NULL AND v_color !~ '^#[0-9a-fA-F]{6}$' THEN
    RAISE EXCEPTION 'Invalid project color' USING ERRCODE = '22023';
  END IF;

  -- Serialize concurrent double-clicks/retries for the same idempotency key.
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_workspace_id::text || ':' || v_uid::text || ':' || p_idempotency_key::text, 0)
  );

  SELECT ptr.project_id INTO v_existing_project_id
  FROM public.project_template_runs ptr
  WHERE ptr.workspace_id = p_workspace_id
    AND ptr.created_by = v_uid
    AND ptr.idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN QUERY SELECT v_existing_project_id, true;
    RETURN;
  END IF;

  -- Lock & verify template visibility, workspace scoping, and non-archived status.
  SELECT pt.id, pt.workspace_id, pt.visibility, pt.created_by, pt.archived_at
  INTO v_template
  FROM public.project_templates pt
  WHERE pt.id = p_template_id
    AND pt.workspace_id = p_workspace_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Template not found' USING ERRCODE = '42501';
  END IF;

  IF v_template.visibility = 'private' AND v_template.created_by IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Template not found' USING ERRCODE = '42501';
  END IF;

  IF v_template.archived_at IS NOT NULL THEN
    RAISE EXCEPTION 'Archived templates cannot be used to create new projects'
      USING ERRCODE = '22023';
  END IF;

  -- Validate JSON arrays and enforce bounded batch sizes.
  IF jsonb_typeof(COALESCE(p_task_lists, '[]'::jsonb)) <> 'array'
    OR jsonb_typeof(COALESCE(p_milestones, '[]'::jsonb)) <> 'array'
    OR jsonb_typeof(COALESCE(p_tasks, '[]'::jsonb)) <> 'array'
    OR jsonb_typeof(COALESCE(p_dependencies, '[]'::jsonb)) <> 'array' THEN
    RAISE EXCEPTION 'Template structure payloads must be JSON arrays'
      USING ERRCODE = '22023';
  END IF;

  IF jsonb_array_length(COALESCE(p_task_lists, '[]'::jsonb)) > 100
    OR jsonb_array_length(COALESCE(p_milestones, '[]'::jsonb)) > 200
    OR jsonb_array_length(COALESCE(p_tasks, '[]'::jsonb)) > 500
    OR jsonb_array_length(COALESCE(p_dependencies, '[]'::jsonb)) > 500 THEN
    RAISE EXCEPTION 'Template exceeds maximum allowed item count'
      USING ERRCODE = '22023';
  END IF;

  v_modules := CASE
    WHEN p_enabled_modules IS NOT NULL AND jsonb_typeof(p_enabled_modules) = 'object' THEN
      jsonb_build_object(
        'tasks', COALESCE((p_enabled_modules->>'tasks')::boolean, true),
        'kanban', COALESCE((p_enabled_modules->>'kanban')::boolean, true),
        'calendar', COALESCE((p_enabled_modules->>'calendar')::boolean, true),
        'discussions', COALESCE((p_enabled_modules->>'discussions')::boolean, true)
      )
    ELSE
      '{"tasks":true,"kanban":true,"calendar":true,"discussions":true}'::jsonb
  END;

  -- Insert project
  INSERT INTO public.projects (
    workspace_id, name, description, color, enabled_modules, source_template_id, created_by
  )
  VALUES (
    p_workspace_id, v_name, v_desc, v_color, v_modules, p_template_id, v_uid
  )
  RETURNING id INTO v_project_id;

  -- Insert task lists
  FOR v_item IN SELECT value FROM jsonb_array_elements(COALESCE(p_task_lists, '[]'::jsonb))
  LOOP
    v_key := NULLIF(btrim(COALESCE(v_item->>'key', '')), '');
    IF v_key IS NULL THEN CONTINUE; END IF;

    v_position := COALESCE(NULLIF(v_item->>'position', '')::double precision, 1000);
    IF v_position < 0 OR v_position >= 1e15 THEN
      v_position := 1000;
    END IF;

    INSERT INTO public.task_lists (
      workspace_id, project_id, name, description, position, created_by
    )
    VALUES (
      p_workspace_id,
      v_project_id,
      left(btrim(COALESCE(NULLIF(v_item->>'name', ''), 'Task List')), 100),
      NULLIF(left(btrim(COALESCE(v_item->>'description', '')), 1000), ''),
      v_position,
      v_uid
    )
    RETURNING id INTO v_new_id;

    v_list_map := v_list_map || jsonb_build_object(v_key, v_new_id::text);
  END LOOP;

  -- Insert milestones (always start 'open' in a fresh project)
  FOR v_item IN SELECT value FROM jsonb_array_elements(COALESCE(p_milestones, '[]'::jsonb))
  LOOP
    v_key := NULLIF(btrim(COALESCE(v_item->>'key', '')), '');
    IF v_key IS NULL THEN CONTINUE; END IF;

    v_due_date := NULLIF(btrim(COALESCE(v_item->>'dueDate', '')), '')::date;
    IF v_due_date IS NULL THEN
      CONTINUE;
    END IF;

    INSERT INTO public.milestones (
      workspace_id, project_id, title, description, due_date, status, created_by
    )
    VALUES (
      p_workspace_id,
      v_project_id,
      left(btrim(COALESCE(NULLIF(v_item->>'title', ''), 'Milestone')), 120),
      NULLIF(left(btrim(COALESCE(v_item->>'description', '')), 2000), ''),
      v_due_date,
      'open',
      v_uid
    )
    RETURNING id INTO v_new_id;

    v_milestone_map := v_milestone_map || jsonb_build_object(v_key, v_new_id::text);
  END LOOP;

  -- Pass 1: Insert tasks & subtasks (parent_task_id linked in Pass 2)
  FOR v_item IN SELECT value FROM jsonb_array_elements(COALESCE(p_tasks, '[]'::jsonb))
  LOOP
    v_key := NULLIF(btrim(COALESCE(v_item->>'key', '')), '');
    IF v_key IS NULL THEN CONTINUE; END IF;

    v_list_id := private.try_parse_uuid(v_list_map ->> NULLIF(btrim(COALESCE(v_item->>'listKey', '')), ''));
    v_milestone_id := private.try_parse_uuid(v_milestone_map ->> NULLIF(btrim(COALESCE(v_item->>'milestoneKey', '')), ''));

    v_status := COALESCE(NULLIF(v_item->>'status', ''), 'todo');
    IF v_status NOT IN ('todo', 'in_progress', 'done') THEN
      v_status := 'todo';
    END IF;

    v_priority := COALESCE(NULLIF(v_item->>'priority', ''), 'medium');
    IF v_priority NOT IN ('low', 'medium', 'high', 'urgent') THEN
      v_priority := 'medium';
    END IF;

    v_position := COALESCE(NULLIF(v_item->>'position', '')::double precision, 1000);
    IF v_position < 0 OR v_position >= 1e15 THEN
      v_position := 1000;
    END IF;

    v_start_date := NULLIF(btrim(COALESCE(v_item->>'startDate', '')), '')::date;
    v_due_date := NULLIF(btrim(COALESCE(v_item->>'dueDate', '')), '')::date;
    IF v_start_date IS NOT NULL AND v_due_date IS NOT NULL AND v_start_date > v_due_date THEN
      RAISE EXCEPTION 'Task start date cannot be after due date' USING ERRCODE = '22023';
    END IF;

    -- Never assign tasks to non-members of the destination workspace.
    v_assignee_id := NULL;
    v_raw_assignee := NULLIF(btrim(COALESCE(v_item->>'assigneeId', '')), '');
    IF v_raw_assignee IS NOT NULL THEN
      v_assignee_id := private.try_parse_uuid(v_raw_assignee);
      IF v_assignee_id IS NOT NULL AND NOT EXISTS (
        SELECT 1
        FROM public.workspace_members wm
        WHERE wm.workspace_id = p_workspace_id
          AND wm.user_id = v_assignee_id
      ) THEN
        v_assignee_id := NULL;
      END IF;
    END IF;

    INSERT INTO public.tasks (
      workspace_id,
      project_id,
      list_id,
      milestone_id,
      title,
      description,
      status,
      priority,
      position,
      assignee_id,
      start_date,
      due_date,
      created_by
    )
    VALUES (
      p_workspace_id,
      v_project_id,
      v_list_id,
      v_milestone_id,
      left(btrim(COALESCE(NULLIF(v_item->>'title', ''), 'Task')), 200),
      NULLIF(left(btrim(COALESCE(v_item->>'description', '')), 5000), ''),
      v_status,
      v_priority,
      v_position,
      v_assignee_id,
      v_start_date,
      v_due_date,
      v_uid
    )
    RETURNING id INTO v_new_id;

    v_task_map := v_task_map || jsonb_build_object(v_key, v_new_id::text);
  END LOOP;

  -- Pass 2: Link parent_task_id relationships (cycle trigger still enforced)
  FOR v_item IN SELECT value FROM jsonb_array_elements(COALESCE(p_tasks, '[]'::jsonb))
  LOOP
    v_key := NULLIF(btrim(COALESCE(v_item->>'key', '')), '');
    v_parent_key := NULLIF(btrim(COALESCE(v_item->>'parentKey', '')), '');
    IF v_key IS NULL OR v_parent_key IS NULL OR v_key = v_parent_key THEN
      CONTINUE;
    END IF;

    v_succ_id := private.try_parse_uuid(v_task_map ->> v_key);
    v_pred_id := private.try_parse_uuid(v_task_map ->> v_parent_key);
    IF v_succ_id IS NOT NULL AND v_pred_id IS NOT NULL THEN
      UPDATE public.tasks
      SET parent_task_id = v_pred_id
      WHERE id = v_succ_id
        AND project_id = v_project_id
        AND workspace_id = p_workspace_id;
    END IF;
  END LOOP;

  -- Insert finish-to-start dependencies (cycle trigger still enforced)
  FOR v_item IN SELECT value FROM jsonb_array_elements(COALESCE(p_dependencies, '[]'::jsonb))
  LOOP
    v_pred_id := private.try_parse_uuid(v_task_map ->> NULLIF(btrim(COALESCE(v_item->>'predecessorKey', '')), ''));
    v_succ_id := private.try_parse_uuid(v_task_map ->> NULLIF(btrim(COALESCE(v_item->>'successorKey', '')), ''));
    IF v_pred_id IS NULL OR v_succ_id IS NULL OR v_pred_id = v_succ_id THEN
      CONTINUE;
    END IF;

    INSERT INTO public.task_dependencies (
      workspace_id,
      project_id,
      predecessor_task_id,
      successor_task_id,
      dependency_type,
      created_by
    )
    VALUES (
      p_workspace_id,
      v_project_id,
      v_pred_id,
      v_succ_id,
      'finish_to_start',
      v_uid
    )
    ON CONFLICT (predecessor_task_id, successor_task_id) DO NOTHING;
  END LOOP;

  -- Record idempotency run and increment template usage_count atomically.
  INSERT INTO public.project_template_runs (
    workspace_id, template_id, project_id, created_by, idempotency_key
  )
  VALUES (
    p_workspace_id, p_template_id, v_project_id, v_uid, p_idempotency_key
  );

  UPDATE public.project_templates
  SET usage_count = usage_count + 1
  WHERE id = p_template_id;

  RETURN QUERY SELECT v_project_id, false;
END;
$$;

REVOKE ALL ON FUNCTION public.create_project_from_template(
  uuid, uuid, uuid, text, text, text, jsonb, jsonb, jsonb, jsonb, jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_project_from_template(
  uuid, uuid, uuid, text, text, text, jsonb, jsonb, jsonb, jsonb, jsonb
) TO authenticated;
