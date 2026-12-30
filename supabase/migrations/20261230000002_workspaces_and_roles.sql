-- TeamBoard Phase 3 Migration 1: Multi-tenant workspaces, workspace_members,
-- private anti-recursion RLS helpers, atomic RPCs, and extended profiles SELECT policy.
-- Status: LOCAL FILE ONLY — NOT executed against any hosted database.
-- Prerequisites: 20261230000001_auth_profiles.sql

-- 1. Tables -------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$'),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspace_members (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_workspace_members_user_id
  ON public.workspace_members (user_id);

CREATE INDEX IF NOT EXISTS idx_workspace_members_workspace_role
  ON public.workspace_members (workspace_id, role);

-- 2. Private Anti-Recursion Helper Functions ----------------------------------
-- Every helper reads auth.uid() directly and never accepts a spoofable user_id.

CREATE OR REPLACE FUNCTION private.is_workspace_member(ws_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = ws_id
      AND wm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION private.get_workspace_role(ws_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT wm.role
  FROM public.workspace_members wm
  WHERE wm.workspace_id = ws_id
    AND wm.user_id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.has_workspace_role(ws_id uuid, allowed_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = ws_id
      AND wm.user_id = auth.uid()
      AND wm.role = ANY (allowed_roles)
  );
$$;

CREATE OR REPLACE FUNCTION private.shares_workspace_with(target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members mine
    INNER JOIN public.workspace_members theirs
      ON theirs.workspace_id = mine.workspace_id
    WHERE mine.user_id = auth.uid()
      AND theirs.user_id = target_user_id
  );
$$;

REVOKE ALL ON FUNCTION private.is_workspace_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.get_workspace_role(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.has_workspace_role(uuid, text[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.shares_workspace_with(uuid) FROM PUBLIC, anon;

GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_workspace_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.get_workspace_role(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_workspace_role(uuid, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION private.shares_workspace_with(uuid) TO authenticated;

-- 3. Integrity & Immutability Triggers ----------------------------------------

CREATE OR REPLACE FUNCTION private.prevent_workspace_immutable_edits()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id <> OLD.id THEN
    RAISE EXCEPTION 'workspaces.id is immutable';
  END IF;
  IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'workspaces.created_by is immutable';
  END IF;
  IF NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'workspaces.created_at is immutable';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.prevent_member_immutable_edits()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.workspace_id <> OLD.workspace_id THEN
    RAISE EXCEPTION 'workspace_members.workspace_id is immutable';
  END IF;
  IF NEW.user_id <> OLD.user_id THEN
    RAISE EXCEPTION 'workspace_members.user_id is immutable';
  END IF;
  IF NEW.joined_at <> OLD.joined_at THEN
    RAISE EXCEPTION 'workspace_members.joined_at is immutable';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.prevent_last_owner_loss()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_remaining_owners integer;
BEGIN
  IF OLD.role <> 'owner' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.role = 'owner' THEN
    RETURN NEW;
  END IF;

  -- Lock parent workspace row to serialize concurrent owner removals/demotions.
  -- If the workspace row no longer exists, allow ON DELETE CASCADE cleanup.
  PERFORM 1
  FROM public.workspaces w
  WHERE w.id = OLD.workspace_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN OLD;
  END IF;

  SELECT COUNT(*)::integer INTO v_remaining_owners
  FROM public.workspace_members wm
  WHERE wm.workspace_id = OLD.workspace_id
    AND wm.role = 'owner'
    AND wm.user_id <> OLD.user_id;

  IF v_remaining_owners < 1 THEN
    RAISE EXCEPTION 'Workspace must retain at least one owner'
      USING ERRCODE = '23514';
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE ALL ON FUNCTION private.prevent_workspace_immutable_edits() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.prevent_member_immutable_edits() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.prevent_last_owner_loss() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS workspaces_set_updated_at ON public.workspaces;
CREATE TRIGGER workspaces_set_updated_at
  BEFORE UPDATE ON public.workspaces
  FOR EACH ROW
  EXECUTE FUNCTION private.set_updated_at();

DROP TRIGGER IF EXISTS workspaces_prevent_immutable_edits ON public.workspaces;
CREATE TRIGGER workspaces_prevent_immutable_edits
  BEFORE UPDATE ON public.workspaces
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_workspace_immutable_edits();

DROP TRIGGER IF EXISTS workspace_members_prevent_immutable_edits ON public.workspace_members;
CREATE TRIGGER workspace_members_prevent_immutable_edits
  BEFORE UPDATE ON public.workspace_members
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_member_immutable_edits();

DROP TRIGGER IF EXISTS workspace_members_prevent_last_owner_loss ON public.workspace_members;
CREATE TRIGGER workspace_members_prevent_last_owner_loss
  BEFORE UPDATE OF role OR DELETE ON public.workspace_members
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_last_owner_loss();

-- 4. Row Level Security & Least-Privilege Grants ------------------------------

ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.workspaces FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE (name, slug), DELETE ON public.workspaces TO authenticated;

DROP POLICY IF EXISTS workspaces_select_member ON public.workspaces;
CREATE POLICY workspaces_select_member
  ON public.workspaces
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(id));

DROP POLICY IF EXISTS workspaces_update_admin_owner ON public.workspaces;
CREATE POLICY workspaces_update_admin_owner
  ON public.workspaces
  FOR UPDATE
  TO authenticated
  USING (private.has_workspace_role(id, ARRAY['owner', 'admin']))
  WITH CHECK (private.has_workspace_role(id, ARRAY['owner', 'admin']));

DROP POLICY IF EXISTS workspaces_delete_owner ON public.workspaces;
CREATE POLICY workspaces_delete_owner
  ON public.workspaces
  FOR DELETE
  TO authenticated
  USING (private.has_workspace_role(id, ARRAY['owner']));

-- No INSERT policy on workspaces: created exclusively via create_workspace() RPC.

ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.workspace_members FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE (role), DELETE ON public.workspace_members TO authenticated;

DROP POLICY IF EXISTS workspace_members_select_member ON public.workspace_members;
CREATE POLICY workspace_members_select_member
  ON public.workspace_members
  FOR SELECT
  TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS workspace_members_update_hierarchy ON public.workspace_members;
CREATE POLICY workspace_members_update_hierarchy
  ON public.workspace_members
  FOR UPDATE
  TO authenticated
  USING (
    user_id <> auth.uid()
    AND (
      private.has_workspace_role(workspace_id, ARRAY['owner'])
      OR (
        private.has_workspace_role(workspace_id, ARRAY['admin'])
        AND role IN ('member', 'viewer')
      )
    )
  )
  WITH CHECK (
    user_id <> auth.uid()
    AND (
      private.has_workspace_role(workspace_id, ARRAY['owner'])
      OR (
        private.has_workspace_role(workspace_id, ARRAY['admin'])
        AND role IN ('member', 'viewer')
      )
    )
  );

DROP POLICY IF EXISTS workspace_members_delete_policy ON public.workspace_members;
CREATE POLICY workspace_members_delete_policy
  ON public.workspace_members
  FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid()
    OR private.has_workspace_role(workspace_id, ARRAY['owner'])
    OR (
      private.has_workspace_role(workspace_id, ARRAY['admin'])
      AND role IN ('member', 'viewer')
    )
  );

-- No INSERT policy on workspace_members: added exclusively via create_workspace()
-- and accept_workspace_invite() RPCs.

-- Extend profiles SELECT policy so teammates in a shared workspace can read display_name/avatar_url.
-- Profiles still has no email column; UPDATE stays strictly self-only.
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
DROP POLICY IF EXISTS profiles_select_self_or_teammate ON public.profiles;
CREATE POLICY profiles_select_self_or_teammate
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR private.shares_workspace_with(id)
  );

-- 5. Atomic Workspace RPCs ----------------------------------------------------

CREATE OR REPLACE FUNCTION public.create_workspace(p_name text, p_slug text)
RETURNS public.workspaces
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_name text := btrim(COALESCE(p_name, ''));
  v_slug text := lower(btrim(COALESCE(p_slug, '')));
  v_workspace public.workspaces;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF char_length(v_name) < 1 OR char_length(v_name) > 80 THEN
    RAISE EXCEPTION 'Workspace name must be between 1 and 80 characters'
      USING ERRCODE = '22023';
  END IF;

  IF v_slug !~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$' THEN
    RAISE EXCEPTION 'Invalid workspace slug' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.workspaces (name, slug, created_by)
  VALUES (v_name, v_slug, v_uid)
  RETURNING * INTO v_workspace;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (v_workspace.id, v_uid, 'owner');

  RETURN v_workspace;
END;
$$;

CREATE OR REPLACE FUNCTION public.transfer_workspace_ownership(
  p_workspace_id uuid,
  p_new_owner_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_caller_role text;
  v_target_exists boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_new_owner_id IS NULL OR p_new_owner_id = v_uid THEN
    RAISE EXCEPTION 'Select a different workspace member to transfer ownership'
      USING ERRCODE = '22023';
  END IF;

  -- Serialize concurrent ownership operations on this workspace.
  PERFORM 1
  FROM public.workspaces w
  WHERE w.id = p_workspace_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workspace not found' USING ERRCODE = '42501';
  END IF;

  SELECT wm.role INTO v_caller_role
  FROM public.workspace_members wm
  WHERE wm.workspace_id = p_workspace_id
    AND wm.user_id = v_uid
  FOR UPDATE;

  IF v_caller_role IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'Only a workspace owner can transfer ownership'
      USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members wm
    WHERE wm.workspace_id = p_workspace_id
      AND wm.user_id = p_new_owner_id
  ) INTO v_target_exists;

  IF NOT v_target_exists THEN
    RAISE EXCEPTION 'Target user must be an existing member of this workspace'
      USING ERRCODE = '22023';
  END IF;

  -- Promote first so owner count never drops to zero.
  UPDATE public.workspace_members
  SET role = 'owner'
  WHERE workspace_id = p_workspace_id
    AND user_id = p_new_owner_id;

  UPDATE public.workspace_members
  SET role = 'admin'
  WHERE workspace_id = p_workspace_id
    AND user_id = v_uid;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.create_workspace(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.transfer_workspace_ownership(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_workspace(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_workspace_ownership(uuid, uuid) TO authenticated;
