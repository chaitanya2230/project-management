-- Forward-only fix for PostgreSQL error 42702:
--   column reference "project_id" is ambiguous
-- inside public.create_project_from_template() when linking subtasks (parent_task_id).
-- Cause: RETURNS TABLE (project_id uuid, already_created boolean) exposes an implicit
-- PL/pgSQL variable named `project_id`, conflicting with unqualified `project_id` in
-- `UPDATE public.tasks ... WHERE id = v_succ_id AND project_id = v_project_id`.
-- Fix: Qualify table columns with aliases (`t.project_id`, `pt.usage_count`).
-- Safe & idempotent: zero schema/data changes; run once in Supabase SQL Editor.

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

  -- Lock & verify template is either a global system template or belongs to destination workspace.
  SELECT pt.id, pt.workspace_id, pt.is_system, pt.visibility, pt.created_by, pt.archived_at
  INTO v_template
  FROM public.project_templates pt
  WHERE pt.id = p_template_id
    AND (
      (pt.is_system = true AND pt.workspace_id IS NULL)
      OR (pt.is_system = false AND pt.workspace_id = p_workspace_id)
    )
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Template not found' USING ERRCODE = '42501';
  END IF;

  IF v_template.is_system = false
    AND v_template.visibility = 'private'
    AND v_template.created_by IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'Template not found' USING ERRCODE = '42501';
  END IF;

  IF v_template.archived_at IS NOT NULL THEN
    RAISE EXCEPTION 'Archived templates cannot be used to create new projects'
      USING ERRCODE = '22023';
  END IF;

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

  INSERT INTO public.projects (
    workspace_id, name, description, color, enabled_modules, source_template_id, created_by
  )
  VALUES (
    p_workspace_id, v_name, v_desc, v_color, v_modules, p_template_id, v_uid
  )
  RETURNING id INTO v_project_id;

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
      UPDATE public.tasks AS t
      SET parent_task_id = v_pred_id
      WHERE t.id = v_succ_id
        AND t.project_id = v_project_id
        AND t.workspace_id = p_workspace_id;
    END IF;
  END LOOP;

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

  INSERT INTO public.project_template_runs (
    workspace_id, template_id, project_id, created_by, idempotency_key
  )
  VALUES (
    p_workspace_id, p_template_id, v_project_id, v_uid, p_idempotency_key
  );

  UPDATE public.project_templates AS pt
  SET usage_count = pt.usage_count + 1
  WHERE pt.id = p_template_id;

  RETURN QUERY SELECT v_project_id, false;
END;
$$;

REVOKE ALL ON FUNCTION public.create_project_from_template(
  uuid, uuid, uuid, text, text, text, jsonb, jsonb, jsonb, jsonb, jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_project_from_template(
  uuid, uuid, uuid, text, text, text, jsonb, jsonb, jsonb, jsonb, jsonb
) TO authenticated;
