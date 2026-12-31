-- TeamBoard Phase 6 Migration: Collaboration module
-- (task_comments, activity_events, notifications, task_attachments, private storage bucket,
-- and trusted SECURITY DEFINER activity/notification triggers).
-- Status: LOCAL FILE ONLY — NOT executed against any hosted database.
-- Prerequisites: 000001, 000002, 000003, 000004, 000005

-- 1. Enable composite FKs pointing at public.tasks ----------------------------
ALTER TABLE public.tasks
  ADD CONSTRAINT tasks_id_workspace_unique UNIQUE (id, workspace_id);

-- 2. Task Comments ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.task_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  task_id uuid NOT NULL,
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT task_comments_task_workspace_fkey
    FOREIGN KEY (task_id, workspace_id)
    REFERENCES public.tasks(id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_task_comments_task_created
  ON public.task_comments (task_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_task_comments_workspace_created
  ON public.task_comments (workspace_id, created_at DESC);

CREATE OR REPLACE FUNCTION private.prevent_comment_immutable_edits()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id <> OLD.id
    OR NEW.workspace_id <> OLD.workspace_id
    OR NEW.task_id <> OLD.task_id
    OR NEW.author_id IS DISTINCT FROM OLD.author_id
    OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'Comment metadata is immutable';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_comment_immutable_edits() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS task_comments_set_updated_at ON public.task_comments;
CREATE TRIGGER task_comments_set_updated_at
  BEFORE UPDATE ON public.task_comments
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

DROP TRIGGER IF EXISTS task_comments_prevent_immutable_edits ON public.task_comments;
CREATE TRIGGER task_comments_prevent_immutable_edits
  BEFORE UPDATE ON public.task_comments
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_comment_immutable_edits();

ALTER TABLE public.task_comments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.task_comments FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.task_comments TO authenticated;
GRANT INSERT (workspace_id, task_id, author_id, body) ON public.task_comments TO authenticated;
GRANT UPDATE (body) ON public.task_comments TO authenticated;

DROP POLICY IF EXISTS task_comments_select_member ON public.task_comments;
CREATE POLICY task_comments_select_member
  ON public.task_comments
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS task_comments_insert_member ON public.task_comments;
CREATE POLICY task_comments_insert_member
  ON public.task_comments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  );

DROP POLICY IF EXISTS task_comments_update_author ON public.task_comments;
CREATE POLICY task_comments_update_author
  ON public.task_comments
  FOR UPDATE
  TO authenticated
  USING (
    author_id = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  )
  WITH CHECK (
    author_id = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  );

DROP POLICY IF EXISTS task_comments_delete_policy ON public.task_comments;
CREATE POLICY task_comments_delete_policy
  ON public.task_comments
  FOR DELETE
  TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    OR (
      author_id = auth.uid()
      AND private.has_workspace_role(workspace_id, ARRAY['member'])
    )
  );

-- 3. Activity Events (append-only via trusted DB triggers) --------------------
CREATE TABLE IF NOT EXISTS public.activity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  entity_type text NOT NULL CHECK (
    entity_type IN ('project', 'task', 'comment', 'attachment', 'member', 'invite')
  ),
  entity_id uuid NOT NULL,
  action text NOT NULL CHECK (char_length(btrim(action)) BETWEEN 1 AND 60),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_events_workspace_created
  ON public.activity_events (workspace_id, created_at DESC);

ALTER TABLE public.activity_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.activity_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.activity_events TO authenticated;
-- Zero INSERT/UPDATE/DELETE grants to authenticated: written solely by triggers.

DROP POLICY IF EXISTS activity_events_select_member ON public.activity_events;
CREATE POLICY activity_events_select_member
  ON public.activity_events
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

-- 4. In-App Notifications (recipient-only) ------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('task_assigned', 'task_comment', 'project_created')),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
  link_path text CHECK (link_path IS NULL OR link_path ~ '^/'),
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications (user_id, workspace_id, created_at DESC)
  WHERE read_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications (user_id, created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.notifications TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;

DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
CREATE POLICY notifications_select_own
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS notifications_update_own ON public.notifications;
CREATE POLICY notifications_update_own
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS notifications_delete_own ON public.notifications;
CREATE POLICY notifications_delete_own
  ON public.notifications
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- 5. Private Task Attachments + Storage Bucket --------------------------------
CREATE TABLE IF NOT EXISTS public.task_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  task_id uuid NOT NULL,
  storage_path text NOT NULL UNIQUE CHECK (char_length(btrim(storage_path)) BETWEEN 1 AND 500),
  file_name text NOT NULL CHECK (char_length(btrim(file_name)) BETWEEN 1 AND 200),
  mime_type text NOT NULL CHECK (
    mime_type IN (
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/webp',
      'text/plain',
      'text/csv'
    )
  ),
  size_bytes bigint NOT NULL CHECK (size_bytes BETWEEN 1 AND 5242880),
  uploaded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT task_attachments_task_workspace_fkey
    FOREIGN KEY (task_id, workspace_id)
    REFERENCES public.tasks(id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_task_attachments_task_created
  ON public.task_attachments (task_id, created_at DESC);

ALTER TABLE public.task_attachments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.task_attachments FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.task_attachments TO authenticated;
GRANT INSERT (workspace_id, task_id, storage_path, file_name, mime_type, size_bytes, uploaded_by)
  ON public.task_attachments TO authenticated;

DROP POLICY IF EXISTS task_attachments_select_member ON public.task_attachments;
CREATE POLICY task_attachments_select_member
  ON public.task_attachments
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS task_attachments_insert_member ON public.task_attachments;
CREATE POLICY task_attachments_insert_member
  ON public.task_attachments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    uploaded_by = auth.uid()
    AND private.has_workspace_role(workspace_id, ARRAY['owner', 'admin', 'member'])
  );

DROP POLICY IF EXISTS task_attachments_delete_policy ON public.task_attachments;
CREATE POLICY task_attachments_delete_policy
  ON public.task_attachments
  FOR DELETE
  TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner', 'admin'])
    OR (
      uploaded_by = auth.uid()
      AND private.has_workspace_role(workspace_id, ARRAY['member'])
    )
  );

-- Private Supabase Storage bucket (5 MB cap, strict MIME allow-list, public = false)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'task-attachments',
  'task-attachments',
  false,
  5242880,
  ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain', 'text/csv']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Safe UUID parser for storage object folder names (avoids unsafe AND short-circuit casts)
CREATE OR REPLACE FUNCTION private.try_parse_uuid(value text)
RETURNS uuid
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
BEGIN
  IF value IS NULL OR value !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN NULL;
  END IF;
  RETURN value::uuid;
END;
$$;

REVOKE ALL ON FUNCTION private.try_parse_uuid(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.try_parse_uuid(text) TO authenticated;

-- Storage objects RLS: path convention <workspace_id>/<task_id>/<uuid>-<safe-filename>
DROP POLICY IF EXISTS storage_task_attachments_select ON storage.objects;
CREATE POLICY storage_task_attachments_select
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'task-attachments'
    AND private.try_parse_uuid((storage.foldername(name))[1]) IS NOT NULL
    AND private.is_workspace_member(private.try_parse_uuid((storage.foldername(name))[1]))
  );

DROP POLICY IF EXISTS storage_task_attachments_insert ON storage.objects;
CREATE POLICY storage_task_attachments_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'task-attachments'
    AND private.try_parse_uuid((storage.foldername(name))[1]) IS NOT NULL
    AND private.has_workspace_role(
      private.try_parse_uuid((storage.foldername(name))[1]),
      ARRAY['owner', 'admin', 'member']
    )
  );

DROP POLICY IF EXISTS storage_task_attachments_delete ON storage.objects;
CREATE POLICY storage_task_attachments_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'task-attachments'
    AND private.try_parse_uuid((storage.foldername(name))[1]) IS NOT NULL
    AND (
      private.has_workspace_role(
        private.try_parse_uuid((storage.foldername(name))[1]),
        ARRAY['owner', 'admin']
      )
      OR (
        owner = auth.uid()
        AND private.has_workspace_role(
          private.try_parse_uuid((storage.foldername(name))[1]),
          ARRAY['member']
        )
      )
    )
  );

-- 6. Trusted Activity & Notification Triggers ---------------------------------
CREATE OR REPLACE FUNCTION private.log_task_activity_and_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.activity_events (
      workspace_id, project_id, actor_id, entity_type, entity_id, action, metadata
    ) VALUES (
      NEW.workspace_id,
      NEW.project_id,
      COALESCE(v_actor, NEW.created_by),
      'task',
      NEW.id,
      'task.created',
      jsonb_build_object('title', left(NEW.title, 100), 'status', NEW.status)
    );

    IF NEW.assignee_id IS NOT NULL AND NEW.assignee_id IS DISTINCT FROM v_actor THEN
      INSERT INTO public.notifications (workspace_id, user_id, type, title, link_path)
      VALUES (
        NEW.workspace_id,
        NEW.assignee_id,
        'task_assigned',
        left('Assigned to task: ' || NEW.title, 160),
        '/workspaces/' || NEW.workspace_id::text || '/projects/' || NEW.project_id::text
      );
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      INSERT INTO public.activity_events (
        workspace_id, project_id, actor_id, entity_type, entity_id, action, metadata
      ) VALUES (
        NEW.workspace_id,
        NEW.project_id,
        v_actor,
        'task',
        NEW.id,
        'task.status_changed',
        jsonb_build_object(
          'title', left(NEW.title, 100),
          'from', OLD.status,
          'to', NEW.status
        )
      );
    END IF;

    IF NEW.assignee_id IS NOT NULL
      AND NEW.assignee_id IS DISTINCT FROM OLD.assignee_id
      AND NEW.assignee_id IS DISTINCT FROM v_actor THEN
      INSERT INTO public.notifications (workspace_id, user_id, type, title, link_path)
      VALUES (
        NEW.workspace_id,
        NEW.assignee_id,
        'task_assigned',
        left('Assigned to task: ' || NEW.title, 160),
        '/workspaces/' || NEW.workspace_id::text || '/projects/' || NEW.project_id::text
      );
    END IF;
    RETURN NEW;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE OR REPLACE FUNCTION private.log_comment_activity_and_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_task record;
BEGIN
  SELECT t.id, t.project_id, t.title, t.assignee_id
  INTO v_task
  FROM public.tasks t
  WHERE t.id = NEW.task_id
    AND t.workspace_id = NEW.workspace_id;

  IF FOUND THEN
    INSERT INTO public.activity_events (
      workspace_id, project_id, actor_id, entity_type, entity_id, action, metadata
    ) VALUES (
      NEW.workspace_id,
      v_task.project_id,
      NEW.author_id,
      'comment',
      NEW.id,
      'comment.created',
      jsonb_build_object('task_title', left(v_task.title, 100))
    );

    IF v_task.assignee_id IS NOT NULL
      AND v_task.assignee_id IS DISTINCT FROM NEW.author_id THEN
      INSERT INTO public.notifications (workspace_id, user_id, type, title, link_path)
      VALUES (
        NEW.workspace_id,
        v_task.assignee_id,
        'task_comment',
        left('New comment on: ' || v_task.title, 160),
        '/workspaces/' || NEW.workspace_id::text || '/projects/' || v_task.project_id::text
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.log_task_activity_and_notify() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.log_comment_activity_and_notify() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tasks_log_activity_and_notify ON public.tasks;
CREATE TRIGGER tasks_log_activity_and_notify
  AFTER INSERT OR UPDATE OF status, assignee_id ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION private.log_task_activity_and_notify();

DROP TRIGGER IF EXISTS task_comments_log_activity_and_notify ON public.task_comments;
CREATE TRIGGER task_comments_log_activity_and_notify
  AFTER INSERT ON public.task_comments
  FOR EACH ROW
  EXECUTE FUNCTION private.log_comment_activity_and_notify();
