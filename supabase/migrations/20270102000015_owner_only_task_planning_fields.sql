-- Forward-only migration: enforce owner-only updates for task planning fields
-- (assignee_id, priority, due_date, start_date) at the PostgreSQL layer.
-- SECURITY INVOKER ensures `current_user` reflects 'authenticated'/'anon' on direct
-- Data API calls while allowing trusted SECURITY DEFINER RPCs/triggers
-- (e.g., create_project_from_template, clear_removed_member_assignments) to run.
-- Idempotent and safe to re-run; zero schema/data changes.
-- Prerequisites: 000001..000009 (tasks.start_date added in 000009).

CREATE OR REPLACE FUNCTION private.enforce_owner_only_task_planning_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      IF (
        NEW.assignee_id IS NOT NULL
        OR NEW.due_date IS NOT NULL
        OR NEW.start_date IS NOT NULL
        OR NEW.priority IS DISTINCT FROM 'medium'
      )
      AND NOT private.has_workspace_role(NEW.workspace_id, ARRAY['owner']) THEN
        RAISE EXCEPTION 'Only workspace owners can set task assignee, priority, or due date'
          USING ERRCODE = '42501';
      END IF;
    ELSIF TG_OP = 'UPDATE' THEN
      IF (
        NEW.assignee_id IS DISTINCT FROM OLD.assignee_id
        OR NEW.priority IS DISTINCT FROM OLD.priority
        OR NEW.due_date IS DISTINCT FROM OLD.due_date
        OR NEW.start_date IS DISTINCT FROM OLD.start_date
      )
      AND NOT private.has_workspace_role(NEW.workspace_id, ARRAY['owner']) THEN
        RAISE EXCEPTION 'Only workspace owners can change task assignee, priority, or due date'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.enforce_owner_only_task_planning_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tasks_enforce_owner_only_planning_fields ON public.tasks;
CREATE TRIGGER tasks_enforce_owner_only_planning_fields
  BEFORE INSERT OR UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_owner_only_task_planning_fields();
