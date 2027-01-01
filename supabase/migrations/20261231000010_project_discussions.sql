-- TeamBoard Milestone 2 Migration: Project Discussions Module
-- (discussion_lists, discussions, discussion_members for private ACL,
-- discussion_replies, discussion_reads, privacy-safe activity/notification triggers,
-- and authorized mention-notification RPC).
-- Status: LOCAL FILE ONLY — apply via Supabase SQL Editor / CLI after verifying
-- migrations 20261230000001..20261231000009 are already applied.
-- Prerequisites: 000001..000009

-- 1. Discussion Lists (project-scoped categories with archival) ----------------
CREATE TABLE IF NOT EXISTS public.discussion_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  description text CHECK (description IS NULL OR char_length(description) <= 500),
  position double precision NOT NULL DEFAULT 1000 CHECK (position >= 0 AND position < 1e15),
  archived_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT discussion_lists_id_project_workspace_unique UNIQUE (id, project_id, workspace_id),
  CONSTRAINT discussion_lists_project_workspace_fkey
    FOREIGN KEY (project_id, workspace_id)
    REFERENCES public.projects(id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_discussion_lists_project_pos
  ON public.discussion_lists (project_id, archived_at, position);

CREATE OR REPLACE FUNCTION private.prevent_discussion_list_immutable_edits()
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
    RAISE EXCEPTION 'discussion_lists metadata is immutable';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_discussion_list_immutable_edits() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS discussion_lists_set_updated_at ON public.discussion_lists;
CREATE TRIGGER discussion_lists_set_updated_at
  BEFORE UPDATE ON public.discussion_lists
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

DROP TRIGGER IF EXISTS discussion_lists_prevent_immutable_edits ON public.discussion_lists;
CREATE TRIGGER discussion_lists_prevent_immutable_edits
  BEFORE UPDATE ON public.discussion_lists
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_discussion_list_immutable_edits();

ALTER TABLE public.discussion_lists ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.discussion_lists FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.discussion_lists TO authenticated;
GRANT INSERT (workspace_id, project_id, name, description, position, created_by)
  ON public.discussion_lists TO authenticated;
GRANT UPDATE (name, description, position, archived_at)
  ON public.discussion_lists TO authenticated;

DROP POLICY IF EXISTS discussion_lists_select_member ON public.discussion_lists;
CREATE POLICY discussion_lists_select_member
  ON public.discussion_lists
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS discussion_lists_insert_member ON public.discussion_lists;
CREATE POLICY discussion_lists_insert_member
  ON public.discussion_lists
  FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  );

DROP POLICY IF EXISTS discussion_lists_update_member ON public.discussion_lists;
CREATE POLICY discussion_lists_update_member
  ON public.discussion_lists
  FOR UPDATE
  TO authenticated
  USING (private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member']))
  WITH CHECK (private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member']));

DROP POLICY IF EXISTS discussion_lists_delete_policy ON public.discussion_lists;
CREATE POLICY discussion_lists_delete_policy
  ON public.discussion_lists
  FOR DELETE
  TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    OR (
      created_by = auth.uid()
      AND private.has_workspace_role(workspace_id, ARRAY['member'])
    )
  );

-- 2. Discussions (strictly separate from task_comments) ------------------------
CREATE TABLE IF NOT EXISTS public.discussions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL,
  list_id uuid,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 10000),
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_pinned boolean NOT NULL DEFAULT false,
  is_private boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  reply_count integer NOT NULL DEFAULT 0 CHECK (reply_count >= 0),
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT discussions_id_workspace_unique UNIQUE (id, workspace_id),
  CONSTRAINT discussions_id_project_workspace_unique UNIQUE (id, project_id, workspace_id),
  CONSTRAINT discussions_project_workspace_fkey
    FOREIGN KEY (project_id, workspace_id)
    REFERENCES public.projects(id, workspace_id)
    ON DELETE CASCADE,
  CONSTRAINT discussions_list_same_project_fkey
    FOREIGN KEY (list_id, project_id, workspace_id)
    REFERENCES public.discussion_lists(id, project_id, workspace_id)
    ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_discussions_project_pinned_activity
  ON public.discussions (project_id, is_pinned DESC, last_activity_at DESC);

CREATE INDEX IF NOT EXISTS idx_discussions_project_list
  ON public.discussions (project_id, list_id);

CREATE INDEX IF NOT EXISTS idx_discussions_workspace_private
  ON public.discussions (workspace_id, is_private);

CREATE OR REPLACE FUNCTION private.prevent_discussion_immutable_edits()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id <> OLD.id
    OR NEW.workspace_id <> OLD.workspace_id
    OR NEW.project_id <> OLD.project_id
    OR NEW.author_id IS DISTINCT FROM OLD.author_id
    OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'discussions metadata is immutable';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_discussion_immutable_edits() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS discussions_set_updated_at ON public.discussions;
CREATE TRIGGER discussions_set_updated_at
  BEFORE UPDATE ON public.discussions
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

DROP TRIGGER IF EXISTS discussions_prevent_immutable_edits ON public.discussions;
CREATE TRIGGER discussions_prevent_immutable_edits
  BEFORE UPDATE ON public.discussions
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_discussion_immutable_edits();

-- 3. Private Discussion ACL Members --------------------------------------------
CREATE TABLE IF NOT EXISTS public.discussion_members (
  discussion_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  added_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (discussion_id, user_id),
  CONSTRAINT discussion_members_discussion_workspace_fkey
    FOREIGN KEY (discussion_id, workspace_id)
    REFERENCES public.discussions(id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_discussion_members_user
  ON public.discussion_members (user_id, workspace_id);

CREATE OR REPLACE FUNCTION private.validate_discussion_member_workspace()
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
    RAISE EXCEPTION 'Discussion participant must be a member of the workspace'
      USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.clear_removed_member_discussion_access()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.discussion_members
  WHERE workspace_id = OLD.workspace_id
    AND user_id = OLD.user_id;

  DELETE FROM public.discussion_reads
  WHERE workspace_id = OLD.workspace_id
    AND user_id = OLD.user_id;

  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION private.validate_discussion_member_workspace() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.clear_removed_member_discussion_access() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS discussion_members_validate_workspace ON public.discussion_members;
CREATE TRIGGER discussion_members_validate_workspace
  BEFORE INSERT ON public.discussion_members
  FOR EACH ROW
  EXECUTE FUNCTION private.validate_discussion_member_workspace();

-- 4. Anti-Recursion Private RLS Helper Functions -------------------------------
CREATE OR REPLACE FUNCTION private.is_discussion_member(p_discussion_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.discussion_members dm
    WHERE dm.discussion_id = p_discussion_id
      AND dm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION private.is_discussion_author(p_discussion_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.discussions d
    WHERE d.id = p_discussion_id
      AND d.author_id = auth.uid()
      AND private.is_workspace_member(d.workspace_id)
  );
$$;

CREATE OR REPLACE FUNCTION private.is_discussion_private(p_discussion_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (SELECT d.is_private FROM public.discussions d WHERE d.id = p_discussion_id),
    true
  );
$$;

CREATE OR REPLACE FUNCTION private.can_view_discussion(p_discussion_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.discussions d
    WHERE d.id = p_discussion_id
      AND private.is_workspace_member(d.workspace_id)
      AND (
        d.is_private = false
        OR d.author_id = auth.uid()
        OR EXISTS (
          SELECT 1
          FROM public.discussion_members dm
          WHERE dm.discussion_id = d.id
            AND dm.user_id = auth.uid()
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION private.is_discussion_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_discussion_author(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_discussion_private(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_view_discussion(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.is_discussion_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_discussion_author(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_discussion_private(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_view_discussion(uuid) TO authenticated;

-- Discussions RLS & least-privilege grants (reply_count / last_activity_at trigger-managed)
ALTER TABLE public.discussions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.discussions FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.discussions TO authenticated;
GRANT INSERT (
  workspace_id,
  project_id,
  list_id,
  title,
  body,
  author_id,
  is_pinned,
  is_private
) ON public.discussions TO authenticated;
GRANT UPDATE (
  list_id,
  title,
  body,
  is_pinned,
  is_private,
  archived_at
) ON public.discussions TO authenticated;

DROP POLICY IF EXISTS discussions_select_authorized ON public.discussions;
CREATE POLICY discussions_select_authorized
  ON public.discussions
  FOR SELECT
  TO authenticated
  USING (
    private.is_workspace_member(workspace_id)
    AND (
      is_private = false
      OR author_id = auth.uid()
      OR private.is_discussion_member(id)
    )
  );

DROP POLICY IF EXISTS discussions_insert_member ON public.discussions;
CREATE POLICY discussions_insert_member
  ON public.discussions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  );

DROP POLICY IF EXISTS discussions_update_policy ON public.discussions;
CREATE POLICY discussions_update_policy
  ON public.discussions
  FOR UPDATE
  TO authenticated
  USING (
    (
      is_private = false
      AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    )
    OR (
      author_id = auth.uid()
      AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
    )
  )
  WITH CHECK (
    (
      is_private = false
      AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    )
    OR (
      author_id = auth.uid()
      AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
    )
  );

DROP POLICY IF EXISTS discussions_delete_policy ON public.discussions;
CREATE POLICY discussions_delete_policy
  ON public.discussions
  FOR DELETE
  TO authenticated
  USING (
    (
      is_private = false
      AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    )
    OR (
      author_id = auth.uid()
      AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
    )
  );

-- Discussion Members RLS
ALTER TABLE public.discussion_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.discussion_members FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.discussion_members TO authenticated;
GRANT INSERT (discussion_id, workspace_id, user_id, added_by)
  ON public.discussion_members TO authenticated;

DROP POLICY IF EXISTS discussion_members_select_authorized ON public.discussion_members;
CREATE POLICY discussion_members_select_authorized
  ON public.discussion_members
  FOR SELECT
  TO authenticated
  USING (private.can_view_discussion(discussion_id));

DROP POLICY IF EXISTS discussion_members_insert_author ON public.discussion_members;
CREATE POLICY discussion_members_insert_author
  ON public.discussion_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    added_by = auth.uid()
    AND private.is_discussion_author(discussion_id)
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  );

DROP POLICY IF EXISTS discussion_members_delete_author ON public.discussion_members;
CREATE POLICY discussion_members_delete_author
  ON public.discussion_members
  FOR DELETE
  TO authenticated
  USING (
    private.is_discussion_author(discussion_id)
    OR user_id = auth.uid()
  );

-- 5. Discussion Replies --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.discussion_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL,
  discussion_id uuid NOT NULL,
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 8000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT discussion_replies_discussion_fkey
    FOREIGN KEY (discussion_id, project_id, workspace_id)
    REFERENCES public.discussions(id, project_id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_discussion_replies_discussion_created
  ON public.discussion_replies (discussion_id, created_at ASC);

CREATE OR REPLACE FUNCTION private.prevent_discussion_reply_immutable_edits()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id <> OLD.id
    OR NEW.workspace_id <> OLD.workspace_id
    OR NEW.project_id <> OLD.project_id
    OR NEW.discussion_id <> OLD.discussion_id
    OR NEW.author_id IS DISTINCT FROM OLD.author_id
    OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'discussion_replies metadata is immutable';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_discussion_reply_immutable_edits() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS discussion_replies_set_updated_at ON public.discussion_replies;
CREATE TRIGGER discussion_replies_set_updated_at
  BEFORE UPDATE ON public.discussion_replies
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

DROP TRIGGER IF EXISTS discussion_replies_prevent_immutable_edits ON public.discussion_replies;
CREATE TRIGGER discussion_replies_prevent_immutable_edits
  BEFORE UPDATE ON public.discussion_replies
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_discussion_reply_immutable_edits();

ALTER TABLE public.discussion_replies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.discussion_replies FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.discussion_replies TO authenticated;
GRANT INSERT (workspace_id, project_id, discussion_id, author_id, body)
  ON public.discussion_replies TO authenticated;
GRANT UPDATE (body) ON public.discussion_replies TO authenticated;

DROP POLICY IF EXISTS discussion_replies_select_authorized ON public.discussion_replies;
CREATE POLICY discussion_replies_select_authorized
  ON public.discussion_replies
  FOR SELECT
  TO authenticated
  USING (private.can_view_discussion(discussion_id));

DROP POLICY IF EXISTS discussion_replies_insert_authorized ON public.discussion_replies;
CREATE POLICY discussion_replies_insert_authorized
  ON public.discussion_replies
  FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
    AND private.can_view_discussion(discussion_id)
  );

DROP POLICY IF EXISTS discussion_replies_update_author ON public.discussion_replies;
CREATE POLICY discussion_replies_update_author
  ON public.discussion_replies
  FOR UPDATE
  TO authenticated
  USING (
    author_id = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
    AND private.can_view_discussion(discussion_id)
  )
  WITH CHECK (
    author_id = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
    AND private.can_view_discussion(discussion_id)
  );

DROP POLICY IF EXISTS discussion_replies_delete_policy ON public.discussion_replies;
CREATE POLICY discussion_replies_delete_policy
  ON public.discussion_replies
  FOR DELETE
  TO authenticated
  USING (
    private.can_view_discussion(discussion_id)
    AND (
      (
        author_id = auth.uid()
        AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
      )
      OR (
        NOT private.is_discussion_private(discussion_id)
        AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
      )
    )
  );

-- 6. Discussion Read State (Unread Indicators) ---------------------------------
CREATE TABLE IF NOT EXISTS public.discussion_reads (
  discussion_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (discussion_id, user_id),
  CONSTRAINT discussion_reads_discussion_workspace_fkey
    FOREIGN KEY (discussion_id, workspace_id)
    REFERENCES public.discussions(id, workspace_id)
    ON DELETE CASCADE
);

ALTER TABLE public.discussion_reads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.discussion_reads FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.discussion_reads TO authenticated;
GRANT INSERT (discussion_id, workspace_id, user_id, last_read_at)
  ON public.discussion_reads TO authenticated;
GRANT UPDATE (last_read_at) ON public.discussion_reads TO authenticated;

DROP POLICY IF EXISTS discussion_reads_own_all ON public.discussion_reads;
CREATE POLICY discussion_reads_own_select
  ON public.discussion_reads
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() AND private.can_view_discussion(discussion_id));

DROP POLICY IF EXISTS discussion_reads_own_insert ON public.discussion_reads;
CREATE POLICY discussion_reads_own_insert
  ON public.discussion_reads
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid() AND private.can_view_discussion(discussion_id));

DROP POLICY IF EXISTS discussion_reads_own_update ON public.discussion_reads;
CREATE POLICY discussion_reads_own_update
  ON public.discussion_reads
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() AND private.can_view_discussion(discussion_id))
  WITH CHECK (user_id = auth.uid() AND private.can_view_discussion(discussion_id));

DROP POLICY IF EXISTS discussion_reads_own_delete ON public.discussion_reads;
CREATE POLICY discussion_reads_own_delete
  ON public.discussion_reads
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Attach member-removal cleanup trigger now that discussion_reads exists
DROP TRIGGER IF EXISTS workspace_members_clear_discussion_access ON public.workspace_members;
CREATE TRIGGER workspace_members_clear_discussion_access
  AFTER DELETE ON public.workspace_members
  FOR EACH ROW
  EXECUTE FUNCTION private.clear_removed_member_discussion_access();

-- 7. Extend Existing activity_events & notifications CHECK Constraints ---------
ALTER TABLE public.activity_events
  DROP CONSTRAINT IF EXISTS activity_events_entity_type_check;
ALTER TABLE public.activity_events
  ADD CONSTRAINT activity_events_entity_type_check CHECK (
    entity_type IN (
      'project',
      'task',
      'comment',
      'attachment',
      'member',
      'invite',
      'discussion',
      'discussion_reply'
    )
  );

ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_type_check CHECK (
    type IN (
      'task_assigned',
      'task_comment',
      'project_created',
      'discussion_created',
      'discussion_reply',
      'discussion_mention'
    )
  );

-- 8. Privacy-Safe Activity & Reply-Counter Triggers ----------------------------
-- Private discussion titles/bodies are NEVER written to workspace-wide activity_events.
CREATE OR REPLACE FUNCTION private.log_discussion_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.is_private = false THEN
    INSERT INTO public.activity_events (
      workspace_id, project_id, actor_id, entity_type, entity_id, action, metadata
    ) VALUES (
      NEW.workspace_id,
      NEW.project_id,
      NEW.author_id,
      'discussion',
      NEW.id,
      'discussion.created',
      jsonb_build_object('title', left(NEW.title, 100))
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.handle_discussion_reply_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_disc record;
BEGIN
  UPDATE public.discussions
  SET reply_count = reply_count + 1,
      last_activity_at = now()
  WHERE id = NEW.discussion_id
    AND workspace_id = NEW.workspace_id
  RETURNING id, project_id, title, author_id, is_private INTO v_disc;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  IF v_disc.is_private = false THEN
    INSERT INTO public.activity_events (
      workspace_id, project_id, actor_id, entity_type, entity_id, action, metadata
    ) VALUES (
      NEW.workspace_id,
      v_disc.project_id,
      NEW.author_id,
      'discussion_reply',
      NEW.id,
      'discussion.replied',
      jsonb_build_object('title', left(v_disc.title, 100))
    );
  END IF;

  -- Notify discussion author if another authorized user replied.
  IF v_disc.author_id IS NOT NULL AND v_disc.author_id IS DISTINCT FROM NEW.author_id THEN
    INSERT INTO public.notifications (workspace_id, user_id, type, title, link_path)
    VALUES (
      NEW.workspace_id,
      v_disc.author_id,
      'discussion_reply',
      left('New reply in: ' || v_disc.title, 160),
      '/workspaces/' || NEW.workspace_id::text || '/projects/' || v_disc.project_id::text || '/discussions/' || v_disc.id::text
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.handle_discussion_reply_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.discussions
  SET reply_count = GREATEST(0, reply_count - 1)
  WHERE id = OLD.discussion_id
    AND workspace_id = OLD.workspace_id;
  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION private.log_discussion_activity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.handle_discussion_reply_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.handle_discussion_reply_delete() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS discussions_log_activity ON public.discussions;
CREATE TRIGGER discussions_log_activity
  AFTER INSERT ON public.discussions
  FOR EACH ROW
  EXECUTE FUNCTION private.log_discussion_activity();

DROP TRIGGER IF EXISTS discussion_replies_after_insert ON public.discussion_replies;
CREATE TRIGGER discussion_replies_after_insert
  AFTER INSERT ON public.discussion_replies
  FOR EACH ROW
  EXECUTE FUNCTION private.handle_discussion_reply_insert();

DROP TRIGGER IF EXISTS discussion_replies_after_delete ON public.discussion_replies;
CREATE TRIGGER discussion_replies_after_delete
  AFTER DELETE ON public.discussion_replies
  FOR EACH ROW
  EXECUTE FUNCTION private.handle_discussion_reply_delete();

-- 9. Authorized Mention Notification RPC (respects private discussion ACL) -----
CREATE OR REPLACE FUNCTION public.notify_discussion_mentions(
  p_discussion_id uuid,
  p_mentioned_user_ids uuid[]
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_disc record;
  v_target uuid;
  v_count integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_discussion_id IS NULL OR p_mentioned_user_ids IS NULL THEN
    RETURN 0;
  END IF;

  SELECT d.id, d.workspace_id, d.project_id, d.title, d.author_id, d.is_private
  INTO v_disc
  FROM public.discussions d
  WHERE d.id = p_discussion_id;

  IF NOT FOUND THEN
    RETURN 0;
  END IF;

  IF NOT private.has_workspace_role(v_disc.workspace_id, ARRAY['owner', 'admin', 'member']) THEN
    RAISE EXCEPTION 'Insufficient permissions' USING ERRCODE = '42501';
  END IF;

  IF NOT private.can_view_discussion(v_disc.id) THEN
    RAISE EXCEPTION 'Discussion not found' USING ERRCODE = '42501';
  END IF;

  FOR v_target IN SELECT DISTINCT unnest(p_mentioned_user_ids) LIMIT 20
  LOOP
    IF v_target IS NULL OR v_target = v_uid THEN
      CONTINUE;
    END IF;

    -- Recipient must be a member of the workspace.
    IF NOT EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = v_disc.workspace_id
        AND wm.user_id = v_target
    ) THEN
      CONTINUE;
    END IF;

    -- For private discussions, recipient must be the author or explicitly in discussion_members.
    IF v_disc.is_private = true
      AND v_target IS DISTINCT FROM v_disc.author_id
      AND NOT EXISTS (
        SELECT 1 FROM public.discussion_members dm
        WHERE dm.discussion_id = v_disc.id
          AND dm.user_id = v_target
      ) THEN
      CONTINUE;
    END IF;

    INSERT INTO public.notifications (workspace_id, user_id, type, title, link_path)
    VALUES (
      v_disc.workspace_id,
      v_target,
      'discussion_mention',
      left('Mentioned in: ' || v_disc.title, 160),
      '/workspaces/' || v_disc.workspace_id::text || '/projects/' || v_disc.project_id::text || '/discussions/' || v_disc.id::text
    );
    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_discussion_mentions(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.notify_discussion_mentions(uuid, uuid[]) TO authenticated;
