-- TeamBoard Milestone 3 Migration: Project Calendar Events
-- (independent calendar_events table, calendar_event_participants with workspace validation
-- and removal cleanup, plus optional profiles.timezone preference).
-- Status: LOCAL FILE ONLY — apply via Supabase SQL Editor / CLI after verifying
-- migrations 20261230000001..20261231000010 are already applied.
-- Prerequisites: 000001..000010

-- 1. Optional timezone preference on public.profiles ---------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'UTC';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_timezone_length_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_timezone_length_check
        CHECK (char_length(btrim(timezone)) BETWEEN 1 AND 64);
  END IF;
END $$;

GRANT UPDATE (timezone) ON public.profiles TO authenticated;

-- 2. Independent Calendar Events (never fake tasks) ----------------------------
CREATE TABLE IF NOT EXISTS public.calendar_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 150),
  description text CHECK (description IS NULL OR char_length(description) <= 3000),
  is_all_day boolean NOT NULL DEFAULT true,
  start_date date NOT NULL,
  end_date date NOT NULL,
  start_at timestamptz,
  end_at timestamptz,
  event_timezone text NOT NULL DEFAULT 'UTC' CHECK (char_length(btrim(event_timezone)) BETWEEN 1 AND 64),
  location text CHECK (location IS NULL OR char_length(location) <= 200),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT calendar_events_id_workspace_unique UNIQUE (id, workspace_id),
  CONSTRAINT calendar_events_project_workspace_fkey
    FOREIGN KEY (project_id, workspace_id)
    REFERENCES public.projects(id, workspace_id)
    ON DELETE CASCADE,
  CONSTRAINT calendar_events_date_range_check CHECK (start_date <= end_date),
  CONSTRAINT calendar_events_timed_bounds_check CHECK (
    (is_all_day = true AND start_at IS NULL AND end_at IS NULL)
    OR (is_all_day = false AND start_at IS NOT NULL AND end_at IS NOT NULL AND start_at < end_at)
  )
);

CREATE INDEX IF NOT EXISTS idx_calendar_events_project_dates
  ON public.calendar_events (project_id, start_date, end_date);

CREATE INDEX IF NOT EXISTS idx_calendar_events_workspace_dates
  ON public.calendar_events (workspace_id, start_date, end_date);

CREATE OR REPLACE FUNCTION private.prevent_calendar_event_immutable_edits()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id <> OLD.id
    OR NEW.workspace_id <> OLD.workspace_id
    OR NEW.project_id <> OLD.project_id
    OR NEW.created_by IS DISTINCT FROM OLD.created_by
    OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'calendar_events metadata is immutable';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_calendar_event_immutable_edits() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS calendar_events_set_updated_at ON public.calendar_events;
CREATE TRIGGER calendar_events_set_updated_at
  BEFORE UPDATE ON public.calendar_events
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

DROP TRIGGER IF EXISTS calendar_events_prevent_immutable_edits ON public.calendar_events;
CREATE TRIGGER calendar_events_prevent_immutable_edits
  BEFORE UPDATE ON public.calendar_events
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_calendar_event_immutable_edits();

ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.calendar_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.calendar_events TO authenticated;
GRANT INSERT (
  workspace_id,
  project_id,
  title,
  description,
  is_all_day,
  start_date,
  end_date,
  start_at,
  end_at,
  event_timezone,
  location,
  created_by
) ON public.calendar_events TO authenticated;
GRANT UPDATE (
  title,
  description,
  is_all_day,
  start_date,
  end_date,
  start_at,
  end_at,
  event_timezone,
  location
) ON public.calendar_events TO authenticated;

DROP POLICY IF EXISTS calendar_events_select_member ON public.calendar_events;
CREATE POLICY calendar_events_select_member
  ON public.calendar_events
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS calendar_events_insert_member ON public.calendar_events;
CREATE POLICY calendar_events_insert_member
  ON public.calendar_events
  FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  );

DROP POLICY IF EXISTS calendar_events_update_policy ON public.calendar_events;
CREATE POLICY calendar_events_update_policy
  ON public.calendar_events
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

DROP POLICY IF EXISTS calendar_events_delete_policy ON public.calendar_events;
CREATE POLICY calendar_events_delete_policy
  ON public.calendar_events
  FOR DELETE
  TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    OR (
      created_by = auth.uid()
      AND private.has_workspace_role(workspace_id, ARRAY['member'])
    )
  );

-- 3. Event Participants (workspace-validated + removal cleanup) ----------------
CREATE TABLE IF NOT EXISTS public.calendar_event_participants (
  event_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, user_id),
  CONSTRAINT calendar_event_participants_event_workspace_fkey
    FOREIGN KEY (event_id, workspace_id)
    REFERENCES public.calendar_events(id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_calendar_event_participants_user
  ON public.calendar_event_participants (user_id, workspace_id);

CREATE OR REPLACE FUNCTION private.validate_calendar_participant_workspace()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = NEW.workspace_id
      AND wm.user_id = NEW.user_id
  ) THEN
    RAISE EXCEPTION 'Event participant must be a member of the workspace'
      USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.clear_removed_member_event_participants()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.calendar_event_participants
  WHERE workspace_id = OLD.workspace_id
    AND user_id = OLD.user_id;
  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION private.can_manage_calendar_event(p_event_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.calendar_events e
    WHERE e.id = p_event_id
      AND (
        private.has_workspace_role(e.workspace_id, ARRAY['owner', 'admin'])
        OR (
          e.created_by = auth.uid()
          AND private.has_workspace_role(e.workspace_id, ARRAY['member'])
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION private.validate_calendar_participant_workspace() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.clear_removed_member_event_participants() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.can_manage_calendar_event(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_manage_calendar_event(uuid) TO authenticated;

DROP TRIGGER IF EXISTS calendar_event_participants_validate_ws ON public.calendar_event_participants;
CREATE TRIGGER calendar_event_participants_validate_ws
  BEFORE INSERT ON public.calendar_event_participants
  FOR EACH ROW
  EXECUTE FUNCTION private.validate_calendar_participant_workspace();

DROP TRIGGER IF EXISTS workspace_members_clear_event_participants ON public.workspace_members;
CREATE TRIGGER workspace_members_clear_event_participants
  AFTER DELETE ON public.workspace_members
  FOR EACH ROW
  EXECUTE FUNCTION private.clear_removed_member_event_participants();

ALTER TABLE public.calendar_event_participants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.calendar_event_participants FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.calendar_event_participants TO authenticated;
GRANT INSERT (event_id, workspace_id, user_id)
  ON public.calendar_event_participants TO authenticated;

DROP POLICY IF EXISTS calendar_event_participants_select_member ON public.calendar_event_participants;
CREATE POLICY calendar_event_participants_select_member
  ON public.calendar_event_participants
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS calendar_event_participants_insert_manage ON public.calendar_event_participants;
CREATE POLICY calendar_event_participants_insert_manage
  ON public.calendar_event_participants
  FOR INSERT
  TO authenticated
  WITH CHECK (private.can_manage_calendar_event(event_id));

DROP POLICY IF EXISTS calendar_event_participants_delete_manage ON public.calendar_event_participants;
CREATE POLICY calendar_event_participants_delete_manage
  ON public.calendar_event_participants
  FOR DELETE
  TO authenticated
  USING (
    private.can_manage_calendar_event(event_id)
    OR user_id = auth.uid()
  );
